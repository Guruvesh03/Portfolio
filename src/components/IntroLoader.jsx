import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

const EASE = [0.2, 0.7, 0.2, 1];
const FONT_READY_TIMEOUT_MS = 1200;

export default function IntroLoader({
  targetRef,
  word1Ref,
  word2Ref,
  onStartContentReveal,
  onComplete,
  onSkip,
}) {
  const loaderTextRef = useRef(null);
  const completedRef = useRef(false);
  const timersRef = useRef([]);

  // stage: 'measuring' -> 'reveal' -> 'hold' -> 'move' | 'fade-only'
  const [stage, setStage] = useState('measuring');
  const [targetDelta, setTargetDelta] = useState({ x: 0, y: 0 });
  const [targetWidth, setTargetWidth] = useState(null);
  const [fadeOnly, setFadeOnly] = useState(false);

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

  // Wait for fonts (not images), measure hero h1 box, then kick off sequence
  useEffect(() => {
    let cancelled = false;

    const startMeasurement = () => {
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

      if (!fullyInView) {
        setFadeOnly(true);
        setStage('fade-only');
        onStartContentReveal();
        timersRef.current.push(setTimeout(() => finishOnce(false), 420));
        return;
      }

      // Match exact tight text box width so loader is centered on screen
      // and wraps identically to the hero h1
      setTargetWidth(Math.ceil(rect.width) + 2);

      // Measure on next frame after width update commits
      requestAnimationFrame(() => {
        if (cancelled || completedRef.current) return;
        const freshTarget = getTightTargetRect();
        const freshLoader = loaderTextRef.current?.getBoundingClientRect();

        if (!freshTarget || !freshLoader) {
          setFadeOnly(true);
          setStage('fade-only');
          onStartContentReveal();
          timersRef.current.push(setTimeout(() => finishOnce(false), 420));
          return;
        }

        setTargetDelta({
          x: freshTarget.left - freshLoader.left,
          y: freshTarget.top - freshLoader.top,
        });

        // 0-0.4s rise (mask reveal)
        setStage('reveal');

        // 0.4-0.6s hold
        timersRef.current.push(
          setTimeout(() => {
            if (!completedRef.current) setStage('hold');
          }, 400)
        );

        // 0.6-1.2s move to h1 + fade cover
        timersRef.current.push(
          setTimeout(() => {
            if (!completedRef.current) setStage('move');
          }, 600)
        );

        // 1.0-1.4s intro text, buttons and nav fade in
        timersRef.current.push(
          setTimeout(() => {
            if (!completedRef.current) onStartContentReveal();
          }, 1000)
        );

        // 1.2s exact handover: show real h1 and unmount loader in one commit
        timersRef.current.push(
          setTimeout(() => {
            finishOnce(false);
          }, 1200)
        );
      });
    };

    const fontTimeout = setTimeout(startMeasurement, FONT_READY_TIMEOUT_MS);

    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(() => {
        clearTimeout(fontTimeout);
        requestAnimationFrame(startMeasurement);
      });
    } else {
      clearTimeout(fontTimeout);
      requestAnimationFrame(startMeasurement);
    }

    return () => {
      cancelled = true;
      clearTimeout(fontTimeout);
      clearTimers();
    };
  }, []);

  // Re-measure delta immediately if viewport resizes before moving
  useLayoutEffect(() => {
    if (stage !== 'reveal' && stage !== 'hold') return;
    const handleResize = () => {
      const freshTarget = getTightTargetRect();
      const freshLoader = loaderTextRef.current?.getBoundingClientRect();
      if (freshTarget && freshLoader) {
        setTargetDelta({
          x: freshTarget.left - freshLoader.left,
          y: freshTarget.top - freshLoader.top,
        });
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [stage, targetRef]);

  const isMoving = stage === 'move';
  const isRevealed = stage === 'reveal' || stage === 'hold' || stage === 'move';
  const isCoverFading = stage === 'move' || stage === 'fade-only';

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[90] flex items-center justify-center ${
        isCoverFading ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* Solid --bg cover fading out from 0.6s to 1.2s (or immediately in fade-only mode) */}
      <motion.div
        className="absolute inset-0 bg-bg"
        initial={{ opacity: 1 }}
        animate={{ opacity: isCoverFading ? 0 : 1 }}
        transition={{
          duration: fadeOnly ? 0.4 : 0.6,
          ease: EASE,
        }}
      />

      {/* Centered name using identical font, size, tracking, line-height & wrapping as hero h1 */}
      {!fadeOnly && (
        <motion.div
          ref={loaderTextRef}
          className="relative z-10 font-serif font-bold text-text tracking-tight text-left select-none max-w-[1200px] px-0"
          style={{
            fontFamily: 'var(--font-serif)',
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1,
            fontSize: 'clamp(2.75rem, 9.5vw, 9rem)',
            width: targetWidth ? `${targetWidth}px` : undefined,
            visibility: stage === 'measuring' ? 'hidden' : 'visible',
          }}
          initial={{ x: 0, y: 0 }}
          animate={{
            x: isMoving ? targetDelta.x : 0,
            y: isMoving ? targetDelta.y : 0,
          }}
          transition={{
            duration: isMoving ? 0.6 : 0,
            ease: EASE,
          }}
        >
          <span className="inline-block overflow-hidden py-1 mr-[0.25em] align-top">
            <motion.span
              className="inline-block"
              initial={{ y: '115%' }}
              animate={{ y: isRevealed ? '0%' : '115%' }}
              transition={{ duration: 0.4, ease: EASE }}
            >
              Guruvesh
            </motion.span>
          </span>
          <span className="inline-block overflow-hidden py-1 align-top">
            <motion.span
              className="inline-block"
              initial={{ y: '115%' }}
              animate={{ y: isRevealed ? '0%' : '115%' }}
              transition={{ duration: 0.4, ease: EASE }}
            >
              Bachhav
            </motion.span>
          </span>
        </motion.div>
      )}
    </div>
  );
}
