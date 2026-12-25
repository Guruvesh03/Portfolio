import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import FieldPhoto from './FieldPhoto';

const NAV_CLEARANCE = 76; // Clears 14px offset + 44px fixed nav pill + breathing room
const STAGE_BOTTOM_PAD = 24;
const CAPTION_RESERVE = 74;
const HOME_HEADER_RESERVE = 40;

// 0-8% stacked, 8-76% photos deal one by one, 76-100% resting
const STACK_WINDOWS = [
  { start: 0.08, end: 0.28, tilt: -4.5, pileX: -16, pileY: -6 },
  { start: 0.24, end: 0.44, tilt: 3.2, pileX: 18, pileY: 2 },
  { start: 0.4, end: 0.6, tilt: -2.4, pileX: -10, pileY: 8 },
  { start: 0.56, end: 0.76, tilt: 4.8, pileX: 12, pileY: 14 },
];

const HOME_STATIC_SLOTS = [
  'sm:col-span-6 lg:col-span-3',
  'sm:col-span-6 lg:col-span-3',
  'sm:col-span-6 lg:col-span-3',
  'sm:col-span-6 lg:col-span-3',
];

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function StickyStackCard({
  photo,
  index,
  config,
  scrollYProgress,
  width,
  offset,
  sizes,
  onSelect,
}) {
  const { start, end, tilt } = config;
  const captionStart = Math.max(start, end - 0.08);
  const [landed, setLanded] = useState(false);
  const [focused, setFocused] = useState(false);

  const x = useTransform(scrollYProgress, [start, end], [offset.x, 0]);
  const y = useTransform(scrollYProgress, [start, end], [offset.y, 0]);
  const rotate = useTransform(scrollYProgress, [start, end], [tilt, 0]);
  const captionOpacity = useTransform(scrollYProgress, [captionStart, end], [0, 1]);
  const shadowOpacity = useTransform(
    scrollYProgress,
    [start, start + 0.04, end - 0.04, end],
    [0, 1, 1, 0]
  );

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const isNowLanded = latest >= end - 0.015;
    if (isNowLanded !== landed) {
      setLanded(isNowLanded);
    }
  });

  useEffect(() => {
    const isNowLanded = scrollYProgress.get() >= end - 0.015;
    if (isNowLanded !== landed) setLanded(isNowLanded);
  }, [scrollYProgress, end, landed]);

  const interactive = landed || focused;

  return (
    <motion.div
      style={{
        width: `${width}px`,
        flexShrink: 0,
        x: focused ? 0 : x,
        y: focused ? 0 : y,
        rotate: focused ? 0 : rotate,
        zIndex: focused ? 20 : STACK_WINDOWS.length - index,
        transformOrigin: 'center center',
        willChange: 'transform',
      }}
      className="relative"
    >
      <FieldPhoto
        photo={photo}
        priority
        sizes={sizes}
        onClick={() => onSelect(index)}
        captionOpacity={captionOpacity}
        shadowOpacity={focused ? 0 : shadowOpacity}
        interactive={interactive}
        forceVisible={focused}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
    </motion.div>
  );
}

