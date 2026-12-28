import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { heroImage } from '../data/photos';

const REVEAL_EASE = [0.2, 0.7, 0.2, 1];
const EXPAND_EASE = [0.65, 0, 0.35, 1];
const FONT_READY_TIMEOUT_MS = 400;
const HERO_DECODE_MAX_WAIT_MS = 1000;

function parseObjectPosition(value, extraW, extraH) {
  const parts = (value || '50% 50%').trim().split(/\s+/);
  const parsePart = (raw, extra) => {
    if (!raw) return extra * 0.5;
    if (raw.endsWith('%')) return (parseFloat(raw) / 100) * extra;
    const px = parseFloat(raw);
    return Number.isFinite(px) ? px : extra * 0.5;
  };
  return {
    x: parsePart(parts[0], extraW),
    y: parsePart(parts[1], extraH),
  };
}

function waitForHeroDecode(imgEl, maxMs) {
  if (!imgEl) return Promise.resolve();

  const decodeLoadedImage = () => {
    if (typeof imgEl.decode === 'function') {
      return imgEl.decode().catch(() => {});
    }
    return Promise.resolve();
  };

  let decodePromise;
  if (imgEl.complete) {
    decodePromise = imgEl.naturalWidth > 0 ? decodeLoadedImage() : Promise.resolve();
  } else {
    decodePromise = new Promise((resolve) => {
      const done = () => {
        imgEl.removeEventListener('load', onLoad);
        imgEl.removeEventListener('error', onError);
      };
      const onLoad = () => {
        done();
        decodeLoadedImage().finally(resolve);
      };
      const onError = () => {
        done();
        resolve();
      };
      imgEl.addEventListener('load', onLoad, { once: true });
      imgEl.addEventListener('error', onError, { once: true });
    });
  }

  return Promise.race([
    decodePromise,
    new Promise((resolve) => setTimeout(resolve, maxMs)),
  ]);
}

function computePhotoGeometry(heroBandEl, heroImgEl, nameTop) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const photoAspect =
    heroImage.width && heroImage.height ? heroImage.width / heroImage.height : 16 / 9;

  const bandRect = heroBandEl
    ? heroBandEl.getBoundingClientRect()
    : { left: 0, top: 0, width: vw, height: Math.max(320, Math.round(vh * 0.55)) };

  const bandAspect = bandRect.width / Math.max(1, bandRect.height);

  // Exact rendered object-fit: cover dimensions matching the real hero <img>
  let imgW;
  let imgH;
  if (bandAspect >= photoAspect) {
    imgW = bandRect.width;
    imgH = imgW / photoAspect;
  } else {
    imgH = bandRect.height;
    imgW = imgH * photoAspect;
  }

  // Honor live computed object-position (--hero-pos-desktop / --hero-pos-mobile)
  const objPos = heroImgEl
    ? window.getComputedStyle(heroImgEl).objectPosition
    : vw < 768
    ? '80% 50%'
    : '50% 49%';

  const offset = parseObjectPosition(objPos, bandRect.width - imgW, bandRect.height - imgH);
  const imgLeft = bandRect.left + offset.x;
  const imgTop = bandRect.top + offset.y;

  // Clip-path insets matching exact hero band crop in image-local pixels
  const clipLeft = Math.max(0, -offset.x);
  const clipTop = Math.max(0, -offset.y);
  const clipRight = Math.max(0, imgW - bandRect.width - clipLeft);
  const clipBottom = Math.max(0, imgH - bandRect.height - clipTop);

  // Small frame above name: ~320px wide, max 70vw on phones, exact photo aspect ratio (no crop/distortion)
  const frameW = Math.min(320, Math.round(vw * 0.7));
  const frameH = Math.round(frameW / photoAspect);
  const gapAboveName = 28;
  const frameLeft = (vw - frameW) / 2;
  const frameTop = Math.max(20, nameTop - gapAboveName - frameH);

  const startScale = frameW / Math.max(1, imgW);
  const startX = frameLeft - imgLeft;
  const startY = frameTop - imgTop;
  // Scale CSS clip-path corner radius so small resting preview shows exact 6px visual radius
  const startClipRadius = Math.round(6 / Math.max(0.01, startScale));

  return {
    bandRect: {
      left: bandRect.left,
      top: bandRect.top,
      width: bandRect.width,
      height: bandRect.height,
    },
    imgLeft,
    imgTop,
    imgW,
    imgH,
    startX,
    startY,
    startScale,
    startClipHidden: `inset(${Math.round(imgH)}px 0px 0px 0px round ${startClipRadius}px)`,
    startClipOpen: `inset(0px 0px 0px 0px round ${startClipRadius}px)`,
    endClip: `inset(${clipTop}px ${clipRight}px ${clipBottom}px ${clipLeft}px round 0px)`,
  };
}

