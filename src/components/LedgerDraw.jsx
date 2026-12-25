import React, { useEffect, useRef, useState } from 'react';
import {
  cubicBezier,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion';

const LEDGER_EASE = cubicBezier(0.2, 0.7, 0.2, 1);

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function LedgerRow({
  row,
  index,
  total,
  progress,
  reducedMotion,
  isMobile,
  labelMinWidthClass,
}) {
  const [focused, setFocused] = useState(false);

  // Stagger rows sequentially across [0, 1]
  const spread = total > 1 ? Math.min(0.55, (total - 1) * 0.1) : 0;
  const rowSpan = Math.max(0.28, 1 - spread);
  const start = total > 1 ? (index / (total - 1)) * spread : 0;
  const end = Math.min(1, start + rowSpan);

  // 1. Hairline draws left-to-right; 2. Label rises from mask; 3. Content follows 0.08 later
  const lineEnd = start + (end - start) * 0.55;
  const labelStart = start + (end - start) * 0.14;
  const labelEnd = start + (end - start) * 0.72;
  const contentStart = Math.min(end - 0.05, labelStart + 0.08);
  const contentEnd = end;

  const lineScaleX = useTransform(progress, [start, lineEnd], [0, 1], { ease: LEDGER_EASE });
  const labelY = useTransform(
    progress,
    [labelStart, labelEnd],
    [isMobile ? 10 : 20, 0],
    { ease: LEDGER_EASE }
  );
  const labelOpacity = useTransform(progress, [labelStart, labelEnd], [0, 1], { ease: LEDGER_EASE });
  const contentY = useTransform(
    progress,
    [contentStart, contentEnd],
    [isMobile ? 10 : 14, 0],
    { ease: LEDGER_EASE }
  );
  const contentOpacity = useTransform(progress, [contentStart, contentEnd], [0, 1], {
    ease: LEDGER_EASE,
  });

  const forceOpen = reducedMotion || focused;

  return (
    <div
      className={`relative pt-3 pb-1 ${row.allowOverflow ? 'overflow-visible' : ''}`}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {/* 1px muted hairline drawing left-to-right */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 right-0 h-[1px] overflow-hidden"
      >
        {forceOpen ? (
          <span className="block w-full h-full bg-muted/35" />
        ) : (
          <motion.span
            className="block w-full h-full bg-muted/35 origin-left"
            style={{ scaleX: lineScaleX, willChange: 'transform' }}
          />
        )}
      </span>

      <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4">
        {/* Label masked rise */}
        <div className={`overflow-hidden shrink-0 ${labelMinWidthClass}`}>
          {forceOpen ? (
            <span className="block font-mono text-xs text-muted uppercase tracking-wider">
              {row.label}
            </span>
          ) : (
            <motion.span
              className="block font-mono text-xs text-muted uppercase tracking-wider"
              style={{ y: labelY, opacity: labelOpacity, willChange: 'transform, opacity' }}
            >
              {row.label}
            </motion.span>
          )}
        </div>

        {/* Content wrapper — NO overflow-hidden when allowOverflow is set (preserves copy stamp) */}
        <div className={row.allowOverflow ? 'flex-1 min-w-0 overflow-visible' : 'flex-1 min-w-0 overflow-hidden'}>
          {forceOpen ? (
            <div>{row.content}</div>
          ) : (
            <motion.div
              style={{ y: contentY, opacity: contentOpacity, willChange: 'transform, opacity' }}
            >
              {row.content}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LedgerDraw({
  rows,
  labelMinWidthClass = 'min-w-[160px]',
  className = '',
}) {
  const containerRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const progress = useMotionValue(reducedMotion ? 1 : 0);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Scroll range: section/list top at 85% -> 45% of viewport, reversible
  // Plus reversible bottom-of-page guarantee so Contact always reaches 100%
  useEffect(() => {
    if (reducedMotion) {
      progress.set(1);
      return;
    }

    const update = () => {
      const el = containerRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const startY = vh * 0.85;
      const endY = vh * 0.45;
      const travel = Math.max(1, startY - endY);
      const elProgress = clamp((startY - rect.top) / travel, 0, 1);

      const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
      const distFromBottom = Math.max(0, maxScroll - window.scrollY);
      const bottomBand = Math.min(220, Math.max(90, maxScroll * 0.14));
      const bottomProgress =
        rect.top < vh && maxScroll > 0
          ? clamp(1 - distFromBottom / bottomBand, 0, 1)
          : 0;

      progress.set(Math.max(elProgress, bottomProgress));
    };

    let rafId = null;
    const schedule = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(() => {
          rafId = null;
          update();
        });
      }
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [reducedMotion, progress]);

  return (
    <div ref={containerRef} className={`space-y-3 ${className}`}>
      {rows.map((row, index) => (
        <LedgerRow
          key={row.key || row.label}
          row={row}
          index={index}
          total={rows.length}
          progress={progress}
          reducedMotion={reducedMotion}
          isMobile={isMobile}
          labelMinWidthClass={labelMinWidthClass}
        />
      ))}
    </div>
  );
}
