import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion';

const FULL_COLOR = 'var(--text)';
const DIM_COLOR = 'rgba(233, 236, 232, 0.26)';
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

export default function InkTitle({
  children,
  className = '',
  progress: externalProgress = null,
}) {
  const ref = useRef(null);
  const linesRef = useRef([{ top: 0, height: 40 }]);
  const reducedMotion = useReducedMotion();

  const { scrollYProgress: internalProgress } = useScroll({
    target: ref,
    offset: ['start 85%', 'start 50%'],
  });

  const activeProgress = externalProgress || internalProgress;

  const paintInk = useCallback((progress) => {
    const el = ref.current;
    if (!el) return;

    const lines = linesRef.current;
    const count = lines.length;
    const p = clamp(progress, 0, 1);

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
  }, []);

  useLayoutEffect(() => {
    if (reducedMotion) return;
    const el = ref.current;
    if (!el) return;

    const remeasure = () => {
      linesRef.current = measureLineBands(el);
      paintInk(activeProgress.get());
    };

    remeasure();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(remeasure) : null;
    ro?.observe(el);
    window.addEventListener('resize', remeasure);
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(remeasure);
    }

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', remeasure);
    };
  }, [reducedMotion, paintInk, activeProgress]);

  useMotionValueEvent(activeProgress, 'change', (latest) => {
    if (!reducedMotion) {
      paintInk(latest);
    }
  });

  useEffect(() => {
    if (reducedMotion && ref.current) {
      ref.current.style.backgroundImage = '';
      ref.current.style.backgroundSize = '';
      ref.current.style.backgroundPosition = '';
    }
  }, [reducedMotion]);

  if (reducedMotion) {
    return (
      <h3
        ref={ref}
        className={`text-text group-hover:text-accent transition-colors ${className}`}
      >
        {children}
      </h3>
    );
  }

  return (
    <h3
      ref={ref}
      className={`ink-title transition-colors ${className}`}
    >
      {children}
    </h3>
  );
}