export default function IntroLoader({
  targetRef,
  word1Ref,
  word2Ref,
  heroBandRef,
  heroImgRef,
  onStartContentReveal,
  onComplete,
  onSkip,
}) {
  const loaderTextRef = useRef(null);
  const completedRef = useRef(false);
  const timersRef = useRef([]);

  // stage: 'measuring' -> 'reveal' -> 'wipe' -> 'status' -> 'ok' -> 'expand'
  const [stage, setStage] = useState('measuring');
  const [targetDelta, setTargetDelta] = useState({ x: 0, y: 0 });
  const [targetWidth, setTargetWidth] = useState(null);
  const [nameTop, setNameTop] = useState(() =>
    typeof window !== 'undefined' ? Math.round(window.innerHeight * 0.5 + 16) : 420
  );
  const [nameBottom, setNameBottom] = useState(null);
  const [canTravelName, setCanTravelName] = useState(true);
  const [photoGeo, setPhotoGeo] = useState(null);
  const [scrimVisible, setScrimVisible] = useState(false);

  const clearTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  };

  const finishOnce = (wasSkipped = false) => {
    if (completedRef.current) return;
    completedRef.current = true;
    clearTimers();
    if (wasSkipped) {
      onSkip();
    } else {
      onComplete();
    }
  };

  // Skip on any tap, key, wheel, touch, or real scroll
  useEffect(() => {
    const startScrollY = window.scrollY;
    const handleSkip = () => finishOnce(true);
    const handleScroll = () => {
      if (Math.abs(window.scrollY - startScrollY) > 2) {
        finishOnce(true);
      }
    };

    window.addEventListener('pointerdown', handleSkip, { passive: true, capture: true });
    window.addEventListener('keydown', handleSkip, { capture: true });
    window.addEventListener('wheel', handleSkip, { passive: true, capture: true });
    window.addEventListener('touchstart', handleSkip, { passive: true, capture: true });
    window.addEventListener('scroll', handleScroll, { passive: true, capture: true });

    return () => {
      window.removeEventListener('pointerdown', handleSkip, { capture: true });
      window.removeEventListener('keydown', handleSkip, { capture: true });
      window.removeEventListener('wheel', handleSkip, { passive: true, capture: true });
      window.removeEventListener('touchstart', handleSkip, { capture: true });
      window.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, []);

  const getTightTargetRect = () => {
    const h1El = targetRef.current;
    const w1El = word1Ref?.current;
    const w2El = word2Ref?.current;
    if (!h1El) return null;
    if (w1El && w2El) {
      const r1 = w1El.getBoundingClientRect();
      const r2 = w2El.getBoundingClientRect();
      const left = Math.min(r1.left, r2.left);
      const top = Math.min(r1.top, r2.top);
      const right = Math.max(r1.right, r2.right);
      const bottom = Math.max(r1.bottom, r2.bottom);
      return {
        left,
        top,
        right,
        bottom,
        width: right - left,
        height: bottom - top,
      };
    }
    return h1El.getBoundingClientRect();
  };

  // Measure after document.fonts.ready, then run the photo-expansion timeline
  useEffect(() => {
    let cancelled = false;

    const startSequence = () => {
      if (cancelled || completedRef.current) return;

      const rect = getTightTargetRect();
      if (!rect) {
        finishOnce(true);
        return;
      }

      const fullyInView =
        rect.width > 0 &&
        rect.height > 0 &&
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= window.innerHeight &&
        rect.right <= window.innerWidth;

      setCanTravelName(fullyInView);
      setTargetWidth(Math.ceil(rect.width) + 2);

      // Keep name just below center, with room below for status + line
      const maxTop = window.innerHeight - rect.height - 64;
      const desiredTop = Math.round(window.innerHeight * 0.5 + 16);
      const resolvedNameTop = Math.max(220, Math.min(desiredTop, maxTop));
      setNameTop(resolvedNameTop);

      requestAnimationFrame(() => {
        if (cancelled || completedRef.current) return;
        const freshTarget = getTightTargetRect();
        const freshLoader = loaderTextRef.current?.getBoundingClientRect();

        if (!freshTarget || !freshLoader) {
          finishOnce(true);
          return;
        }

        setTargetDelta({
          x: freshTarget.left - freshLoader.left,
          y: freshTarget.top - freshLoader.top,
        });
        setNameBottom(Math.round(freshLoader.bottom));
        setPhotoGeo(computePhotoGeometry(heroBandRef?.current, heroImgRef?.current, freshLoader.top));

        // 0.0-0.5s: Name rises from mask, just below screen center
        setStage('reveal');

        // 0.3-0.9s: Small photo frame wipes open above the name
        timersRef.current.push(
          setTimeout(() => {
            if (!completedRef.current) setStage('wipe');
          }, 300)
        );

        // 0.5-1.2s: "GET /portfolio" and 1px accent line appear under the name
        timersRef.current.push(
          setTimeout(() => {
            if (!completedRef.current) setStage('status');
          }, 500)
        );

        // 1.2-1.45s: Switch to "200 OK" and fade both out; wait for hero decode (max +1s)
        timersRef.current.push(
          setTimeout(() => {
            if (cancelled || completedRef.current) return;
            setStage('ok');

            const minOkWindow = new Promise((resolve) => {
              timersRef.current.push(setTimeout(resolve, 250));
            });
            const decodeGate = waitForHeroDecode(heroImgRef?.current, HERO_DECODE_MAX_WAIT_MS);

            Promise.all([minOkWindow, decodeGate]).then(() => {
              if (cancelled || completedRef.current) return;

              // 1.45-2.4s (0.95s): Frame expands to exact hero band, name glides to h1, cover fades
              setStage('expand');

              // Fade hero scrim gradients in near the end of expansion (~2.0-2.4s)
              timersRef.current.push(
                setTimeout(() => {
                  if (!completedRef.current) setScrimVisible(true);
                }, 550)
              );

              // 2.1-2.6s (650ms after expand start): intro text, buttons & nav fade in
              timersRef.current.push(
                setTimeout(() => {
                  if (!completedRef.current) onStartContentReveal();
                }, 650)
              );

              // 2.4s (950ms after expand start): reveal real h1 and unmount loader in same commit
              timersRef.current.push(
                setTimeout(() => {
                  finishOnce(false);
                }, 950)
              );
            });
          }, 1200)
        );
      });
    };

    const fontTimeout = setTimeout(startSequence, FONT_READY_TIMEOUT_MS);

    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(() => {
        clearTimeout(fontTimeout);
        requestAnimationFrame(startSequence);
      });
    } else {
      clearTimeout(fontTimeout);
      requestAnimationFrame(startSequence);
    }

    return () => {
      cancelled = true;
      clearTimeout(fontTimeout);
      clearTimers();
    };
  }, []);

  // Re-measure cleanly on resize before expansion begins
  useLayoutEffect(() => {
    if (stage === 'measuring' || stage === 'expand') return;
    const handleResize = () => {
      const freshTarget = getTightTargetRect();
      const freshLoader = loaderTextRef.current?.getBoundingClientRect();
      if (freshTarget && freshLoader) {
        const fullyInView =
          freshTarget.width > 0 &&
          freshTarget.height > 0 &&
          freshTarget.top >= 0 &&
          freshTarget.left >= 0 &&
          freshTarget.bottom <= window.innerHeight &&
          freshTarget.right <= window.innerWidth;
        setCanTravelName(fullyInView);
        setTargetDelta({
          x: freshTarget.left - freshLoader.left,
          y: freshTarget.top - freshLoader.top,
        });
        setNameBottom(Math.round(freshLoader.bottom));
        setPhotoGeo(computePhotoGeometry(heroBandRef?.current, heroImgRef?.current, freshLoader.top));
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [stage, targetRef, word1Ref, word2Ref, heroBandRef, heroImgRef]);

  const isNameRevealed = stage !== 'measuring';
  const isFrameWiped = stage === 'wipe' || stage === 'status' || stage === 'ok' || stage === 'expand';
  const showStatus = stage === 'status' || stage === 'ok' || stage === 'expand';
  const isOk = stage === 'ok' || stage === 'expand';
  const isExpanding = stage === 'expand';

  const statusTop =
    nameBottom !== null ? Math.min(window.innerHeight - 48, nameBottom + 16) : nameTop + 100;
  const lineTop = statusTop + 26;

  return (
    <div
      aria-hidden="true"
      data-theme="dark"
      className={`fixed inset-0 z-[90] overflow-hidden ${
        isExpanding ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* Solid --bg cover fading out during expansion (1.45-2.4s) */}
      <motion.div
        className="fixed inset-0 z-10 bg-bg"
        initial={{ opacity: 1 }}
        animate={{ opacity: isExpanding ? 0 : 1 }}
        transition={{
          duration: isExpanding ? 0.95 : 0,
          ease: EXPAND_EASE,
        }}
      />

      {/* Expanding hero photo: exact object-cover dimensions + uniform scale & clip-path */}
      {photoGeo && (
        <motion.div
          className="fixed z-20 overflow-hidden pointer-events-none"
          style={{
            left: `${photoGeo.imgLeft}px`,
            top: `${photoGeo.imgTop}px`,
            width: `${photoGeo.imgW}px`,
            height: `${photoGeo.imgH}px`,
            transformOrigin: 'top left',
            willChange: 'transform, clip-path',
          }}
          initial={{
            x: photoGeo.startX,
            y: photoGeo.startY,
            scale: photoGeo.startScale,
            clipPath: photoGeo.startClipHidden,
          }}
          animate={
            isExpanding
              ? {
                  x: 0,
                  y: 0,
                  scale: 1,
                  clipPath: photoGeo.endClip,
                }
              : {
                  x: photoGeo.startX,
                  y: photoGeo.startY,
                  scale: photoGeo.startScale,
                  clipPath: isFrameWiped ? photoGeo.startClipOpen : photoGeo.startClipHidden,
                }
          }
          transition={
            isExpanding
              ? { duration: 0.95, ease: EXPAND_EASE }
              : { clipPath: { duration: 0.6, ease: REVEAL_EASE }, x: { duration: 0 }, y: { duration: 0 }, scale: { duration: 0 } }
          }
        >
          <img
            src={heroImage.src}
            alt=""
            width={heroImage.width}
            height={heroImage.height}
            decoding="async"
            className="block w-full h-full select-none"
          />
        </motion.div>
      )}

      {/* Matching hero top/bottom scrim gradients fading in at end of expansion */}
      {photoGeo && isExpanding && (
        <motion.div
          className="fixed pointer-events-none z-[25]"
          style={{
            left: `${photoGeo.bandRect.left}px`,
            top: `${photoGeo.bandRect.top}px`,
            width: `${photoGeo.bandRect.width}px`,
            height: `${photoGeo.bandRect.height}px`,
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: scrimVisible ? 1 : 0 }}
          transition={{ duration: 0.4, ease: REVEAL_EASE }}
        >
          <div
            className="absolute top-0 left-0 right-0 h-[120px]"
            style={{
              background:
                'linear-gradient(to bottom, var(--hero-scrim-top) 0%, transparent 100%)',
            }}
          />
          <div
            className="absolute bottom-0 left-0 right-0 h-[120px]"
            style={{
              background:
                'linear-gradient(to bottom, transparent 0%, var(--bg) 100%)',
            }}
          />
        </motion.div>
      )}

      {/* Request trace: "GET /portfolio" -> "200 OK" + 1px accent line under name */}
      <motion.div
        className="fixed left-0 right-0 z-30 flex justify-center pointer-events-none"
        style={{ top: `${statusTop}px` }}
        initial={{ opacity: 0 }}
        animate={{
          opacity: stage === 'status' ? 1 : 0,
        }}
        transition={{
          duration: stage === 'status' ? 0.35 : 0.22,
          delay: isOk ? 0.03 : 0,
          ease: REVEAL_EASE,
        }}
      >
        <span className="font-mono text-xs text-muted tracking-wider uppercase select-none">
          {isOk ? '200 OK' : 'GET /portfolio'}
        </span>
      </motion.div>

      <motion.div
        className="fixed left-0 right-0 z-30 h-[1px] bg-accent pointer-events-none"
        style={{
          top: `${lineTop}px`,
          transformOrigin: 'center',
          willChange: 'transform, opacity',
        }}
        initial={{ scaleX: 0, opacity: 1 }}
        animate={{
          scaleX: showStatus ? 1 : 0,
          opacity: isExpanding ? 0 : isOk ? 0 : 1,
        }}
        transition={{
          scaleX: { duration: 0.7, ease: REVEAL_EASE },
          opacity: { duration: 0.22, delay: isOk ? 0.03 : 0, ease: REVEAL_EASE },
        }}
      />

      {/* Name layer (z-40), just below screen center, gliding to hero h1 position */}
      <div
        className="fixed left-0 right-0 z-40 flex justify-center pointer-events-none"
        style={{ top: `${nameTop}px` }}
      >
        <motion.div
          ref={loaderTextRef}
          className="font-serif font-bold text-text tracking-tight text-left select-none max-w-[1200px]"
          style={{
            fontFamily: 'var(--font-serif)',
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1,
            fontSize: 'clamp(2.6rem, 8.2vw, 7.75rem)',
            width: targetWidth ? `${targetWidth}px` : undefined,
            visibility: stage === 'measuring' ? 'hidden' : 'visible',
            willChange: 'transform, opacity',
          }}
          initial={{ x: 0, y: 0, opacity: 1 }}
          animate={
            isExpanding
              ? canTravelName
                ? { x: targetDelta.x, y: targetDelta.y, opacity: 1 }
                : { x: 0, y: 0, opacity: 0 }
              : { x: 0, y: 0, opacity: 1 }
          }
          transition={{
            duration: isExpanding ? 0.95 : 0,
            ease: EXPAND_EASE,
          }}
        >
          <span className="inline-block overflow-hidden py-1 mr-[0.25em] align-top">
            <motion.span
              className="inline-block"
              initial={{ y: '115%' }}
              animate={{ y: isNameRevealed ? '0%' : '115%' }}
              transition={{ duration: 0.5, ease: REVEAL_EASE }}
            >
              Guruvesh
            </motion.span>
          </span>
          <span className="inline-block overflow-hidden py-1 align-top">
            <motion.span
              className="inline-block"
              initial={{ y: '115%' }}
              animate={{ y: isNameRevealed ? '0%' : '115%' }}
              transition={{ duration: 0.5, ease: REVEAL_EASE }}
            >
              Bachhav
            </motion.span>
          </span>
        </motion.div>
      </div>
    </div>
  );
}
