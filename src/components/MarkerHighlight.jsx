import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion';

const EASE = [0.2, 0.7, 0.2, 1];
export const STROKE_COLOR = 'rgba(93, 187, 99, 0.24)';

// Hand-drawn uneven marker stroke shape
export const MARKER_PATH =
  'M1,3.5 C18,1.6 38,2.8 60,1.9 C78,1.2 92,2.6 99,2.2 L99.4,20.8 C84,22.1 66,20.2 44,21.5 C26,22.4 12,20.6 0.6,21.4 Z';

export function measurePhraseRects(phraseEl, containerEl) {
  const containerRect = containerEl.getBoundingClientRect();
  if (containerRect.width === 0) return [];

  const range = document.createRange();
  range.selectNodeContents(phraseEl);
  const rawRects = Array.from(range.getClientRects()).filter(
    (r) => r.width > 1 && r.height > 1
  );

  // Merge adjacent rects on the same visual line
  const lines = [];
  for (const r of rawRects) {
    const left = r.left - containerRect.left;
    const top = r.top - containerRect.top;
    const right = r.right - containerRect.left;
    const bottom = r.bottom - containerRect.top;

    const last = lines[lines.length - 1];
    if (last && Math.abs(top - last.rawTop) < 6) {
      last.left = Math.min(last.left, left);
      last.top = Math.min(last.top, top);
      last.right = Math.max(last.right, right);
      last.bottom = Math.max(last.bottom, bottom);
    } else {
      lines.push({ rawTop: top, left, top, right, bottom });
    }
  }

  return lines.map((line) => ({
    left: line.left - 3,
    top: line.top - 1,
    width: line.right - line.left + 6,
    height: line.bottom - line.top + 3,
  }));
}

export default function MarkerHighlight({
  as: Tag = 'p',
  text,
  phrase,
  mode = 'scroll', // 'scroll' | 'once'
  delay = 0.25,
  className = '',
}) {
  const containerRef = useRef(null);
  const phraseRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const [lineRects, setLineRects] = useState([]);
  const strokeElsRef = useRef([]);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 80%', 'start 55%'],
  });
  const onceProgress = useMotionValue(reducedMotion ? 1 : 0);
  const activeProgress = mode === 'once' ? onceProgress : scrollYProgress;

  const paintStrokes = useCallback((p) => {
    const count = strokeElsRef.current.length;
    if (count === 0) return;

    const clamped = Math.min(1, Math.max(0, p));
    for (let i = 0; i < count; i++) {
      const el = strokeElsRef.current[i];
      if (!el) continue;
      const sliceStart = i / count;
      const lineP = Math.min(1, Math.max(0, (clamped - sliceStart) * count));
      const hideRightPct = (1 - lineP) * 100;
      el.style.clipPath = `inset(0 ${hideRightPct}% 0 0)`;
    }
  }, []);

  // Measure visual line fragments relative to the block container
  useLayoutEffect(() => {
    const containerEl = containerRef.current;
    const phraseEl = phraseRef.current;
    if (!containerEl || !phraseEl) return;

    const remeasure = () => {
      setLineRects(measurePhraseRects(phraseEl, containerEl));
    };

    remeasure();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(remeasure) : null;
    ro?.observe(containerEl);
    window.addEventListener('resize', remeasure);
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(remeasure);
    }

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', remeasure);
    };
  }, [text, phrase]);

  // Apply initial/updated stroke clip whenever lineRects change
  useLayoutEffect(() => {
    paintStrokes(reducedMotion ? 1 : activeProgress.get());
  }, [lineRects, reducedMotion, activeProgress, paintStrokes]);

  // Drive scroll-linked strokes with zero re-renders
  useMotionValueEvent(activeProgress, 'change', (latest) => {
    if (!reducedMotion) {
      paintStrokes(latest);
    }
  });

  // Draw-once mode (used inside opened project case view: 0.7s)
  useEffect(() => {
    if (mode !== 'once' || reducedMotion) return;

    onceProgress.set(0);
    const ctrl = animate(onceProgress, 1, {
      duration: 0.7,
      delay,
      ease: EASE,
    });
    return () => ctrl.stop();
  }, [mode, delay, reducedMotion, onceProgress]);

  const matchIndex = phrase ? text.indexOf(phrase) : -1;

  if (!phrase || matchIndex === -1) {
    return <Tag className={className}>{text}</Tag>;
  }

  const before = text.slice(0, matchIndex);
  const match = text.slice(matchIndex, matchIndex + phrase.length);
  const after = text.slice(matchIndex + phrase.length);

  strokeElsRef.current = strokeElsRef.current.slice(0, lineRects.length);

  return (
    <div ref={containerRef} className="relative">
      {/* Uneven muted-green SVG marker strokes strictly behind real text */}
      {lineRects.map((rect, i) => (
        <span
          key={i}
          ref={(el) => {
            strokeElsRef.current[i] = el;
          }}
          aria-hidden="true"
          className="absolute pointer-events-none z-0 block"
          style={{
            left: `${rect.left}px`,
            top: `${rect.top}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            clipPath: reducedMotion ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)',
            willChange: 'clip-path',
          }}
        >
          <svg
            viewBox="0 0 100 24"
            preserveAspectRatio="none"
            className="block w-full h-full"
          >
            <path d={MARKER_PATH} fill={STROKE_COLOR} />
          </svg>
        </span>
      ))}

      <Tag className={`relative z-10 ${className}`}>
        {before}
        <span ref={phraseRef}>{match}</span>
        {after}
      </Tag>
    </div>
  );
}
