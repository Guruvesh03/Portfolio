import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion } from 'framer-motion';
import FieldPhoto from './FieldPhoto';

const EASE = [0.2, 0.7, 0.2, 1];
const HOLD_MS = 300;
const DEAL_DURATION = 0.9;
const STAGGER = 0.18;
const SETTLE_DURATION = 0.75;
const MAX_DECODE_WAIT_MS = 1500;

const HOME_SLOT_CLASSES = [
  'sm:col-span-7',
  'sm:col-span-5 sm:pt-8',
  'sm:col-span-5',
  'sm:col-span-7',
];

const TILTS = [-4.5, 3.2, -2.4, 4.8, -3.6, 2.9, -4.1, 3.7, -2.6, 4.2];
const MOBILE_TILTS = [-2.6, 2.3, -2.1, 2.7, -2.4, 2.2, -2.5, 2.4, -2.0, 2.6];
const PILE_NUDGES = [
  { x: -18, y: 6 },
  { x: 20, y: 16 },
  { x: -10, y: 26 },
  { x: 14, y: 34 },
  { x: -14, y: 14 },
  { x: 12, y: 22 },
];

function waitForImagesDecode(containerEl, indices, maxMs) {
  if (!containerEl || indices.length === 0) return Promise.resolve();

  const imgs = indices
    .map((idx) => containerEl.querySelector(`[data-stack-index="${idx}"] img`))
    .filter(Boolean);

  if (imgs.length === 0) return Promise.resolve();

  const promises = imgs.map((img) => {
    const decodeLoaded = () =>
      typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve();

    if (img.complete) {
      return img.naturalWidth > 0 ? decodeLoaded() : Promise.resolve();
    }

    return new Promise((resolve) => {
      const cleanup = () => {
        img.removeEventListener('load', onLoad);
        img.removeEventListener('error', onError);
      };
      const onLoad = () => {
        cleanup();
        decodeLoaded().finally(resolve);
      };
      const onError = () => {
        cleanup();
        resolve();
      };
      img.addEventListener('load', onLoad, { once: true });
      img.addEventListener('error', onError, { once: true });
    });
  });

  return Promise.race([
    Promise.all(promises),
    new Promise((resolve) => setTimeout(resolve, maxMs)),
  ]);
}

function StackedPrintCard({
  photo,
  index,
  dealOrder,
  totalStacked,
  offset,
  tilt,
  dealing,
  onSelect,
  priority,
}) {
  const captionOpacity = useMotionValue(0);
  const shadowOpacity = useMotionValue(0);
  const hasStartedRef = useRef(false);

  useEffect(() => {
    if (!dealing || hasStartedRef.current) return;
    hasStartedRef.current = true;

    const delay = dealOrder * STAGGER;

    // Soft shadow only while moving (0 -> 1 -> 1 -> 0)
    const shadowCtrl = animate(shadowOpacity, [0, 1, 1, 0], {
      duration: DEAL_DURATION,
      delay,
      times: [0, 0.14, 0.82, 1],
      ease: EASE,
    });

    // Caption fades in as this print lands
    const captionCtrl = animate(captionOpacity, 1, {
      duration: 0.3,
      delay: delay + DEAL_DURATION * 0.72,
      ease: EASE,
    });

    return () => {
      shadowCtrl.stop();
      captionCtrl.stop();
    };
  }, [dealing, dealOrder, captionOpacity, shadowOpacity]);

  const delay = dealing ? dealOrder * STAGGER : 0;

  return (
    <motion.div
      data-stack-index={index}
      className="relative"
      style={{
        zIndex: dealing ? totalStacked - dealOrder : totalStacked - dealOrder + 2,
        transformOrigin: 'center center',
        willChange: 'transform',
      }}
      initial={false}
      animate={
        dealing
          ? { x: 0, y: 0, rotate: 0 }
          : { x: offset.x, y: offset.y, rotate: tilt }
      }
      transition={
        dealing
          ? { duration: DEAL_DURATION, delay, ease: EASE }
          : { duration: 0 }
      }
    >
      <FieldPhoto
        photo={photo}
        priority={priority}
        onClick={() => onSelect(index)}
        captionOpacity={captionOpacity}
        shadowOpacity={shadowOpacity}
      />
    </motion.div>
  );
}

