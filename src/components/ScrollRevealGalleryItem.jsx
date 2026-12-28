import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import EditableField from './EditableField';

// 3-beat upright scroll-driven showcase (100% reversible — photos re-hide cleanly):
//   Beat 1 (0.00 → 0.18): Upright photo reveals cleanly via clip-path + opacity (scale stays 1.0)
//   Beat 2 (0.18 → 0.34): Full unobstructed photo hold (all 4 edges visible, zero text on image)
//   Beat 3 (0.34 → 0.74): Crisp smooth zoom-IN (scale 1.0 → 1.24) + bottom-right Instrument Serif italic title straddling the edge
//   Exit   (0.82 → 1.00): Graceful fade & aperture close; scrolling back up reverses the entire sequence
export default function ScrollRevealGalleryItem({
  photo,
  index,
  onSelect,
  priority = false,
  sizes = '(min-width: 1024px) 840px, calc(100vw - 48px)',
}) {
  const itemRef = useRef(null);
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

  const isLandscape = (photo.width || 0) > (photo.height || 0);
  const aspect = photo.width && photo.height ? photo.width / photo.height : 0.75;
  const aspectRatioCss = photo.width && photo.height ? `${photo.width} / ${photo.height}` : '4 / 3';
  const halfNativeW = photo.width ? Math.floor(photo.width / 2) : 1152;

  // Generous frame sizing while fitting cleanly inside sticky 100svh + quiet nav + straddling title + metadata
  const frameMaxW = isLandscape
    ? `min(100%, 840px, ${halfNativeW}px, calc(56svh * ${aspect.toFixed(4)}))`
    : `min(100%, 500px, ${halfNativeW}px, calc(60svh * ${aspect.toFixed(4)}))`;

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

  const { scrollYProgress } = useScroll({
    target: itemRef,
    offset: ['start 86%', 'end 14%'],
  });

  // Slightly crisper damped spring so zoom-in feels responsive yet still velvety
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 92,
    damping: 24,
    mass: 0.55,
    restDelta: 0.0004,
  });

  // Direct clip-path aperture reveal & re-hide (zero sliding cover -> zero border/corner leak)
  const clipPath = useTransform(
    smoothProgress,
    [0, 0.18, 0.84, 1],
    [
      'inset(10% 8% 10% 8% round 6px)',
      'inset(0% 0% 0% 0% round 6px)',
      'inset(0% 0% 0% 0% round 6px)',
      'inset(10% 8% 10% 8% round 6px)',
    ]
  );

  const frameOpacity = useTransform(smoothProgress, [0, 0.16, 0.84, 1], [0, 1, 1, 0]);

  // Beat 1–2: STRICTLY 1.0 (user sees full uncropped photo first)
  // Beat 3 (0.34 → 0.74): slightly faster, tactile slow zoom-IN (1.0 → 1.24 desktop / 1.18 mobile)
  const zoomScale = useTransform(
    smoothProgress,
    [0, 0.34, 0.74, 1],
    isMobile ? [1, 1, 1.18, 1.18] : [1, 1, 1.24, 1.24]
  );

  const zoomY = useTransform(
    smoothProgress,
    [0, 0.34, 0.74, 1],
    isMobile ? [0, 0, -8, -8] : [0, 0, -14, -14]
  );

  // Subtle bottom-right scrim fades in only with the zoom-in so the upper half of the title reads sharply
  const scrimOpacity = useTransform(smoothProgress, [0.32, 0.5, 0.84, 0.96], [0, 1, 1, 0]);

  // Straddling bottom-right Instrument Serif italic title (half on photo, half outside)
  const titleOpacity = useTransform(smoothProgress, [0.34, 0.52, 0.84, 0.96], [0, 1, 1, 0]);
  const titleY = useTransform(smoothProgress, [0.34, 0.54, 0.84, 1], [22, 0, 0, -10]);
  const titleScale = useTransform(smoothProgress, [0.34, 0.56, 0.88], [0.96, 1, 1.01]);

  // Supporting metadata beneath the frame stays calm and clear of the straddling title
  const metaOpacity = useTransform(smoothProgress, [0.14, 0.26, 0.82, 0.94], [0, 1, 1, 0]);
  const metaY = useTransform(smoothProgress, [0.14, 0.26, 0.82, 0.96], [12, 0, 0, -8]);

  const placeAndYear = [photo.caption, photo.year].filter(Boolean).join(' · ');
  const openLightbox = () => onSelect(index);

  const titleStyle = {
    fontFamily: 'var(--font-display-italic)',
    fontSize: isLandscape
      ? 'clamp(2.1rem, 4.9vw, 4.2rem)'
      : 'clamp(1.9rem, 4.1vw, 3.35rem)',
  };

  if (reducedMotion) {
    return (
      <article className="relative w-full flex flex-col items-center py-12">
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
                onLoad={() => setIsLoaded(true)}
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
            className="pointer-events-none select-none absolute right-2 sm:right-4 md:right-5 bottom-0 translate-y-[48%] z-20 text-right italic font-normal text-[#FFFFFF] leading-[0.94] tracking-[-0.02em] drop-shadow-[0_6px_22px_rgba(0,0,0,0.8)] max-w-[92%]"
            style={titleStyle}
          >
            {photo.title}
          </h3>
        </div>

        <div className="w-full max-w-[56ch] mx-auto mt-10 sm:mt-12 pt-3 border-t border-line flex flex-col gap-2 text-center">
          {placeAndYear && (
            <p className="font-mono text-[11px] text-muted tracking-wider">
              <span className="text-accent tabular-nums mr-2">{photo.id}</span>
              <EditableField value={placeAndYear} />
            </p>
          )}
          {photo.story && (
            <p className="font-sans text-[13.5px] sm:text-sm text-text/90 leading-relaxed font-light">
              {photo.story}
            </p>
          )}
          {(photo.light || photo.lookCloser) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-2 border-t border-line text-left">
              {photo.light && (
                <div>
                  <span className="font-mono text-[10px] text-muted uppercase tracking-[0.16em] block mb-0.5">
                    Light
                  </span>
                  <p className="font-sans text-[12.5px] text-text/85 leading-relaxed font-light">
                    {photo.light}
                  </p>
                </div>
              )}
              {photo.lookCloser && (
                <div>
                  <span className="font-mono text-[10px] text-muted uppercase tracking-[0.16em] block mb-0.5">
                    Look closer
                  </span>
                  <p className="font-sans text-[12.5px] text-text/85 leading-relaxed font-light">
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
      className="relative w-full h-[140svh] md:h-[170svh]"
    >
      {/* Sticky cinema viewport holding the upright frame calmly while zooming in */}
      <div className="sticky top-0 h-[100svh] flex flex-col items-center justify-center pt-14 pb-5">
        <motion.div
          style={{
            opacity: frameOpacity,
            willChange: 'opacity',
          }}
          className="w-full mx-auto flex flex-col items-center"
        >
          {/* Relative wrapper so bottom-right title cleanly straddles half on / half outside the clipped frame */}
          <div className="relative w-full mx-auto" style={{ maxWidth: frameMaxW }}>
            <motion.div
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
              style={{
                aspectRatio: aspectRatioCss,
                clipPath,
                willChange: 'clip-path',
              }}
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
                    src={defaultSrc}
                    srcSet={srcSet}
                    sizes={sizes}
                    alt={photo.alt.startsWith('[EDIT') ? 'Field observation photograph' : photo.alt}
                    width={photo.width}
                    height={photo.height}
                    loading={priority ? 'eager' : 'lazy'}
                    decoding="async"
                    onLoad={() => setIsLoaded(true)}
                    onError={() => setHasError(true)}
                    style={{
                      scale: zoomScale,
                      y: zoomY,
                      willChange: 'transform',
                    }}
                    className={`block w-full h-full object-contain transition-opacity duration-300 ${
                      isLoaded ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-surface text-center">
                    <span className="font-mono text-[11px] text-muted tracking-wider uppercase mb-1">
                      Field note
                    </span>
                    <span className="font-mono text-xs text-muted/60">
                      {photo.src.split('/').pop()}
                    </span>
                  </div>
                )}
              </div>

              {/* Subtle bottom-right scrim appearing only as zoom-in begins */}
              <motion.div
                aria-hidden="true"
                style={{
                  opacity: scrimOpacity,
                  background:
                    'linear-gradient(to top left, rgba(10, 13, 12, 0.78) 0%, rgba(10, 13, 12, 0.28) 32%, transparent 58%)',
                }}
                className="pointer-events-none absolute inset-0"
              />
            </motion.div>

            {/* Bottom-right Instrument Serif italic title — half on the photo, half outside below */}
            <div className="pointer-events-none select-none absolute right-2 sm:right-4 md:right-5 bottom-0 translate-y-[48%] z-20 max-w-[92%]">
              <motion.h3
                style={{
                  ...titleStyle,
                  opacity: titleOpacity,
                  y: titleY,
                  scale: titleScale,
                  transformOrigin: 'right center',
                  willChange: 'transform, opacity',
                }}
                className="text-right italic font-normal text-[#FFFFFF] leading-[0.94] tracking-[-0.02em] drop-shadow-[0_6px_22px_rgba(0,0,0,0.85)]"
              >
                {photo.title}
              </motion.h3>
            </div>
          </div>

          {/* Quiet compact metadata spaced cleanly below the half-protruding title */}
          <motion.div
            style={{
              opacity: metaOpacity,
              y: metaY,
              willChange: 'transform, opacity',
            }}
            className="w-full max-w-[58ch] mx-auto mt-9 sm:mt-11 md:mt-12 pt-2.5 border-t border-line flex flex-col gap-1.5 text-center"
          >
            {placeAndYear && (
              <p className="font-mono text-[10.5px] sm:text-[11px] text-muted tracking-wider">
                <span className="text-accent tabular-nums mr-2">{photo.id}</span>
                <EditableField value={placeAndYear} />
              </p>
            )}
            {photo.story && (
              <p className="font-sans text-[12.5px] sm:text-[13.5px] text-text/90 leading-relaxed font-light line-clamp-2 sm:line-clamp-3">
                {photo.story}
              </p>
            )}
            {(photo.light || photo.lookCloser) && (
              <div className="hidden sm:grid sm:grid-cols-2 gap-x-6 pt-2 mt-0.5 border-t border-line text-left">
                {photo.light && (
                  <p className="text-[11.5px] text-muted leading-snug">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted mr-1.5">
                      Light:
                    </span>
                    <span className="font-sans text-text/80">{photo.light}</span>
                  </p>
                )}
                {photo.lookCloser && (
                  <p className="text-[11.5px] text-muted leading-snug">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted mr-1.5">
                      Look closer:
                    </span>
                    <span className="font-sans text-text/80">{photo.lookCloser}</span>
                  </p>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      </div>
    </article>
  );
}
