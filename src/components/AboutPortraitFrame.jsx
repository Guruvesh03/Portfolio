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
    offset: ['start 85%', 'start 48%'],
  });

  // Print rises 20px and fades in ONCE smoothly over scroll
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

  const portraitY = useTransform(onceProgress, [0, 1], [16, 0]);
  const portraitScale = useTransform(onceProgress, [0, 1], [0.985, 1]);
  const portraitOpacity = useTransform(onceProgress, [0, 1], [0, 1]);

  return (
    <div ref={wrapperRef} className="relative w-full">
      {reducedMotion ? (
        <div>{children}</div>
      ) : (
        <motion.div
          style={{
            y: portraitY,
            scale: portraitScale,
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
