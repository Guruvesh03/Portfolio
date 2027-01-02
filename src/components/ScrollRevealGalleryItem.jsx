import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import EditableField from './EditableField';

// Helper to animate a single measured visual line of story text during Scroll 1 (reversible)
function StoryLine({ line, isLast, index, total, progress }) {
  // Stagger evenly inside [0.46, 0.88] (~0.06 step ≈ 0.08s feel while scrolling, no typewriter!)
  const startBase = 0.46;
  const maxEnd = 0.92;
  const span = 0.20;
  const step = total > 1 ? Math.min(0.06, (maxEnd - startBase - span) / (total - 1)) : 0;
  const start = startBase + index * step;
  const end = Math.min(1, start + span);

  const y = useTransform(progress, [start, end], [12, 0]);
  const opacity = useTransform(progress, [start, end], [0, 1]);

  return (
    <motion.span style={{ y, opacity }} className="block">
      {line}
      {isLast ? null : ' '}
    </motion.span>
  );
}

// Measures real wrapped visual lines from the paragraph container (re-measured only on resize, never on scroll)
function StoryLines({ text, progress, className }) {
  const measureRef = useRef(null);
  const lastWidthRef = useRef(0);
  const [lines, setLines] = useState(null);

  useEffect(() => {
    const el = measureRef.current;
    if (!el || !text) return;

    const computeLines = (force = false) => {
      const words = text.split(/\s+/).filter(Boolean);
      if (words.length === 0) return;

      const styles = window.getComputedStyle(el);
      const parentW = el.parentElement ? el.parentElement.clientWidth : el.clientWidth;
      const maxW = parseFloat(styles.maxWidth);
      const targetW = Number.isFinite(maxW) && maxW > 0 ? Math.min(parentW, maxW) : parentW;
      if (targetW <= 0) return;
      if (!force && Math.abs(targetW - lastWidthRef.current) < 1) return;
      lastWidthRef.current = targetW;

      // Measure visual line breaks using a detached hidden twin matching exact typography & target max width
      const probe = document.createElement('div');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.position = 'fixed';
      probe.style.top = '-9999px';
      probe.style.left = '-9999px';
      probe.style.boxSizing = 'border-box';
      probe.style.visibility = 'hidden';
      probe.style.pointerEvents = 'none';
      probe.style.width = `${targetW}px`;
      probe.style.fontFamily = styles.fontFamily;
      probe.style.fontSize = styles.fontSize;
      probe.style.fontWeight = styles.fontWeight;
      probe.style.lineHeight = styles.lineHeight;
      probe.style.letterSpacing = styles.letterSpacing;
      probe.style.textAlign = styles.textAlign;

      const spans = words.map((word, idx) => {
        const s = document.createElement('span');
        s.textContent = idx < words.length - 1 ? `${word} ` : word;
        probe.appendChild(s);
        return s;
      });

      document.body.appendChild(probe);

      const grouped = [];
      let currentTop = null;
      let currentWords = [];

      for (let i = 0; i < spans.length; i++) {
        const top = Math.round(spans[i].getBoundingClientRect().top);
        if (currentTop === null || Math.abs(top - currentTop) <= 4) {
          currentTop = currentTop ?? top;
          currentWords.push(words[i]);
        } else {
          grouped.push(currentWords.join(' '));
          currentTop = top;
          currentWords = [words[i]];
        }
      }
      if (currentWords.length > 0) grouped.push(currentWords.join(' '));

      document.body.removeChild(probe);

      setLines((prev) => {
        if (prev && prev.length === grouped.length && prev.every((l, i) => l === grouped[i])) {
          return prev;
        }
        return grouped;
      });
    };

    computeLines(true);
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(() => computeLines(true));
    }

    const observeTarget = el.parentElement || el;
    const ro = new ResizeObserver(() => computeLines(false));
    ro.observe(observeTarget);
    return () => ro.disconnect();
  }, [text]);

  return (
    <p ref={measureRef} className={className}>
      {lines && lines.length > 0
        ? lines.map((line, i) => (
            <StoryLine
              key={`${i}-${line.slice(0, 12)}`}
              line={line}
              isLast={i === lines.length - 1}
              index={i}
              total={lines.length}
              progress={progress}
            />
          ))
        : text}
    </p>
  );
}

