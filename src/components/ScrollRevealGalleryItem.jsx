import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import EditableField from './EditableField';

// Helper to animate a single measured visual line of story text during Scroll 1 (reversible)
function StoryLine({ line, isLast, index, total, progress }) {
  const startBase = 0.46;
  const maxEnd = 0.92;
  const span = 0.2;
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
      const parentW = el.clientWidth || (el.parentElement ? el.parentElement.clientWidth : 0);
      const maxW = parseFloat(styles.maxWidth);
      const targetW = Number.isFinite(maxW) && maxW > 0 ? Math.min(parentW, maxW) : parentW;
      if (targetW <= 0) return;
      if (!force && Math.abs(targetW - lastWidthRef.current) < 1) return;
      lastWidthRef.current = targetW;

      const probe = document.createElement('div');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.position = 'fixed';
      probe.style.top = '-9999px';
      probe.style.left = '-9999px';
      probe.style.boxSizing = 'border-box';
      probe.style.padding = '0';
      probe.style.margin = '0';
      probe.style.visibility = 'hidden';
      probe.style.pointerEvents = 'none';
      probe.style.width = `${targetW - 2}px`;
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

// Build CSS radial-gradient layers matching each photo's four sampled corners
function buildGlowBackground(glow) {
  if (!glow || !glow.tl || !glow.tr || !glow.bl || !glow.br) return undefined;
  return [
    `radial-gradient(62% 62% at 18% 18%, ${glow.tl} 0%, transparent 72%)`,
    `radial-gradient(62% 62% at 82% 18%, ${glow.tr} 0%, transparent 72%)`,
    `radial-gradient(62% 62% at 18% 82%, ${glow.bl} 0%, transparent 72%)`,
    `radial-gradient(62% 62% at 82% 82%, ${glow.br} 0%, transparent 72%)`,
  ].join(', ');
}

// Two-scroll showcase (100% reversible, direct scroll-linked zero lag):
//   - Portraits (>= 768px): alternating left/right photo beside vertically centred left-aligned info (48-64px gap)
//   - Landscapes (>= 768px): large centred (~70vw, up to 68svh), compact 3-col info (Story | Light | Look closer)
//   - Phones (< 768px): ~4% side space, photo on top, info underneath
//   - Scroll 1 ('start 90%' -> 'start start'): photo + 4-corner glow + hairline + place/year + story lines + details
//   - Scroll 2 ('start start' -> 'end end'): centred zoom (1.06 phone / 1.10 desktop) + title (0 -> 0.80), short hold
function ScrollRevealGalleryItem({
  photo,
  index,
  portraitSide = 'left',
  onSelect,
  priority = false,
  sizes = '(min-width: 768px) 70vw, 92vw',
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
  const isRightPortrait = !isLandscape && portraitSide === 'right';
  const glowBackground = buildGlowBackground(photo.glow);

  // Responsive frame sizing:
  // - Phone (< 768px): landscape nearly full width (~4% side space); portrait fits cleanly on 360x740
  // - Desktop portrait (>= 768px): stays beside left-aligned text at up to 72svh
  // - Desktop landscape (>= 768px): target 70vw, up to 68svh high (1366x768 -> ~63vw for 05, ~51vw for 06)
  const frameWidthCss = isMobile
    ? isLandscape
      ? `min(92vw, ${halfNativeW}px, calc(42svh * ${aspect.toFixed(4)}))`
      : `min(92vw, 340px, ${halfNativeW}px, calc(37svh * ${aspect.toFixed(4)}))`
    : isLandscape
    ? `min(70vw, 100%, ${halfNativeW}px, calc(68svh * ${aspect.toFixed(4)}))`
    : `min(42vw, 440px, ${halfNativeW}px, calc(72svh * ${aspect.toFixed(4)}))`;

  // Give landscape info rows the full 70vw band on desktop so 4:3 frames (e.g. Gondeshwar Temple) don't wrap into tall columns
  const landscapeInfoWidthCss = isMobile ? frameWidthCss : 'min(70vw, 100%, 960px)';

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

  // Scroll 1: Reveal photo + glow + typography ('start 90%' -> 'start start') — direct, zero lag
  const { scrollYProgress: revealProgress } = useScroll({
    target: itemRef,
    offset: ['start 90%', 'start start'],
  });

  // Scroll 2: Pinned zoom + title together, finishing at 80% with short hold ('start start' -> 'end end') — direct, zero lag
  const { scrollYProgress: pinProgress } = useScroll({
    target: itemRef,
    offset: ['start start', 'end end'],
  });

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

  // Scroll 1 transforms — photo frame & glow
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

  // Scroll 2 transforms — zoom & title start immediately on pin, finish at 80%, short hold to 100%
  const zoomScale = useTransform(
    pinProgress,
    [0, 0.8, 1],
    isMobile ? [1, 1.06, 1.06] : [1, 1.1, 1.1]
  );
  const scrimOpacity = useTransform(pinProgress, [0, 0.8, 1], [0, 1, 1]);
  const titleOpacity = useTransform(pinProgress, [0, 0.65, 1], [0, 1, 1]);
  const titleY = useTransform(pinProgress, [0, 0.8, 1], [18, 0, 0]);
  const titleScale = useTransform(pinProgress, [0, 0.8, 1], [0.97, 1, 1]);

  const placeAndYear = [photo.caption, photo.year].filter(Boolean).join(' · ');
  const openLightbox = () => onSelect(index);

  const titleStyle = {
    fontFamily: 'var(--font-display-italic)',
    fontSize: isLandscape
      ? 'clamp(1.75rem, 3.8vw, 3.5rem)'
      : 'clamp(1.65rem, 3.3vw, 2.9rem)',
  };

  const renderGlow = (animated) => {
    if (!glowBackground) return null;
    const inner = (
      <div
        className="w-full h-full blur-[22px] md:blur-[34px]"
        style={{
          backgroundImage: glowBackground,
          opacity: 'var(--photo-glow-opacity, 0.35)',
        }}
      />
    );
    if (!animated) {
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 md:-inset-3 z-0"
        >
          {inner}
        </div>
      );
    }
    return (
      <motion.div
        aria-hidden="true"
        style={{ opacity: frameOpacity }}
        className="pointer-events-none absolute -inset-1 md:-inset-3 z-0"
      >
        {inner}
      </motion.div>
    );
  };

  // Layout container classes:
  // - Landscape: column, centred, below nav with compact 3-col info below (Story | Light | Look closer)
  // - Portrait: column on phone, alternating row (gap 48-64px, vertically centred) on md+
  const stageClass = isLandscape
    ? 'sticky top-0 h-[100svh] flex flex-col items-center justify-center md:justify-start pt-4 pb-3 md:pt-[4svh] md:pb-3'
    : 'sticky top-0 h-[100svh] flex flex-col items-center justify-center pt-4 pb-3 md:pt-6 md:pb-6';

  const rowClass = isLandscape
    ? 'w-full mx-auto flex flex-col items-center'
    : `w-full max-w-[1060px] mx-auto flex flex-col items-center ${
        isRightPortrait ? 'md:flex-row-reverse' : 'md:flex-row'
      } md:items-center md:justify-center gap-0 md:gap-12 lg:gap-16`;

  const infoBoxClass = isLandscape
    ? 'w-full mx-auto mt-4 md:mt-4 flex flex-col gap-1.5 text-center md:text-left'
    : 'w-full max-w-[56ch] mx-auto md:mx-0 md:flex-1 md:min-w-0 mt-6 md:mt-0 flex flex-col gap-2 text-center md:text-left';

  const storyClass = isLandscape
    ? 'font-sans text-[16px] md:text-[18px] text-text font-normal leading-[1.65] w-full max-w-[56ch] mx-auto md:mx-0'
    : 'font-sans text-[16px] md:text-[18px] text-text font-normal leading-[1.65] w-full max-w-[56ch]';

  const detailsClass = isLandscape
    ? 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-x-6 gap-y-2 pt-2 md:pt-0 mt-0.5 md:mt-0 border-t md:border-t-0 md:border-l border-line md:pl-4 text-left'
    : 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-2 pt-2 mt-0.5 border-t border-line text-left';

  if (reducedMotion) {
    return (
      <article className="relative w-full py-10 md:py-16">
        <div className={rowClass}>
          <div className="relative shrink-0 w-full mx-auto md:mx-0" style={{ maxWidth: frameWidthCss }}>
            {renderGlow(false)}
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
              className="relative z-10 w-full overflow-hidden rounded-[var(--radius-photo)] bg-surface cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-bg"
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

          <div
            className={infoBoxClass}
            style={isLandscape ? { maxWidth: landscapeInfoWidthCss } : undefined}
          >
            <div className="w-full h-[1px] bg-line" aria-hidden="true" />
            {placeAndYear && (
              <p className="font-mono text-[12px] md:text-[13px] text-text/75 tracking-wider pt-0.5">
                <span className="text-accent tabular-nums mr-2">{photo.id}</span>
                <EditableField value={placeAndYear} />
              </p>
            )}
            {isLandscape ? (
              <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.4fr)_minmax(0,0.6fr)] gap-x-5 gap-y-2 items-start pt-0.5">
                {photo.story && (
                  <div className="min-w-0">
                    <p className={storyClass}>{photo.story}</p>
                  </div>
                )}
                {photo.light && (
                  <div className="min-w-0 pt-2 md:pt-0 border-t md:border-t-0 md:border-l border-line md:pl-4 text-left">
                    <span className="font-mono text-[11px] md:text-[12px] text-text/70 uppercase tracking-[0.14em] block mb-0.5">
                      Light
                    </span>
                    <p className="font-sans text-[14px] md:text-[15.5px] text-text/90 font-normal leading-[1.45]">
                      {photo.light}
                    </p>
                  </div>
                )}
                {photo.lookCloser && (
                  <div className="min-w-0 pt-2 md:pt-0 border-t md:border-t-0 md:border-l border-line md:pl-4 text-left">
                    <span className="font-mono text-[11px] md:text-[12px] text-text/70 uppercase tracking-[0.14em] block mb-0.5">
                      Look closer
                    </span>
                    <p className="font-sans text-[14px] md:text-[15.5px] text-text/90 font-normal leading-[1.45]">
                      {photo.lookCloser}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <>
                {photo.story && <p className={storyClass}>{photo.story}</p>}
                {(photo.light || photo.lookCloser) && (
                  <div className={detailsClass}>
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
              </>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      ref={itemRef}
      className="relative w-full h-[130svh] md:h-[135svh]"
    >
      <div className={stageClass}>
        <div className={rowClass}>
          {/* Photo wrapper + four-corner radial glow behind the sharp frame (Scroll 1 reveal) */}
          <div className="relative shrink-0 w-full mx-auto md:mx-0" style={{ maxWidth: frameWidthCss }}>
            {renderGlow(true)}

            <motion.div
              ref={frameMotionRef}
              style={
                isMobile
                  ? { opacity: frameOpacity, scale: mobileFrameScale, y: mobileFrameY }
                  : { opacity: frameOpacity }
              }
              className="relative z-10 w-full"
            >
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
            </motion.div>
          </div>

          {/* Photo record: hairline -> masked place/year -> line-by-line story -> Light & Look closer */}
          <div
            className={infoBoxClass}
            style={isLandscape ? { maxWidth: landscapeInfoWidthCss } : undefined}
          >
            <div aria-hidden="true" className="w-full h-[1px] overflow-hidden">
              <motion.span
                ref={hairlineRef}
                style={{ scaleX: hairlineScaleX }}
                className="block w-full h-full bg-line origin-left"
              />
            </div>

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

            {isLandscape ? (
              <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-x-5 gap-y-2 items-start pt-0.5">
                {photo.story && (
                  <div className="min-w-0">
                    <StoryLines
                      text={photo.story}
                      progress={revealProgress}
                      className={storyClass}
                    />
                  </div>
                )}
                {(photo.light || photo.lookCloser) && (
                  <motion.div
                    ref={detailsRef}
                    style={{ opacity: detailsOpacity, y: detailsY }}
                    className="grid grid-cols-1 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-x-4 gap-y-2 pt-2 md:pt-0 border-t md:border-t-0 md:border-l border-line md:pl-4 text-left"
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
            ) : (
              <>
                {photo.story && (
                  <StoryLines
                    text={photo.story}
                    progress={revealProgress}
                    className={storyClass}
                  />
                )}

                {(photo.light || photo.lookCloser) && (
                  <motion.div
                    ref={detailsRef}
                    style={{ opacity: detailsOpacity, y: detailsY }}
                    className={detailsClass}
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
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default React.memo(ScrollRevealGalleryItem);
