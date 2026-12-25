import React, { useLayoutEffect, useRef } from 'react';
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';

export default function AboutPortraitFrame({ children }) {
  const wrapperRef = useRef(null);
  const maxSeenRef = useRef(0);
  const reducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ['start 80%', 'start 45%'],
  });

  // Portrait rises 20px and fades in ONCE over top 80% -> 45%
  const onceProgress = useMotionValue(0);
  useLayoutEffect(() => {
    const initial = scrollYProgress.get();
    if (initial > maxSeenRef.current) {
      maxSeenRef.current = initial;
      onceProgress.set(initial);
    }
  }, [scrollYProgress, onceProgress]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (latest > maxSeenRef.current) {
      maxSeenRef.current = latest;
      onceProgress.set(latest);
    }
  });

  const portraitY = useTransform(onceProgress, [0, 1], [20, 0]);
  const portraitOpacity = useTransform(onceProgress, [0, 1], [0, 1]);
  const frameDashOffset = useTransform(scrollYProgress, [0, 1], [1, 0]);

  return (
    <div ref={wrapperRef} className="relative w-full">
      {/* 1px muted frame offset 12px on md+ (6px on narrow mobile so zero overflow at 320px) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -inset-1.5 md:-inset-3 w-[calc(100%+12px)] h-[calc(100%+12px)] md:w-[calc(100%+24px)] md:h-[calc(100%+24px)] z-0 overflow-visible"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {reducedMotion ? (
          <rect
            x="0.25"
            y="0.25"
            width="99.5"
            height="99.5"
            fill="none"
            stroke="rgba(138, 148, 142, 0.36)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ) : (
          <motion.rect
            x="0.25"
            y="0.25"
            width="99.5"
            height="99.5"
            fill="none"
            stroke="rgba(138, 148, 142, 0.36)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            pathLength="1"
            strokeDasharray="1"
            style={{ strokeDashoffset: frameDashOffset }}
          />
        )}
      </svg>

      {reducedMotion ? (
        <div className="relative z-10">{children}</div>
      ) : (
        <motion.div
          className="relative z-10"
          style={{
            y: portraitY,
            opacity: portraitOpacity,
            willChange: 'transform, opacity',
          }}
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}
