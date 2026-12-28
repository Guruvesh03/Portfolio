import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion';

const FULL_COLOR = 'var(--text)';
const DIM_COLOR = 'var(--ink-dim)';
const FEATHER_PCT = 14;

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function measureLineBands(el) {
  const elRect = el.getBoundingClientRect();
  if (elRect.width === 0 || elRect.height === 0) {
    return [{ top: 0, height: elRect.height || 40 }];
  }

  const range = document.createRange();
  range.selectNodeContents(el);
  const rawRects = Array.from(range.getClientRects()).filter(
    (r) => r.width > 0.5 && r.height > 0.5
  );

  if (rawRects.length === 0) {
    return [{ top: 0, height: elRect.height }];
  }

  const lines = [];
  for (const r of rawRects) {
    const top = r.top - elRect.top;
    const bottom = r.bottom - elRect.top;
    const last = lines[lines.length - 1];
    if (last && Math.abs(top - last.rawTop) < 6) {
      last.top = Math.min(last.top, top);
      last.bottom = Math.max(last.bottom, bottom);
    } else {
      lines.push({ rawTop: top, top, bottom });
    }
  }

  return lines.map((line) => ({
    top: Math.max(0, Math.floor(line.top) - 2),
    height: Math.ceil(line.bottom - line.top) + 4,
  }));
}

function InkTitleCanvas({ children, className = '', progress, titleRef }) {
  const linesRef = useRef([{ top: 0, height: 40 }]);
  const reducedMotion = useReducedMotion();

  const paintInk = useCallback((value) => {
    const el = titleRef.current;
    if (!el) return;

    const lines = linesRef.current;
    const count = lines.length;
    const p = clamp(value, 0, 1);

    if (count <= 1) {
      const edge = -FEATHER_PCT + p * (100 + FEATHER_PCT);
      el.style.backgroundImage = `linear-gradient(90deg, ${FULL_COLOR} 0%, ${FULL_COLOR} ${edge}%, ${DIM_COLOR} ${edge + FEATHER_PCT}%, ${DIM_COLOR} 100%)`;
      el.style.backgroundSize = '100% 100%';
      el.style.backgroundPosition = '0px 0px';
      return;
    }

    const images = [];
    const sizes = [];
    const positions = [];

    for (let i = 0; i < count; i++) {
      const sliceStart = i / count;
      const lineP = clamp((p - sliceStart) * count, 0, 1);
      const edge = -FEATHER_PCT + lineP * (100 + FEATHER_PCT);
      const band = lines[i];

      images.push(
        `linear-gradient(90deg, ${FULL_COLOR} 0%, ${FULL_COLOR} ${edge}%, ${DIM_COLOR} ${edge + FEATHER_PCT}%, ${DIM_COLOR} 100%)`
      );
      sizes.push(`100% ${band.height}px`);
      positions.push(`0px ${band.top}px`);
    }

    el.style.backgroundImage = images.join(', ');
    el.style.backgroundSize = sizes.join(', ');
    el.style.backgroundPosition = positions.join(', ');
  }, [titleRef]);

  useLayoutEffect(() => {
    if (reducedMotion) return;
    const el = titleRef.current;
    if (!el) return;

    let rafId = null;
    const remeasure = () => {
      rafId = null;
      linesRef.current = measureLineBands(el);
      paintInk(progress.get());
    };
    const schedule = () => {
      if (rafId === null) rafId = requestAnimationFrame(remeasure);
    };

    remeasure();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    ro?.observe(el);
    window.addEventListener('resize', schedule);
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(schedule);
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [reducedMotion, paintInk, progress, titleRef]);

  useMotionValueEvent(progress, 'change', (latest) => {
    if (!reducedMotion) {
      paintInk(latest);
    }
  });

  useEffect(() => {
    if (reducedMotion && titleRef.current) {
      titleRef.current.style.backgroundImage = '';
      titleRef.current.style.backgroundSize = '';
      titleRef.current.style.backgroundPosition = '';
    }
  }, [reducedMotion, titleRef]);

  if (reducedMotion) {
    return (
      <h3
        ref={titleRef}
        className={`text-text group-hover:text-accent transition-colors ${className}`}
      >
        {children}
      </h3>
    );
  }

  return (
    <h3
      ref={titleRef}
      className={`ink-title transition-colors ${className}`}
    >
      {children}
    </h3>
  );
}

// Separate wrapper so external-progress callers (FieldRecord) never attach redundant useScroll listeners
function InkTitleWithOwnScroll({ children, className }) {
  const titleRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: titleRef,
    offset: ['start 85%', 'start 50%'],
  });

  return (
    <InkTitleCanvas progress={scrollYProgress} className={className} titleRef={titleRef}>
      {children}
    </InkTitleCanvas>
  );
}

export default function InkTitle({
  children,
  className = '',
  progress: externalProgress = null,
}) {
  const titleRef = useRef(null);

  if (externalProgress) {
    return (
      <InkTitleCanvas progress={externalProgress} className={className} titleRef={titleRef}>
        {children}
      </InkTitleCanvas>
    );
  }

  return (
    <InkTitleWithOwnScroll className={className}>
      {children}
    </InkTitleWithOwnScroll>
  );
}
