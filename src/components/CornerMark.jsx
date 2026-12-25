import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

const TRAVEL_DISTANCE = 240;
const MOBILE_BREAKPOINT = 480;
const SPRING_CONFIG = { stiffness: 200, damping: 32, mass: 0.45 };

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(start, end, t) {
  return start + (end - start) * t;
}

// Perceptually even ease for large -> small scale transitions
function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export default function CornerMark({
  heroRef,
  heroWord1Ref,
  heroWord2Ref,
  introActive,
  onHeroHiddenChange,
}) {
  const location = useLocation();
  const isPhotography = location.pathname === '/photography';
  const reducedMotion = useReducedMotion();

  const pillRef = useRef(null);
  const pillTextRef = useRef(null);
  const heroHiddenRef = useRef(false);
  const modeRef = useRef(isPhotography ? 'docked' : 'hidden');
  const metricsRef = useRef(null);

  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < MOBILE_BREAKPOINT : false
  );
  // Only flips at discrete boundaries (never per scroll frame!)
  const [renderMode, setRenderMode] = useState(isPhotography ? 'docked' : 'hidden');
  const [interactive, setInteractive] = useState(isPhotography);
  const [travelFontSize, setTravelFontSize] = useState(96);

  // Target progress driven directly by scroll (0 = hero, 1 = docked in corner)
  const rawProgress = useMotionValue(isPhotography ? 1 : 0);
  const smoothProgress = useSpring(rawProgress, SPRING_CONFIG);

  // GPU-only MotionValues updated without React re-renders
  const travelX = useMotionValue(0);
  const travelY = useMotionValue(0);
  const travelScale = useMotionValue(1);
  const travelOpacity = useMotionValue(0);
  const pillTextOpacity = useMotionValue(isPhotography ? 1 : 0);
  const glassOpacity = useMotionValue(isPhotography ? 1 : 0);
  const pillWrapOpacity = useMotionValue(isPhotography ? 1 : 0);

  const updateHeroHidden = (hidden) => {
    // Write hero <h1> opacity synchronously in the same paint frame as travelOpacity
    // so there is never a 1-frame blink or double-flash from async React setState.
    const heroEl = heroRef?.current;
    if (heroEl && !introActive) {
      heroEl.style.opacity = hidden ? '0' : '1';
    }
    if (heroHiddenRef.current !== hidden) {
      heroHiddenRef.current = hidden;
      onHeroHiddenChange?.(hidden);
    }
  };

  const setModeIfChanged = (nextMode, nextInteractive) => {
    if (modeRef.current !== nextMode) {
      modeRef.current = nextMode;
      setRenderMode(nextMode);
    }
    setInteractive((prev) => (prev === nextInteractive ? prev : nextInteractive));
  };

  // Track < 480px breakpoint for "GB" vs "Guruvesh Bachhav"
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const update = () => setIsCompact(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Apply smoothed progress straight to DOM MotionValues (zero setState per frame)
  const applyRef = useRef(() => {});
  useEffect(() => {
    const apply = (p) => {
      const m = metricsRef.current;
      if (!m || isPhotography || introActive || reducedMotion) return;

      if (m.crossfade) {
        const cp = clamp(p, 0, 1);
        travelOpacity.set(0);
        pillWrapOpacity.set(cp);
        pillTextOpacity.set(cp);
        glassOpacity.set(cp);
        updateHeroHidden(false);
        setModeIfChanged(cp > 0.01 ? 'crossfade' : 'hidden', cp >= 0.35);
        return;
      }

      const cp = clamp(p, 0, 1);

      // Pure resting hero state (exact match — zero drop!)
      if (cp <= 0.001) {
        travelOpacity.set(0);
        pillWrapOpacity.set(0);
        pillTextOpacity.set(0);
        glassOpacity.set(0);
        updateHeroHidden(false);
        setModeIfChanged('hidden', false);
        return;
      }

      // Fully docked in corner pill
      if (cp >= 0.998) {
        travelOpacity.set(0);
        pillWrapOpacity.set(1);
        pillTextOpacity.set(1);
        glassOpacity.set(1);
        updateHeroHidden(true);
        setModeIfChanged('docked', true);
        return;
      }

      // Active liquid-smooth travel (no setState!)
      const eased = easeOutCubic(cp);
      // Exponential scale interpolation feels perceptually even from 120px -> 14px
      const s = m.startScale * Math.pow(m.endScale / m.startScale, eased);

      // Track the real h1's UNCLAMPED live top so returning to the hero lands with zero drop
      travelX.set(lerp(m.startX, m.endX, eased));
      travelY.set(lerp(m.liveStartY, m.endY, eased));
      travelScale.set(s);
      travelOpacity.set(1);

      pillWrapOpacity.set(1);
      pillTextOpacity.set(0);
      // Glass materializes calmly near the end of arrival
      glassOpacity.set(clamp((cp - 0.68) / 0.32, 0, 1));
      updateHeroHidden(true);
      setModeIfChanged('travel', cp >= 0.85);
    };

    applyRef.current = apply;
    const unsub = smoothProgress.on('change', apply);
    return () => unsub();
  }, [
    smoothProgress,
    isPhotography,
    introActive,
    reducedMotion,
    travelX,
    travelY,
    travelScale,
    travelOpacity,
    pillTextOpacity,
    pillWrapOpacity,
    glassOpacity,
  ]);

  // Measure layout & update target progress on scroll/resize
  useEffect(() => {
    if (isPhotography) {
      updateHeroHidden(false);
      metricsRef.current = null;
      rawProgress.jump(1);
      travelOpacity.set(0);
      pillWrapOpacity.set(1);
      pillTextOpacity.set(1);
      glassOpacity.set(1);
      setModeIfChanged('docked', true);
      return;
    }

    if (introActive) {
      const heroEl = heroRef?.current;
      if (heroEl) heroEl.style.opacity = '0';
      updateHeroHidden(false);
      metricsRef.current = null;
      rawProgress.jump(0);
      travelOpacity.set(0);
      pillWrapOpacity.set(0);
      pillTextOpacity.set(0);
      glassOpacity.set(0);
      setModeIfChanged('hidden', false);
      return;
    }

    let rafId = null;

    const measure = () => {
      rafId = null;
      const heroEl = heroRef?.current;
      const word1El = heroWord1Ref?.current;
      const word2El = heroWord2Ref?.current;
      const pillEl = pillRef.current;
      const pillTextEl = pillTextRef.current;

      if (!heroEl || !pillEl) {
        updateHeroHidden(false);
        return;
      }

      const heroRect = heroEl.getBoundingClientRect();
      const pillRect = pillEl.getBoundingClientRect();
      const navBottom = pillRect.bottom;
      const below480 = window.innerWidth < MOBILE_BREAKPOINT;

      // Reduced motion: no travel, no spring, appear cleanly once h1 scrolls away
      if (reducedMotion) {
        const scrolledPast = heroRect.bottom <= navBottom;
        metricsRef.current = null;
        travelOpacity.set(0);
        pillWrapOpacity.set(scrolledPast ? 1 : 0);
        pillTextOpacity.set(scrolledPast ? 1 : 0);
        glassOpacity.set(scrolledPast ? 1 : 0);
        updateHeroHidden(false);
        setModeIfChanged(scrolledPast ? 'docked' : 'hidden', scrolledPast);
        return;
      }

      // Detect wrapped h1
      let isWrapped = false;
      if (word1El && word2El) {
        const w1Rect = word1El.getBoundingClientRect();
        const w2Rect = word2El.getBoundingClientRect();
        isWrapped = Math.abs(w2Rect.top - w1Rect.top) > 10;
      }

      // Below 480px or wrapped h1: crossfade smoothly
      if (below480 || isWrapped) {
        metricsRef.current = { crossfade: true };
        const fadeStart = navBottom + 40;
        const fadeEnd = navBottom - 40;
        const p = clamp((fadeStart - heroRect.top) / (fadeStart - fadeEnd), 0, 1);
        rawProgress.set(p);
        return;
      }

      // Desktop, single-line h1: smooth spring-damped glide into corner
      const triggerTop = navBottom + TRAVEL_DISTANCE;
      const p = clamp((triggerTop - heroRect.top) / TRAVEL_DISTANCE, 0, 1);

      const pillTextRect = pillTextEl ? pillTextEl.getBoundingClientRect() : pillRect;
      const heroFontSize = parseFloat(window.getComputedStyle(heroEl).fontSize) || 96;
      const pillFontSize = pillTextEl
        ? parseFloat(window.getComputedStyle(pillTextEl).fontSize) || 14
        : 14;

      if (Math.abs(heroFontSize - travelFontSize) > 0.5) {
        setTravelFontSize(heroFontSize);
      }

      metricsRef.current = {
        crossfade: false,
        startX: heroRect.left,
        // Keep unclamped at bottom so returning to hero always lands on the exact h1 pixel
        liveStartY: Math.max(navBottom, heroRect.top),
        endX: pillTextRect.left,
        endY: pillTextRect.top,
        startScale: 1,
        endScale: pillFontSize / heroFontSize,
      };

      rawProgress.set(p);
      // Keep liveStartY synced even if smoothProgress has nearly settled
      applyRef.current(smoothProgress.get());
    };

    const schedule = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(measure);
      }
    };

    // Initial snap (no awkward swoop on reload mid-page!)
    measure();
    smoothProgress.jump(rawProgress.get());

    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(schedule);
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [
    isPhotography,
    introActive,
    reducedMotion,
    heroRef,
    heroWord1Ref,
    heroWord2Ref,
    rawProgress,
    smoothProgress,
    travelOpacity,
    pillWrapOpacity,
    pillTextOpacity,
    glassOpacity,
    travelFontSize,
  ]);

  useEffect(() => {
    return () => {
      const heroEl = heroRef?.current;
      if (heroEl) heroEl.style.opacity = '';
      heroHiddenRef.current = false;
      onHeroHiddenChange?.(false);
    };
  }, [heroRef, onHeroHiddenChange]);

  const labelText = isCompact ? 'GB' : 'Guruvesh Bachhav';

  const handleHomeClick = () => {
    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  const innerContent = (
    <>
      <motion.span
        className="corner-mark-glass"
        aria-hidden="true"
        style={{ opacity: isPhotography ? 1 : glassOpacity }}
      />
      <motion.span
        ref={pillTextRef}
        className="relative z-10 font-serif font-bold tracking-[-0.03em] leading-none whitespace-nowrap"
        style={{
          fontFamily: 'var(--font-serif)',
          opacity: isPhotography ? 1 : pillTextOpacity,
        }}
      >
        {labelText}
      </motion.span>
    </>
  );

  return (
    <>
      {/* Resting fixed top-left corner pill (positioned with top/left, never transform) */}
      {isPhotography ? (
        <Link
          ref={pillRef}
          to="/"
          aria-label="Guruvesh Bachhav, home"
          data-cursor="target"
          className="corner-mark-pill inline-flex items-center justify-center text-text hover:text-accent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent select-none"
        >
          {innerContent}
        </Link>
      ) : (
        <motion.button
          ref={pillRef}
          type="button"
          onClick={handleHomeClick}
          aria-label="Guruvesh Bachhav, home"
          data-cursor="target"
          tabIndex={interactive ? 0 : -1}
          aria-hidden={!interactive && renderMode === 'hidden'}
          className={`corner-mark-pill inline-flex items-center justify-center text-text hover:text-accent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent select-none ${
            interactive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
          }`}
          style={{ opacity: pillWrapOpacity }}
        >
          {innerContent}
        </motion.button>
      )}

      {/* Permanently mounted traveling clone on Home (zero mount flash, GPU-only MotionValues) */}
      {!isPhotography && !reducedMotion && (
        <motion.div
          aria-hidden="true"
          className="fixed top-0 left-0 z-[51] pointer-events-none select-none font-serif font-bold text-text tracking-[-0.03em] leading-none whitespace-nowrap py-1"
          style={{
            fontFamily: 'var(--font-serif)',
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1,
            fontSize: `${travelFontSize}px`,
            x: travelX,
            y: travelY,
            scale: travelScale,
            opacity: travelOpacity,
            transformOrigin: 'top left',
            willChange: 'transform, opacity',
          }}
        >
          Guruvesh Bachhav
        </motion.div>
      )}
    </>
  );
}
