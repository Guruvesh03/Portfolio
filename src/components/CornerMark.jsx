import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';

const TRAVEL_DISTANCE = 160;
const MOBILE_BREAKPOINT = 480;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(start, end, t) {
  return start + (end - start) * t;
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
  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < MOBILE_BREAKPOINT : false
  );

  // Visual state for home page scroll choreography
  const [state, setState] = useState({
    mode: isPhotography ? 'docked' : 'hidden', // 'hidden' | 'travel' | 'crossfade' | 'docked'
    progress: isPhotography ? 1 : 0,
    glassOpacity: isPhotography ? 1 : 0,
    pillOpacity: isPhotography ? 1 : 0,
    travelStyle: null,
  });

  const heroHiddenRef = useRef(false);

  const updateHeroHidden = (hidden) => {
    if (heroHiddenRef.current !== hidden) {
      heroHiddenRef.current = hidden;
      onHeroHiddenChange?.(hidden);
    }
  };

  // Track < 480px breakpoint for "GB" vs "Guruvesh Bachhav"
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const update = () => setIsCompact(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Scroll-driven choreography
  useEffect(() => {
    if (isPhotography) {
      updateHeroHidden(false);
      setState({
        mode: 'docked',
        progress: 1,
        glassOpacity: 1,
        pillOpacity: 1,
        travelStyle: null,
      });
      return;
    }

    if (introActive) {
      updateHeroHidden(false);
      setState({
        mode: 'hidden',
        progress: 0,
        glassOpacity: 0,
        pillOpacity: 0,
        travelStyle: null,
      });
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
      const navBottom = pillRect.bottom; // matches nav pill's top + safe-area + height
      const below480 = window.innerWidth < MOBILE_BREAKPOINT;

      // Reduced motion: no travel, mark appears once the h1 scrolls away
      if (reducedMotion) {
        const scrolledPast = heroRect.bottom <= navBottom;
        updateHeroHidden(false);
        setState({
          mode: scrolledPast ? 'docked' : 'hidden',
          progress: scrolledPast ? 1 : 0,
          glassOpacity: scrolledPast ? 1 : 0,
          pillOpacity: scrolledPast ? 1 : 0,
          travelStyle: null,
        });
        return;
      }

      // Detect whether hero h1 wraps onto multiple lines
      let isWrapped = false;
      if (word1El && word2El) {
        const w1Rect = word1El.getBoundingClientRect();
        const w2Rect = word2El.getBoundingClientRect();
        isWrapped = Math.abs(w2Rect.top - w1Rect.top) > 10;
      }

      // Below 480px or wrapped h1: simple crossfade instead of travel
      if (below480 || isWrapped) {
        updateHeroHidden(false);
        const fadeStart = navBottom + 40;
        const fadeEnd = navBottom - 40;
        const p = clamp((fadeStart - heroRect.top) / (fadeStart - fadeEnd), 0, 1);

        setState({
          mode: p > 0 ? 'crossfade' : 'hidden',
          progress: p,
          glassOpacity: p,
          pillOpacity: p,
          travelStyle: null,
        });
        return;
      }

      // Desktop, single-line h1: scroll drives name (~160px) into the corner mark
      const triggerTop = navBottom + TRAVEL_DISTANCE;
      const p = clamp((triggerTop - heroRect.top) / TRAVEL_DISTANCE, 0, 1);

      if (p <= 0) {
        updateHeroHidden(false);
        setState({
          mode: 'hidden',
          progress: 0,
          glassOpacity: 0,
          pillOpacity: 0,
          travelStyle: null,
        });
        return;
      }

      if (p >= 1) {
        updateHeroHidden(true);
        setState({
          mode: 'docked',
          progress: 1,
          glassOpacity: 1,
          pillOpacity: 1,
          travelStyle: null,
        });
        return;
      }

      // Active travel: hide real h1, interpolate visual clone from h1's position to pill text
      updateHeroHidden(true);
      const pillTextRect = pillTextEl ? pillTextEl.getBoundingClientRect() : pillRect;
      const heroFontSize = parseFloat(window.getComputedStyle(heroEl).fontSize) || 100;
      const pillFontSize = pillTextEl
        ? parseFloat(window.getComputedStyle(pillTextEl).fontSize) || 14
        : 14;

      // Interpolate top-left corner and uniform scale (no layout transform when docked/reduced-motion)
      const startScale = 1;
      const endScale = pillFontSize / heroFontSize;
      const currentX = lerp(heroRect.left, pillTextRect.left, p);
      const currentY = lerp(triggerTop, pillTextRect.top, p);
      const currentScale = lerp(startScale, endScale, p);
      const glassOpacity = clamp((p - 0.72) / 0.28, 0, 1);

      setState({
        mode: 'travel',
        progress: p,
        glassOpacity,
        pillOpacity: 0,
        travelStyle: {
          fontSize: `${heroFontSize}px`,
          transform: `translate3d(${currentX}px, ${currentY}px, 0) scale(${currentScale})`,
          transformOrigin: 'top left',
        },
      });
    };

    const schedule = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(measure);
      }
    };

    // Initial measure
    schedule();

    // Re-measure once fonts finish loading in case wrapping/width shifts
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
  }, [isPhotography, introActive, reducedMotion, heroRef, heroWord1Ref, heroWord2Ref]);

  // Reset hero visibility when unmounting
  useEffect(() => {
    return () => {
      heroHiddenRef.current = false;
      onHeroHiddenChange?.(false);
    };
  }, [onHeroHiddenChange]);

  const labelText = isCompact ? 'GB' : 'Guruvesh Bachhav';
  const isInteractive = isPhotography || state.mode === 'docked' || (state.mode === 'crossfade' && state.pillOpacity > 0.35);

  const handleHomeClick = () => {
    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  const innerContent = (
    <>
      <span
        className="corner-mark-glass"
        aria-hidden="true"
        style={{ opacity: state.glassOpacity }}
      />
      <span
        ref={pillTextRef}
        className="relative z-10 font-serif font-bold tracking-[-0.03em] leading-none whitespace-nowrap"
        style={{
          fontFamily: 'var(--font-serif)',
          opacity: state.mode === 'travel' ? 0 : state.pillOpacity,
        }}
      >
        {labelText}
      </span>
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
        <button
          ref={pillRef}
          type="button"
          onClick={handleHomeClick}
          aria-label="Guruvesh Bachhav, home"
          data-cursor="target"
          tabIndex={isInteractive ? 0 : -1}
          aria-hidden={!isInteractive && state.mode === 'hidden'}
          className={`corner-mark-pill inline-flex items-center justify-center text-text hover:text-accent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent select-none ${
            isInteractive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
          }`}
          style={{
            opacity: state.mode === 'travel' ? 1 : state.pillOpacity,
          }}
        >
          {innerContent}
        </button>
      )}

      {/* Scroll-driven traveling label (desktop single-line h1 only, never under reduced motion) */}
      {!isPhotography && !reducedMotion && state.mode === 'travel' && state.travelStyle && (
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 z-[51] pointer-events-none select-none font-serif font-bold text-text tracking-[-0.03em] leading-none whitespace-nowrap"
          style={{
            fontFamily: 'var(--font-serif)',
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1,
            willChange: 'transform',
            ...state.travelStyle,
          }}
        >
          Guruvesh Bachhav
        </div>
      )}
    </>
  );
}
