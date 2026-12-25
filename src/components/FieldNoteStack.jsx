import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import FieldPhoto from './FieldPhoto';

const SLOT_CLASSES = [
  'sm:col-span-7',
  'sm:col-span-5 sm:pt-8',
  'sm:col-span-5',
  'sm:col-span-7',
];

const PRINT_CONFIG = [
  { start: 0.0, end: 0.72, tilt: -4.5, mobileTilt: -2.8, pileX: -18, pileY: 6 },
  { start: 0.09, end: 0.81, tilt: 3.2, mobileTilt: 2.4, pileX: 20, pileY: 16 },
  { start: 0.18, end: 0.9, tilt: -2.4, mobileTilt: -2.2, pileX: -10, pileY: 26 },
  { start: 0.28, end: 1.0, tilt: 4.8, mobileTilt: 2.9, pileX: 14, pileY: 34 },
];

function DesktopPrintCard({ photo, index, config, scrollYProgress, offset, onSelect }) {
  const { start, end, tilt } = config;
  const captionStart = Math.max(start, end - 0.14);

  const x = useTransform(scrollYProgress, [start, end], [offset.x, 0]);
  const y = useTransform(scrollYProgress, [start, end], [offset.y, 0]);
  const rotate = useTransform(scrollYProgress, [start, end], [tilt, 0]);
  const captionOpacity = useTransform(scrollYProgress, [captionStart, end], [0, 1]);
  const shadowOpacity = useTransform(
    scrollYProgress,
    [start, start + 0.1, end - 0.12, end],
    [0, 1, 1, 0]
  );

  return (
    <motion.div
      style={{
        x,
        y,
        rotate,
        zIndex: PRINT_CONFIG.length - index,
        transformOrigin: 'center center',
        willChange: 'transform',
      }}
      className="relative"
    >
      <FieldPhoto
        photo={photo}
        priority
        onClick={() => onSelect(index)}
        captionOpacity={captionOpacity}
        shadowOpacity={shadowOpacity}
      />
    </motion.div>
  );
}

function MobilePrintCard({ photo, index, config, onSelect }) {
  const cardRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ['start 90%', 'start 45%'],
  });

  const rotate = useTransform(scrollYProgress, [0, 1], [config.mobileTilt, 0]);
  const captionOpacity = useTransform(scrollYProgress, [0.65, 1], [0, 1]);
  const shadowOpacity = useTransform(scrollYProgress, [0, 0.15, 0.85, 1], [0, 1, 1, 0]);

  return (
    <div ref={cardRef} className="relative">
      <motion.div
        style={{
          rotate,
          transformOrigin: 'center center',
          willChange: 'transform',
        }}
      >
        <FieldPhoto
          photo={photo}
          priority
          onClick={() => onSelect(index)}
          captionOpacity={captionOpacity}
          shadowOpacity={shadowOpacity}
        />
      </motion.div>
    </div>
  );
}

export default function FieldNoteStack({ photos, onSelectPhoto }) {
  const reducedMotion = useReducedMotion();
  const gridRef = useRef(null);
  const slotRefs = useRef([]);

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );

  const [offsets, setOffsets] = useState(() =>
    PRINT_CONFIG.map(() => ({ x: 0, y: 0 }))
  );

  // Shared grid scroll progress: starts at 85% viewport height, finishes at 20%
  const { scrollYProgress } = useScroll({
    target: gridRef,
    offset: ['start 85%', 'start 20%'],
  });

  // Track 640px breakpoint (sm)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Measure untransformed slot anchor positions relative to the grid container
  useLayoutEffect(() => {
    if (reducedMotion || !isDesktop) return;

    const measureSlots = () => {
      const gridEl = gridRef.current;
      if (!gridEl) return;

      const gridRect = gridEl.getBoundingClientRect();
      const pileCenterX = gridRect.width / 2;
      const pileTopY = 24;

      const nextOffsets = PRINT_CONFIG.map((cfg, i) => {
        const slotEl = slotRefs.current[i];
        if (!slotEl) return { x: 0, y: 0 };

        const slotRect = slotEl.getBoundingClientRect();
        const slotCenterX = slotRect.left - gridRect.left + slotRect.width / 2;
        const slotTopY = slotRect.top - gridRect.top;

        return {
          x: Math.round(pileCenterX + cfg.pileX - slotCenterX),
          y: Math.round(pileTopY + cfg.pileY - slotTopY),
        };
      });

      setOffsets(nextOffsets);
    };

    measureSlots();

    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureSlots) : null;
    if (ro && gridRef.current) {
      ro.observe(gridRef.current);
    }

    window.addEventListener('resize', measureSlots);
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(measureSlots);
    }

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measureSlots);
    };
  }, [reducedMotion, isDesktop, photos.length]);

  return (
    <div
      ref={gridRef}
      className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start"
    >
      {photos.slice(0, 4).map((photo, index) => (
        <div key={photo.id || photo.src} className={SLOT_CLASSES[index] || 'sm:col-span-6'}>
          {/* Untransformed anchor div preserves exact grid flow & measurement target */}
          <div ref={(el) => (slotRefs.current[index] = el)}>
            {reducedMotion ? (
              <FieldPhoto
                photo={photo}
                priority
                onClick={() => onSelectPhoto(index)}
              />
            ) : isDesktop ? (
              <DesktopPrintCard
                photo={photo}
                index={index}
                config={PRINT_CONFIG[index]}
                scrollYProgress={scrollYProgress}
                offset={offsets[index]}
                onSelect={onSelectPhoto}
              />
            ) : (
              <MobilePrintCard
                photo={photo}
                index={index}
                config={PRINT_CONFIG[index]}
                onSelect={onSelectPhoto}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