function StickyPhotoStage({ photos, onSelectPhoto, header }) {
  const stageRef = useRef(null);
  const measureRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start start', 'end end'],
  });

  const [layout, setLayout] = useState({
    cols: 4,
    gap: 20,
    widths: photos.map(() => 240),
    offsets: STACK_WINDOWS.map(() => ({ x: 0, y: 0 })),
  });

  useLayoutEffect(() => {
    const compute = () => {
      const container = measureRef.current;
      if (!container) return;

      const availW = container.clientWidth;
      // 1024px+ -> 1 row of 4; 640-1023px -> 2x2 grid
      const cols = window.innerWidth >= 1024 ? 4 : 2;
      const rows = Math.ceil(photos.length / cols);
      const headerReserve = header ? HOME_HEADER_RESERVE : 0;
      const gap = cols === 4 ? 20 : 18;
      const rowGap = cols === 4 ? 0 : 18;

      const availH = Math.max(
        180,
        window.innerHeight - NAV_CLEARANCE - STAGE_BOTTOM_PAD - headerReserve - rowGap * (rows - 1)
      );
      const perRowPhotoMaxH = Math.max(100, Math.floor(availH / rows) - CAPTION_RESERVE);

      const slotW = (availW - gap * (cols - 1)) / cols;
      const aspects = photos.map((p) =>
        p.width && p.height ? p.width / p.height : 0.75
      );
      const maxAspect = Math.max(...aspects);

      // Fit full 4-up or 2x2 grid below nav while preserving exact natural aspect ratio
      const targetH = Math.max(100, Math.floor(Math.min(perRowPhotoMaxH, slotW / maxAspect)));
      const widths = aspects.map((a, i) => {
        const halfNativeW = photos[i].width ? Math.floor(photos[i].width / 2) : 9999;
        return Math.min(halfNativeW, Math.floor(targetH * a));
      });

      const gridWidth =
        widths.slice(0, cols).reduce((sum, w) => sum + w, 0) + gap * (cols - 1);
      const rowTotalH = targetH + CAPTION_RESERVE;
      const gridTotalH = rowTotalH * rows + rowGap * (rows - 1);
      const centerX = gridWidth / 2;
      const centerY = gridTotalH / 2 - targetH / 2;

      const offsets = widths.map((w, i) => {
        const cfg = STACK_WINDOWS[i] || STACK_WINDOWS[STACK_WINDOWS.length - 1];
        const col = i % cols;
        const row = Math.floor(i / cols);

        let slotLeftX = 0;
        for (let c = 0; c < col; c++) {
          slotLeftX += widths[row * cols + c] + gap;
        }
        const slotCenterX = slotLeftX + w / 2;
        const slotTopY = row * (rowTotalH + rowGap);

        return {
          x: Math.round(centerX + cfg.pileX - slotCenterX),
          y: Math.round((rows > 1 ? centerY : 0) + cfg.pileY - slotTopY),
        };
      });

      setLayout({ cols, gap, widths, offsets });
    };

    compute();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(compute) : null;
    if (ro && measureRef.current) ro.observe(measureRef.current);
    window.addEventListener('resize', compute);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', compute);
    };
  }, [photos, header]);

  const sizes =
    layout.cols === 4
      ? '(min-width: 1280px) 280px, 25vw'
      : '(min-width: 640px) 46vw, 100vw';

  return (
    // 155svh total = 100svh sticky stage + ~0.55svh quick scroll travel
    <div ref={stageRef} className="relative w-full" style={{ height: '155svh' }}>
      <div
        className="sticky top-0 w-full flex flex-col justify-center"
        style={{
          height: '100svh',
          paddingTop: `${NAV_CLEARANCE}px`,
          paddingBottom: `${STAGE_BOTTOM_PAD}px`,
        }}
      >
        <div ref={measureRef} className="w-full">
          {header && <div className="mb-4">{header}</div>}
          <div
            className={`grid mx-auto justify-items-center items-start ${
              layout.cols === 4 ? 'grid-cols-4' : 'grid-cols-2'
            }`}
            style={{
              gap: `${layout.gap}px`,
              width: 'fit-content',
              maxWidth: '100%',
            }}
          >
            {photos.map((photo, index) => (
              <StickyStackCard
                key={photo.id || photo.src}
                photo={photo}
                index={index}
                config={STACK_WINDOWS[index] || STACK_WINDOWS[0]}
                scrollYProgress={scrollYProgress}
                width={layout.widths[index] || 220}
                offset={layout.offsets[index] || { x: 0, y: 0 }}
                sizes={sizes}
                onSelect={onSelectPhoto}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CoverRevealCard({
  photo,
  index,
  onSelect,
  priority = false,
  showCaption = true,
  sizes = '100vw',
  className = '',
}) {
  const cardRef = useRef(null);
  const progress = useMotionValue(0);
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);

  const coverY = useTransform(progress, [0, 1], ['0%', '-100%']);
  const captionOpacity = useTransform(progress, [0.55, 1], [0, 1]);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const startY = vh * 0.9; // photo top at 90% of viewport
      const endTop = vh * 0.55 - rect.height / 2; // photo center at 55% of viewport
      const travel = Math.max(1, startY - endTop);
      const elProgress = clamp((startY - rect.top) / travel, 0, 1);

      // Reversible bottom-of-page guarantee: even the last photo reaches 1 at page bottom
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
      const distFromBottom = Math.max(0, maxScroll - window.scrollY);
      const bottomBand = Math.min(200, Math.max(90, maxScroll * 0.14));
      const bottomProgress =
        rect.top < vh && maxScroll > 0
          ? clamp(1 - distFromBottom / bottomBand, 0, 1)
          : 0;

      const combined = Math.max(elProgress, bottomProgress);
      progress.set(combined);
      setRevealed((prev) => {
        const next = combined >= 0.9;
        return prev === next ? prev : next;
      });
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
  }, [progress]);

  return (
    <div ref={cardRef} className={className}>
      <FieldPhoto
        photo={photo}
        priority={priority}
        showCaption={showCaption}
        sizes={sizes}
        onClick={() => onSelect(index)}
        coverY={coverY}
        captionOpacity={showCaption ? captionOpacity : undefined}
        interactive={revealed || focused}
        forceVisible={focused}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
    </div>
  );
}

export default function FieldNoteStack({
  photos,
  onSelectPhoto,
  stageHeader = null,
}) {
  const reducedMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Reduced motion: normal static layout, no pin, no stack, no covers
  if (reducedMotion) {
    return (
      <div>
        {stageHeader && <div className="mb-8">{stageHeader}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
          {photos.slice(0, 4).map((photo, index) => (
            <div key={photo.id || photo.src} className={HOME_STATIC_SLOTS[index]}>
              <FieldPhoto
                photo={photo}
                priority
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 46vw, 100vw"
                onClick={() => onSelectPhoto(index)}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Below 640px: no stack or pin; cover reveal per photo
  if (!isDesktop) {
    return (
      <div>
        {stageHeader && <div className="mb-6">{stageHeader}</div>}
        <div className="space-y-8">
          {photos.slice(0, 4).map((photo, index) => (
            <CoverRevealCard
              key={photo.id || photo.src}
              photo={photo}
              index={index}
              priority
              sizes="100vw"
              onSelect={onSelectPhoto}
            />
          ))}
        </div>
      </div>
    );
  }

  // Home (>= 640px): sticky 4-photo print stack (1x4 >= 1024px, 2x2 640-1023px)
  return (
    <StickyPhotoStage
      photos={photos.slice(0, 4)}
      onSelectPhoto={onSelectPhoto}
      header={stageHeader}
    />
  );
}
