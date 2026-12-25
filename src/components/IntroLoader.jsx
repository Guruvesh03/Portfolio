import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

const REVEAL_EASE = [0.2, 0.7, 0.2, 1];
const SPLIT_EASE = [0.65, 0, 0.35, 1];
const FONT_READY_TIMEOUT_MS = 1200;
const HERO_DECODE_MAX_WAIT_MS = 1000;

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

export default function IntroLoader({
  targetRef,
  word1Ref,
  word2Ref,
  heroImgRef,
  onSplitStart,
  onStartContentReveal,
  onComplete,
  onSkip,
}) {
  const loaderTextRef = useRef(null);
  const completedRef = useRef(false);
  const timersRef = useRef([]);

  // stage: 'measuring' -> 'reveal' -> 'status' -> 'ok' -> 'split'
  const [stage, setStage] = useState('measuring');
  const [targetDelta, setTargetDelta] = useState({ x: 0, y: 0 });
  const [targetWidth, setTargetWidth] = useState(null);
  const [splitY, setSplitY] = useState(() =>
    typeof window !== 'undefined' ? Math.round(window.innerHeight * 0.5 + 80) : 450
  );
  const [nameBoxBottom, setNameBoxBottom] = useState(null);
  const [canTravelName, setCanTravelName] = useState(true);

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
      window.removeEventListener('wheel', handleSkip, { capture: true });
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

  // Measure after document.fonts.ready, then run the cinematic split-curtain sequence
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
      // Match exact tight text box width so wrapping & centering match hero h1
      setTargetWidth(Math.ceil(rect.width) + 2);

      // Measure on next frame after targetWidth commits
      requestAnimationFrame(() => {
        if (cancelled || completedRef.current) return;
        const freshTarget = getTightTargetRect();
        const freshLoader = loaderTextRef.current?.getBoundingClientRect();

        if (!freshTarget || !freshLoader) {
          finishOnce(true);
          return;
        }

        // Compute exact name delta & split line Y right below the status text
        setTargetDelta({
          x: freshTarget.left - freshLoader.left,
          y: freshTarget.top - freshLoader.top,
        });
        const bottom = Math.round(freshLoader.bottom);
        setNameBoxBottom(bottom);
        // Clamp splitY inside viewport so line & status text are always visible
        const lineY = Math.min(window.innerHeight - 24, bottom + 42);
        setSplitY(Math.round(lineY));

        // 0.0-0.6s: Name rises from mask, centered on var(--bg)
        setStage('reveal');

        // 0.5-1.2s: "GET /portfolio" fades in & 1px accent line grows from center
        timersRef.current.push(
          setTimeout(() => {
            if (!completedRef.current) setStage('status');
          }, 500)
        );

        // 1.2-1.45s: Switch text to "200 OK" and fade; wait for hero decode (max +1s)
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

              // 1.45-2.4s (0.95s): Split cover at exact line, settle hero image, move name
              setStage('split');
              onSplitStart?.();

              // 2.1-2.6s (650ms after split start): intro text, buttons & nav fade in
              timersRef.current.push(
                setTimeout(() => {
                  if (!completedRef.current) onStartContentReveal();
                }, 650)
              );

              // 2.4s (950ms after split start): reveal real h1 and unmount loader in same commit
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

  // Re-measure target delta and split line if viewport resizes before splitting
  useLayoutEffect(() => {
    if (stage === 'measuring' || stage === 'split') return;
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
        const bottom = Math.round(freshLoader.bottom);
        setNameBoxBottom(bottom);
        setSplitY(Math.min(window.innerHeight - 24, bottom + 42));
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [stage, targetRef, word1Ref, word2Ref]);

  const isRevealed = stage !== 'measuring';
  const showStatus = stage === 'status' || stage === 'ok' || stage === 'split';
  const isOk = stage === 'ok' || stage === 'split';
  const isSplitting = stage === 'split';
  const statusTop = nameBoxBottom !== null ? Math.min(window.innerHeight - 48, nameBoxBottom + 16) : splitY - 26;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[90] overflow-hidden ${
        isSplitting ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* Curtain Top Half (z-10) */}
      <motion.div
        className="fixed left-0 right-0 z-10 bg-bg"
        style={{
          top: 0,
          height: `${splitY + 0.5}px`,
          willChange: 'transform',
        }}
        initial={{ y: '0%' }}
        animate={{ y: isSplitting ? '-100%' : '0%' }}
        transition={{
          duration: isSplitting ? 0.95 : 0,
          ease: SPLIT_EASE,
        }}
      />

      {/* Curtain Bottom Half (z-10) */}
      <motion.div
        className="fixed left-0 right-0 bottom-0 z-10 bg-bg"
        style={{
          top: `${splitY - 0.5}px`,
          willChange: 'transform',
        }}
        initial={{ y: '0%' }}
        animate={{ y: isSplitting ? '100%' : '0%' }}
        transition={{
          duration: isSplitting ? 0.95 : 0,
          ease: SPLIT_EASE,
        }}
      />

      {/* Status text ("GET /portfolio" -> "200 OK") and 1px accent line (z-20) */}
      <motion.div
        className="fixed left-0 right-0 z-20 flex justify-center pointer-events-none"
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
        className="fixed left-0 right-0 z-20 h-[1px] bg-accent pointer-events-none"
        style={{
          top: `${splitY}px`,
          transformOrigin: 'center',
          willChange: 'transform, opacity',
        }}
        initial={{ scaleX: 0, opacity: 1 }}
        animate={{
          scaleX: showStatus ? 1 : 0,
          opacity: isSplitting ? 0 : isOk ? 0.4 : 1,
        }}
        transition={{
          scaleX: { duration: 0.7, ease: REVEAL_EASE },
          opacity: { duration: 0.2, ease: REVEAL_EASE },
        }}
      />

      {/* Name layer (z-30), completely independent above both curtain halves */}
      <div className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none">
        <motion.div
          ref={loaderTextRef}
          className="font-serif font-bold text-text tracking-tight text-left select-none max-w-[1200px]"
          style={{
            fontFamily: 'var(--font-serif)',
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1,
            fontSize: 'clamp(2.75rem, 9.5vw, 9rem)',
            width: targetWidth ? `${targetWidth}px` : undefined,
            visibility: stage === 'measuring' ? 'hidden' : 'visible',
            willChange: 'transform, opacity',
          }}
          initial={{ x: 0, y: 0, opacity: 1 }}
          animate={
            isSplitting
              ? canTravelName
                ? { x: targetDelta.x, y: targetDelta.y, opacity: 1 }
                : { x: 0, y: 0, opacity: 0 }
              : { x: 0, y: 0, opacity: 1 }
          }
          transition={{
            duration: isSplitting ? 0.95 : 0,
            ease: SPLIT_EASE,
          }}
        >
          <span className="inline-block overflow-hidden py-1 mr-[0.25em] align-top">
            <motion.span
              className="inline-block"
              initial={{ y: '115%' }}
              animate={{ y: isRevealed ? '0%' : '115%' }}
              transition={{ duration: 0.6, ease: REVEAL_EASE }}
            >
              Guruvesh
            </motion.span>
          </span>
          <span className="inline-block overflow-hidden py-1 align-top">
            <motion.span
              className="inline-block"
              initial={{ y: '115%' }}
              animate={{ y: isRevealed ? '0%' : '115%' }}
              transition={{ duration: 0.6, ease: REVEAL_EASE }}
            >
              Bachhav
            </motion.span>
          </span>
        </motion.div>
      </div>
    </div>
  );
}