function SettlePrintCard({
  photo,
  index,
  initialX,
  initialY,
  initialRotate,
  duration = SETTLE_DURATION,
  onSelect,
  priority = false,
}) {
  const wrapperRef = useRef(null);
  const [settled, setSettled] = useState(false);
  const captionOpacity = useMotionValue(0);
  const shadowOpacity = useMotionValue(0);
  const startedRef = useRef(false);

  const triggerSettle = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    setSettled(true);
  };

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const checkPosition = () => {
      const rect = el.getBoundingClientRect();
      const atPageBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (rect.top < window.innerHeight * 0.96 || (atPageBottom && rect.bottom > 0)) {
        triggerSettle();
      }
    };

    checkPosition();

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                triggerSettle();
                io.disconnect();
              }
            },
            { threshold: 0.08 }
          )
        : null;

    io?.observe(el);
    window.addEventListener('scroll', checkPosition, { passive: true });
    window.addEventListener('resize', checkPosition);

    return () => {
      io?.disconnect();
      window.removeEventListener('scroll', checkPosition);
      window.removeEventListener('resize', checkPosition);
    };
  }, []);

  useEffect(() => {
    if (!settled) return;

    const shadowCtrl = animate(shadowOpacity, [0, 1, 1, 0], {
      duration,
      times: [0, 0.16, 0.8, 1],
      ease: EASE,
    });

    const captionCtrl = animate(captionOpacity, 1, {
      duration: 0.28,
      delay: duration * 0.65,
      ease: EASE,
    });

    return () => {
      shadowCtrl.stop();
      captionCtrl.stop();
    };
  }, [settled, duration, captionOpacity, shadowOpacity]);

  return (
    <div ref={wrapperRef} data-stack-index={index}>
      <motion.div
        className="relative"
        style={{
          transformOrigin: 'center center',
          willChange: 'transform',
        }}
        initial={false}
        animate={
          settled
            ? { x: 0, y: 0, rotate: 0 }
            : { x: initialX, y: initialY, rotate: initialRotate }
        }
        transition={{
          duration: settled ? duration : 0,
          ease: EASE,
        }}
      >
        <FieldPhoto
          photo={photo}
          priority={priority}
          onClick={() => onSelect(index)}
          captionOpacity={captionOpacity}
          shadowOpacity={shadowOpacity}
        />
      </motion.div>
    </div>
  );
}