// Two-scroll upright showcase (100% reversible, zero dead zones):
//   Scroll 1 ('start 90%' → 'start start'): Photo + hairline + place/year + story lines + Light/Look closer reveal
//   Scroll 2 ('start start' → 'end end'): Centered zoom (max 1.06 phone / 1.10 desktop) + title together (0→0.65), short hold (0.65→1.00)
function ScrollRevealGalleryItem({
  photo,
  index,
  onSelect,
  priority = false,
  sizes = '(min-width: 1024px) 840px, calc(100vw - 48px)',
}) {
  const itemRef = useRef(null);
  const imgRef = useRef(null);
  const frameMotionRef = useRef(null);
  const clipMotionRef = useRef(null);
  const scrimMotionRef = useRef(null);
  const titleMotionRef = useRef(null);
  const hairlineRef = useRef(null);
  const placeRef = useRef(null);
  const detailsRef = useRef(null);
  const willChangeActiveRef = useRef(false);
  const willChangeIdleTimerRef = useRef(null);

  const reducedMotion = useReducedMotion();
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Clear stale inline clip-path / transform when crossing the 768px breakpoint
  useEffect(() => {
    if (isMobile) {
      if (clipMotionRef.current) {
        clipMotionRef.current.style.clipPath = '';
        clipMotionRef.current.style.willChange = '';
      }
    } else if (frameMotionRef.current) {
      frameMotionRef.current.style.transform = '';
    }
    willChangeActiveRef.current = false;
  }, [isMobile]);

  // Pre-load and decode image before the card enters the viewport (zero re-renders on scroll)
  useEffect(() => {
    const container = itemRef.current;
    const imgEl = imgRef.current;
    if (!container || !imgEl || hasError) return;

    let cancelled = false;

    const decodeWhenReady = () => {
      if (cancelled || !imgEl) return;
      if (imgEl.loading !== 'eager') {
        imgEl.loading = 'eager';
      }
      if (imgEl.complete) {
        if (imgEl.naturalWidth > 0) {
          const finish = () => {
            if (!cancelled) setIsLoaded(true);
          };
          if (typeof imgEl.decode === 'function') {
            imgEl.decode().then(finish).catch(finish);
          } else {
            finish();
          }
        }
      } else if (typeof imgEl.decode === 'function') {
        imgEl
          .decode()
          .then(() => {
            if (!cancelled) setIsLoaded(true);
          })
          .catch(() => {});
      }
    };

    if (priority) {
      decodeWhenReady();
      return () => {
        cancelled = true;
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          decodeWhenReady();
          observer.disconnect();
        }
      },
      { rootMargin: '1200px 0px' }
    );

    observer.observe(container);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [priority, hasError, photo.src, photo.grid]);

  const handleImgLoad = () => {
    const imgEl = imgRef.current;
    if (imgEl && typeof imgEl.decode === 'function') {
      imgEl
        .decode()
        .then(() => setIsLoaded(true))
        .catch(() => setIsLoaded(true));
    } else {
      setIsLoaded(true);
    }
  };

  const isLandscape = (photo.width || 0) > (photo.height || 0);
  const aspect = photo.width && photo.height ? photo.width / photo.height : 0.75;
  const aspectRatioCss = photo.width && photo.height ? `${photo.width} / ${photo.height}` : '4 / 3';
  const halfNativeW = photo.width ? Math.floor(photo.width / 2) : 1152;

  // Sized so full photo + title + enlarged story + Light + Look closer fit inside 360x740 and 1366x768 without cropping text
  const frameMaxW = isMobile
    ? isLandscape
      ? `min(100%, ${halfNativeW}px, calc(34svh * ${aspect.toFixed(4)}))`
      : `min(100%, 340px, ${halfNativeW}px, calc(37svh * ${aspect.toFixed(4)}))`
    : isLandscape
    ? `min(100%, 760px, ${halfNativeW}px, calc(46svh * ${aspect.toFixed(4)}))`
    : `min(100%, 440px, ${halfNativeW}px, calc(47svh * ${aspect.toFixed(4)}))`;

  // Accurate srcSet descriptors
  const gridW = photo.gridWidth || photo.width;
  const srcSetParts = [];
  if (photo.grid && photo.grid !== photo.src && gridW && gridW !== photo.width) {
    srcSetParts.push(`${photo.grid} ${gridW}w`);
  }
  if (photo.src && photo.width) {
    srcSetParts.push(`${photo.src} ${photo.width}w`);
  }
  const srcSet = srcSetParts.length > 0 ? srcSetParts.join(', ') : undefined;
  const defaultSrc = srcSetParts.length > 1 ? photo.grid || photo.src : photo.src || photo.grid;

  const springConfig = {
    stiffness: 300,
    damping: 28,
    mass: 0.45,
    restDelta: 0.001,
    restSpeed: 0.01,
  };

  // Scroll 1: Reveal photo + typography ('start 90%' -> 'start start')
  const { scrollYProgress: revealRaw } = useScroll({
    target: itemRef,
    offset: ['start 90%', 'start start'],
  });
  const revealProgress = useSpring(revealRaw, springConfig);

  // Scroll 2: Pinned zoom + title together, finishing at 65% with short hold ('start start' -> 'end end')
  const { scrollYProgress: pinRaw } = useScroll({
    target: itemRef,
    offset: ['start start', 'end end'],
  });
  const pinProgress = useSpring(pinRaw, springConfig);

  // Promote GPU layers ONLY while this item is actively animating (mutates DOM refs, zero re-renders)
  const applyWillChange = (active) => {
    if (willChangeActiveRef.current === active) return;
    willChangeActiveRef.current = active;

    if (frameMotionRef.current) {
      frameMotionRef.current.style.willChange = active
        ? isMobile
          ? 'transform, opacity'
          : 'opacity'
        : '';
    }
    if (clipMotionRef.current) {
      clipMotionRef.current.style.willChange = active && !isMobile ? 'clip-path' : '';
    }
    if (imgRef.current) {
      imgRef.current.style.willChange = active ? 'transform' : '';
    }
    if (scrimMotionRef.current) {
      scrimMotionRef.current.style.willChange = active ? 'opacity' : '';
    }
    if (titleMotionRef.current) {
      titleMotionRef.current.style.willChange = active ? 'transform, opacity' : '';
    }
    if (hairlineRef.current) {
      hairlineRef.current.style.willChange = active ? 'transform' : '';
    }
    if (placeRef.current) {
      placeRef.current.style.willChange = active ? 'transform, opacity' : '';
    }
    if (detailsRef.current) {
      detailsRef.current.style.willChange = active ? 'transform, opacity' : '';
    }
  };

  const nudgeWillChange = () => {
    if (reducedMotion) return;
    const r = revealProgress.get();
    const p = pinProgress.get();
    const active = (r > 0.002 && r < 0.998) || (p > 0.002 && p < 0.998);
    if (willChangeIdleTimerRef.current !== null) {
      clearTimeout(willChangeIdleTimerRef.current);
      willChangeIdleTimerRef.current = null;
    }
    if (active) {
      applyWillChange(true);
      willChangeIdleTimerRef.current = setTimeout(() => {
        willChangeIdleTimerRef.current = null;
        applyWillChange(false);
      }, 180);
    } else {
      applyWillChange(false);
    }
  };

  useMotionValueEvent(revealProgress, 'change', nudgeWillChange);
  useMotionValueEvent(pinProgress, 'change', nudgeWillChange);

  useEffect(() => {
    return () => {
      if (willChangeIdleTimerRef.current !== null) {
        clearTimeout(willChangeIdleTimerRef.current);
      }
      applyWillChange(false);
    };
  }, []);

  // Scroll 1 transforms — photo frame
  const frameOpacity = useTransform(revealProgress, [0, 0.55], [0, 1]);
  const mobileFrameScale = useTransform(revealProgress, [0, 0.62], [0.95, 1]);
  const mobileFrameY = useTransform(revealProgress, [0, 0.62], [18, 0]);
  const clipPath = useTransform(
    revealProgress,
    [0, 0.62],
    ['inset(8% 6% 8% 6% round 6px)', 'inset(0% 0% 0% 0% round 6px)']
  );

  // Scroll 1 transforms — hairline -> masked place/year -> Light & Look closer
  const hairlineScaleX = useTransform(revealProgress, [0.32, 0.62], [0, 1]);
  const placeY = useTransform(revealProgress, [0.4, 0.68], ['105%', '0%']);
  const placeOpacity = useTransform(revealProgress, [0.4, 0.62], [0, 1]);
  const detailsOpacity = useTransform(revealProgress, [0.76, 1], [0, 1]);
  const detailsY = useTransform(revealProgress, [0.76, 1], [10, 0]);

  // Scroll 2 transforms — zoom & title together (done at 65%, short hold to 100%)
  const zoomScale = useTransform(
    pinProgress,
    [0, 0.65, 1],
    isMobile ? [1, 1.06, 1.06] : [1, 1.1, 1.1]
  );
  const scrimOpacity = useTransform(pinProgress, [0, 0.65, 1], [0, 1, 1]);
  const titleOpacity = useTransform(pinProgress, [0, 0.55, 1], [0, 1, 1]);
  const titleY = useTransform(pinProgress, [0, 0.65, 1], [18, 0, 0]);
  const titleScale = useTransform(pinProgress, [0, 0.65, 1], [0.97, 1, 1]);

  const placeAndYear = [photo.caption, photo.year].filter(Boolean).join(' · ');
  const openLightbox = () => onSelect(index);

  const titleStyle = {
    fontFamily: 'var(--font-display-italic)',
    fontSize: isLandscape
      ? 'clamp(1.75rem, 3.8vw, 3.5rem)'
      : 'clamp(1.65rem, 3.3vw, 2.9rem)',
  };

  if (reducedMotion) {
    return (
      <article className="relative w-full flex flex-col items-center py-10 md:py-12">
        <div className="relative w-full mx-auto" style={{ maxWidth: frameMaxW }}>
          <div
            data-cursor="view"
            role="button"
            tabIndex={0}
            aria-label={`View photo: ${photo.title}${placeAndYear ? `, ${placeAndYear}` : ''}`}
            onClick={openLightbox}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openLightbox();
              }
            }}
            style={{ aspectRatio: aspectRatioCss }}
            className="relative w-full overflow-hidden rounded-[var(--radius-photo)] bg-surface cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-bg"
          >
            {!hasError ? (
              <img
                src={defaultSrc}
                srcSet={srcSet}
                sizes={sizes}
                alt={photo.alt.startsWith('[EDIT') ? 'Field observation photograph' : photo.alt}
                width={photo.width}
                height={photo.height}
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                onLoad={handleImgLoad}
                onError={() => setHasError(true)}
                className="block w-full h-full object-contain"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-4 bg-surface text-muted font-mono text-xs">
                {photo.src.split('/').pop()}
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(to top left, rgba(10, 13, 12, 0.72) 0%, rgba(10, 13, 12, 0.18) 34%, transparent 60%)',
              }}
            />
          </div>

          <h3
            className="pointer-events-none select-none absolute right-2 sm:right-4 bottom-0 translate-y-[46%] z-20 text-right italic font-normal text-[#FFFFFF] leading-[0.94] tracking-[-0.02em] [text-shadow:0_4px_18px_rgba(0,0,0,0.85)] md:[text-shadow:none] md:drop-shadow-[0_6px_22px_rgba(0,0,0,0.8)] max-w-[92%]"
            style={titleStyle}
          >
            {photo.title}
          </h3>
        </div>

        <div className="w-full max-w-[680px] mx-auto mt-7 md:mt-9 pt-2.5 border-t border-line flex flex-col gap-2 text-center">
          {placeAndYear && (
            <p className="font-mono text-[12px] md:text-[13px] text-text/75 tracking-wider">
              <span className="text-accent tabular-nums mr-2">{photo.id}</span>
              <EditableField value={placeAndYear} />
            </p>
          )}
          {photo.story && (
            <p className="font-sans text-[16px] md:text-[18px] text-text font-normal leading-[1.65] max-w-[56ch] mx-auto">
              {photo.story}
            </p>
          )}
          {(photo.light || photo.lookCloser) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-2 border-t border-line text-left">
              {photo.light && (
                <div>
                  <span className="font-mono text-[11px] md:text-[12px] text-text/70 uppercase tracking-[0.14em] block mb-0.5">
                    Light
                  </span>
                  <p className="font-sans text-[14px] md:text-[15.5px] text-text/90 font-normal leading-[1.45]">
                    {photo.light}
                  </p>
                </div>
              )}
              {photo.lookCloser && (
                <div>
                  <span className="font-mono text-[11px] md:text-[12px] text-text/70 uppercase tracking-[0.14em] block mb-0.5">
                    Look closer
                  </span>
                  <p className="font-sans text-[14px] md:text-[15.5px] text-text/90 font-normal leading-[1.45]">
                    {photo.lookCloser}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </article>
    );
  }

  return (
    <article
      ref={itemRef}
      className="relative w-full h-[155svh] md:h-[165svh]"
    >
      {/* Sticky full-height stage: photo + enlarged readable copy fit completely inside viewport */}
      <div className="sticky top-0 h-[100svh] flex flex-col items-center justify-center pt-4 pb-3 md:pt-5 md:pb-4">
        <div className="w-full mx-auto flex flex-col items-center">
          {/* Photo wrapper: revealed during Scroll 1 */}
          <motion.div
            ref={frameMotionRef}
            style={
              isMobile
                ? { opacity: frameOpacity, scale: mobileFrameScale, y: mobileFrameY }
                : { opacity: frameOpacity }
            }
            className="relative w-full mx-auto"
          >
            <div className="relative w-full mx-auto" style={{ maxWidth: frameMaxW }}>
              <motion.div
                ref={clipMotionRef}
                data-cursor="view"
                role="button"
                tabIndex={0}
                aria-label={`View photo: ${photo.title}${placeAndYear ? `, ${placeAndYear}` : ''}`}
                onClick={openLightbox}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openLightbox();
                  }
                }}
                style={
                  isMobile
                    ? { aspectRatio: aspectRatioCss }
                    : { aspectRatio: aspectRatioCss, clipPath }
                }
                className="group relative w-full overflow-hidden rounded-[var(--radius-photo)] bg-surface cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-bg"
              >
                <div
                  className="w-full h-full"
                  style={{
                    backgroundImage: photo.blur ? `url("${photo.blur}")` : undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                >
                  {!hasError ? (
                    <motion.img
                      ref={imgRef}
                      src={defaultSrc}
                      srcSet={srcSet}
                      sizes={sizes}
                      alt={photo.alt.startsWith('[EDIT') ? 'Field observation photograph' : photo.alt}
                      width={photo.width}
                      height={photo.height}
                      loading={priority ? 'eager' : 'lazy'}
                      decoding="async"
                      onLoad={handleImgLoad}
                      onError={() => setHasError(true)}
                      style={{
                        scale: zoomScale,
                        transformOrigin: 'center center',
                      }}
                      className={`block w-full h-full object-contain transition-opacity duration-300 ${
                        isLoaded ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-surface text-center">
                      <span className="font-mono text-[12px] text-text/70 tracking-wider uppercase mb-1">
                        Field note
                      </span>
                      <span className="font-mono text-xs text-muted">
                        {photo.src.split('/').pop()}
                      </span>
                    </div>
                  )}
                </div>

                {/* Subtle bottom-right scrim appearing with title during Scroll 2 */}
                <motion.div
                  ref={scrimMotionRef}
                  aria-hidden="true"
                  style={{
                    opacity: scrimOpacity,
                    background:
                      'linear-gradient(to top left, rgba(10, 13, 12, 0.78) 0%, rgba(10, 13, 12, 0.28) 32%, transparent 58%)',
                  }}
                  className="pointer-events-none absolute inset-0"
                />
              </motion.div>

              {/* Bottom-right Instrument Serif italic title — half on / half outside frame, Scroll 2 */}
              <div className="pointer-events-none select-none absolute right-2 sm:right-4 bottom-0 translate-y-[46%] z-20 max-w-[92%]">
                <motion.h3
                  ref={titleMotionRef}
                  style={{
                    ...titleStyle,
                    opacity: titleOpacity,
                    y: titleY,
                    scale: titleScale,
                    transformOrigin: 'right center',
                  }}
                  className="text-right italic font-normal text-[#FFFFFF] leading-[0.94] tracking-[-0.02em] [text-shadow:0_4px_18px_rgba(0,0,0,0.85)] md:[text-shadow:none] md:drop-shadow-[0_6px_22px_rgba(0,0,0,0.85)]"
                >
                  {photo.title}
                </motion.h3>
              </div>
            </div>
          </motion.div>

          {/* Enlarged readable photo record: hairline -> masked place/year -> line-by-line story -> Light & Look closer */}
          <div className="w-full max-w-[680px] mx-auto mt-6 sm:mt-7 md:mt-8 flex flex-col gap-2 text-center">
            {/* Drawing hairline */}
            <div aria-hidden="true" className="w-full h-[1px] overflow-hidden">
              <motion.span
                ref={hairlineRef}
                style={{ scaleX: hairlineScaleX }}
                className="block w-full h-full bg-line origin-left"
              />
            </div>

            {/* Number & place/year sliding out of mask */}
            {placeAndYear && (
              <div className="overflow-hidden pt-0.5">
                <motion.p
                  ref={placeRef}
                  style={{ y: placeY, opacity: placeOpacity }}
                  className="font-mono text-[12px] md:text-[13px] text-text/75 tracking-wider"
                >
                  <span className="text-accent tabular-nums mr-2">{photo.id}</span>
                  <EditableField value={placeAndYear} />
                </motion.p>
              </div>
            )}

            {/* Story rising line by line (single selectable DOM copy, max 56ch) */}
            {photo.story && (
              <StoryLines
                text={photo.story}
                progress={revealProgress}
                className="font-sans text-[16px] md:text-[18px] text-text font-normal leading-[1.65] w-full max-w-[56ch] mx-auto"
              />
            )}

            {/* Light & Look closer shown on BOTH phones and desktop */}
            {(photo.light || photo.lookCloser) && (
              <motion.div
                ref={detailsRef}
                style={{ opacity: detailsOpacity, y: detailsY }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-2 mt-0.5 border-t border-line text-left"
              >
                {photo.light && (
                  <div>
                    <span className="font-mono text-[11px] md:text-[12px] text-text/70 uppercase tracking-[0.14em] block mb-0.5">
                      Light
                    </span>
                    <p className="font-sans text-[14px] md:text-[15.5px] text-text/90 font-normal leading-[1.45]">
                      {photo.light}
                    </p>
                  </div>
                )}
                {photo.lookCloser && (
                  <div>
                    <span className="font-mono text-[11px] md:text-[12px] text-text/70 uppercase tracking-[0.14em] block mb-0.5">
                      Look closer
                    </span>
                    <p className="font-sans text-[14px] md:text-[15.5px] text-text/90 font-normal leading-[1.45]">
                      {photo.lookCloser}
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default React.memo(ScrollRevealGalleryItem);