export default function FieldNoteStack({
  photos,
  onSelectPhoto,
  variant = 'home',
}) {
  const reducedMotion = useReducedMotion();
  const gridRef = useRef(null);
  const slotRefs = useRef([]);
  const dealTriggeredRef = useRef(false);
  const dealTimersRef = useRef([]);

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const [offsets, setOffsets] = useState(() => photos.map(() => ({ x: 0, y: 0 })));
  // Ordered list of photo indices that participate in the central top stack
  const [stackOrder, setStackOrder] = useState(() =>
    variant === 'home' ? photos.slice(0, 4).map((_, i) => i) : []
  );
  const [isDealing, setIsDealing] = useState(false);

  const items = variant === 'home' ? photos.slice(0, 4) : photos;
  const gridClassName =
    variant === 'home'
      ? 'grid grid-cols-1 sm:grid-cols-12 gap-6 items-start'
      : 'columns-1 sm:columns-2 lg:columns-2 gap-8 space-y-8';

  const clearDealTimers = () => {
    dealTimersRef.current.forEach((id) => clearTimeout(id));
    dealTimersRef.current = [];
  };

  // Track 640px breakpoint (sm)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Measure untransformed slot positions & classify first-screen stack (photography)
  useLayoutEffect(() => {
    if (reducedMotion || !isDesktop) return;

    const computeLayout = (classifyPhotography) => {
      const gridEl = gridRef.current;
      if (!gridEl) return;

      const gridRect = gridEl.getBoundingClientRect();
      const pileCenterX = gridRect.width / 2;
      const pileTopY = 24;

      if (classifyPhotography && variant === 'photography') {
        const visibleIndices = [];
        items.forEach((_, i) => {
          const slotEl = slotRefs.current[i];
          if (!slotEl) return;
          const r = slotEl.getBoundingClientRect();
          if (r.top < window.innerHeight && r.bottom > 0) {
            visibleIndices.push({ index: i, top: r.top, left: r.left });
          }
        });

        // Sort top-to-bottom, left-to-right so masonry stack deals cleanly
        visibleIndices.sort((a, b) => (Math.abs(a.top - b.top) > 16 ? a.top - b.top : a.left - b.left));
        const ordered = visibleIndices.length > 0 ? visibleIndices.map((v) => v.index) : items.slice(0, 4).map((_, i) => i);
        setStackOrder(ordered);
      }

      const nextOffsets = items.map((_, i) => {
        const slotEl = slotRefs.current[i];
        if (!slotEl) return { x: 0, y: 0 };

        const slotRect = slotEl.getBoundingClientRect();
        const slotCenterX = slotRect.left - gridRect.left + slotRect.width / 2;
        const slotTopY = slotRect.top - gridRect.top;
        const nudge = PILE_NUDGES[i % PILE_NUDGES.length];

        return {
          x: Math.round(pileCenterX + nudge.x - slotCenterX),
          y: Math.round(pileTopY + nudge.y - slotTopY),
        };
      });

      setOffsets(nextOffsets);
    };

    computeLayout(true);

    const handleResize = () => computeLayout(false);
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    if (ro && gridRef.current) {
      ro.observe(gridRef.current);
    }

    window.addEventListener('resize', handleResize);
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(handleResize);
    }

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [reducedMotion, isDesktop, variant, items.length]);

  // Automatic hold & deal trigger (desktop >= 640px)
  useEffect(() => {
    if (reducedMotion || !isDesktop || isDealing) return;

    let cancelled = false;

    const startDeal = (indicesToDecode) => {
      if (cancelled || dealTriggeredRef.current) return;
      dealTriggeredRef.current = true;

      const holdPromise = new Promise((resolve) => {
        dealTimersRef.current.push(setTimeout(resolve, HOLD_MS));
      });
      const decodePromise = waitForImagesDecode(
        gridRef.current,
        indicesToDecode,
        MAX_DECODE_WAIT_MS
      );

      Promise.all([holdPromise, decodePromise]).then(() => {
        if (!cancelled) {
          setIsDealing(true);
        }
      });
    };

    if (variant === 'photography') {
      if (stackOrder.length === 0) return;

      // Start after mount + bounded decode wait (with 0.3s hold)
      startDeal(stackOrder);

      return () => {
        cancelled = true;
        clearDealTimers();
        if (!isDealing) {
          dealTriggeredRef.current = false;
        }
      };
    }

    // Home variant: trigger once when grid top reaches 40% of viewport height
    const homeIndices = items.map((_, i) => i);

    const checkTrigger = () => {
      const gridEl = gridRef.current;
      if (!gridEl || dealTriggeredRef.current) return;

      const rect = gridEl.getBoundingClientRect();
      const reached40Pct = rect.top <= window.innerHeight * 0.4;
      const atPageBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40 &&
        rect.top < window.innerHeight;

      if (reached40Pct || atPageBottom) {
        startDeal(homeIndices);
      }
    };

    checkTrigger();

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                checkTrigger();
              }
            },
            { rootMargin: '0px 0px -60% 0px', threshold: 0 }
          )
        : null;

    if (io && gridRef.current) {
      io.observe(gridRef.current);
    }

    window.addEventListener('scroll', checkTrigger, { passive: true });
    window.addEventListener('resize', checkTrigger);

    return () => {
      cancelled = true;
      io?.disconnect();
      window.removeEventListener('scroll', checkTrigger);
      window.removeEventListener('resize', checkTrigger);
      clearDealTimers();
      if (!isDealing) {
        dealTriggeredRef.current = false;
      }
    };
  }, [reducedMotion, isDesktop, isDealing, variant, stackOrder.length, items.length]);

  // Safety cleanup for unmount
  useEffect(() => clearDealTimers, []);

  return (
    <div ref={gridRef} className={gridClassName}>
      {items.map((photo, index) => {
        const wrapperClass =
          variant === 'home'
            ? HOME_SLOT_CLASSES[index] || 'sm:col-span-6'
            : 'break-inside-avoid';

        const stackOrderPos = stackOrder.indexOf(index);
        const isInTopStack = isDesktop && !reducedMotion && stackOrderPos !== -1;

        return (
          <div key={photo.id || photo.src} className={wrapperClass}>
            {/* Untransformed anchor preserves exact grid/masonry flow & measurement */}
            <div ref={(el) => (slotRefs.current[index] = el)}>
              {reducedMotion ? (
                <FieldPhoto
                  photo={photo}
                  priority={variant === 'home' || index < 4}
                  onClick={() => onSelectPhoto(index)}
                />
              ) : !isDesktop ? (
                <SettlePrintCard
                  photo={photo}
                  index={index}
                  initialX={0}
                  initialY={18}
                  initialRotate={MOBILE_TILTS[index % MOBILE_TILTS.length]}
                  duration={0.7}
                  priority={variant === 'home' || index < 2}
                  onSelect={onSelectPhoto}
                />
              ) : isInTopStack ? (
                <StackedPrintCard
                  photo={photo}
                  index={index}
                  dealOrder={stackOrderPos}
                  totalStacked={stackOrder.length}
                  offset={offsets[index] || { x: 0, y: 0 }}
                  tilt={TILTS[index % TILTS.length]}
                  dealing={isDealing}
                  priority={variant === 'home' || stackOrderPos < 6}
                  onSelect={onSelectPhoto}
                />
              ) : (
                <SettlePrintCard
                  photo={photo}
                  index={index}
                  initialX={index % 2 === 0 ? -10 : 10}
                  initialY={28}
                  initialRotate={TILTS[index % TILTS.length] * 0.75}
                  duration={SETTLE_DURATION}
                  priority={false}
                  onSelect={onSelectPhoto}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
