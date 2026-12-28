import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

const TRANSITION_EASE = [0.2, 0.7, 0.2, 1];

function classifyOrientation(width, height) {
  if (!width || !height || width <= 0 || height <= 0) return null;
  if (width > height) return 'landscape';
  if (height > width) return 'portrait';
  return 'square';
}

function getPhotoKey(photo) {
  return photo?.src || photo?.id || '';
}

function PhotoMetadata({ photo, orientation }) {
  const placeAndYear = [photo.caption, photo.year].filter(Boolean).join(' · ');
  const cameraAndLens = [photo.camera, photo.lens].filter(Boolean).join(' · ');
  const hasDetailFields = Boolean(photo.light || photo.lookCloser);
  const altFallback = photo.title || 'Photograph';

  if (orientation === 'portrait') {
    return (
      <div className="flex flex-col gap-4 w-full min-w-0">
        <div>
          {photo.id && (
            <span className="font-mono text-xs text-accent tabular-nums block mb-2">
              {photo.id}
            </span>
          )}
          <h2 className="font-serif text-2xl sm:text-3xl lg:text-[2.25rem] font-normal text-text leading-[1.1] tracking-tight break-words">
            {altFallback}
          </h2>
        </div>

        {(placeAndYear || cameraAndLens) && (
          <div className="pb-4 border-b border-line space-y-1">
            {placeAndYear && (
              <p className="font-mono text-xs text-muted tracking-wider">
                {placeAndYear}
              </p>
            )}
            {cameraAndLens && (
              <p className="font-mono text-[11px] text-muted/90 tracking-wide">
                {cameraAndLens}
              </p>
            )}
          </div>
        )}

        {photo.story && (
          <p className="font-sans text-sm sm:text-[15px] text-text/90 leading-relaxed font-light max-w-[46ch]">
            {photo.story}
          </p>
        )}

        {hasDetailFields && (
          <div className="flex flex-col gap-3 pt-1">
            {photo.light && (
              <div className="border-t border-line pt-3">
                <span className="font-mono text-[10px] text-muted uppercase tracking-[0.16em] block mb-1">
                  Light
                </span>
                <p className="font-sans text-sm text-text/85 leading-relaxed font-light max-w-[46ch]">
                  {photo.light}
                </p>
              </div>
            )}
            {photo.lookCloser && (
              <div className="border-t border-line pt-3">
                <span className="font-mono text-[10px] text-muted uppercase tracking-[0.16em] block mb-1">
                  Look closer
                </span>
                <p className="font-sans text-sm text-text/85 leading-relaxed font-light max-w-[46ch]">
                  {photo.lookCloser}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (orientation === 'square') {
    return (
      <div className="w-full max-w-[60ch] mx-auto pt-5 border-t border-line flex flex-col items-center text-center gap-2.5">
        <div className="space-y-1">
          <h2 className="font-serif text-xl sm:text-2xl font-normal text-text leading-tight">
            {altFallback}
          </h2>
          {placeAndYear && (
            <p className="font-mono text-xs text-muted tracking-wider">
              {placeAndYear}
            </p>
          )}
          {cameraAndLens && (
            <p className="font-mono text-[11px] text-muted/90 tracking-wide">
              {cameraAndLens}
            </p>
          )}
        </div>

        {photo.story && (
          <p className="font-sans text-sm sm:text-[15px] text-text/90 leading-relaxed font-light">
            {photo.story}
          </p>
        )}

        {hasDetailFields && (
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-center gap-x-8 gap-y-2 pt-2 text-xs">
            {photo.light && (
              <p className="text-muted">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted mr-2">
                  Light:
                </span>
                <span className="font-sans text-text/85">{photo.light}</span>
              </p>
            )}
            {photo.lookCloser && (
              <p className="text-muted">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted mr-2">
                  Look closer:
                </span>
                <span className="font-sans text-text/85">{photo.lookCloser}</span>
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  // Landscape: full-width metadata directly beneath the photograph
  return (
    <div className="w-full max-w-[1040px] mx-auto pt-3.5 md:pt-4 border-t border-line flex flex-col gap-2.5">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-6">
        <div className="flex items-baseline gap-3 min-w-0">
          {photo.id && (
            <span className="font-mono text-xs text-accent tabular-nums shrink-0">
              {photo.id}
            </span>
          )}
          <h2 className="font-serif text-xl sm:text-2xl font-normal text-text leading-tight break-words">
            {altFallback}
          </h2>
        </div>

        {(placeAndYear || cameraAndLens) && (
          <div className="flex flex-col sm:items-end gap-0.5 shrink-0">
            {placeAndYear && (
              <p className="font-mono text-xs text-muted tracking-wider">
                {placeAndYear}
              </p>
            )}
            {cameraAndLens && (
              <p className="font-mono text-[11px] text-muted/90 tracking-wide">
                {cameraAndLens}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-x-8 gap-y-2.5 items-start">
        {photo.story && (
          <p
            className={`font-sans text-sm text-text/90 leading-relaxed font-light max-w-[65ch] ${
              hasDetailFields ? 'md:col-span-7' : 'md:col-span-12'
            }`}
          >
            {photo.story}
          </p>
        )}

        {hasDetailFields && (
          <div
            className={`flex flex-col gap-1.5 text-xs ${
              photo.story ? 'md:col-span-5' : 'md:col-span-12 sm:flex-row sm:gap-8'
            }`}
          >
            {photo.light && (
              <p className="text-muted leading-relaxed">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted mr-2">
                  Light:
                </span>
                <span className="font-sans text-text/85 text-[13px]">{photo.light}</span>
              </p>
            )}
            {photo.lookCloser && (
              <p className="text-muted leading-relaxed">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted mr-2">
                  Look closer:
                </span>
                <span className="font-sans text-text/85 text-[13px]">{photo.lookCloser}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Lightbox({
  photos,
  currentIndex,
  onClose,
  onNavigate,
}) {
  const isOpen = currentIndex !== null && currentIndex >= 0 && currentIndex < photos.length;
  const currentPhoto = isOpen ? photos[currentIndex] : null;
  const reducedMotion = useReducedMotion();

  const modalRef = useRef(null);
  const stageScrollRef = useRef(null);
  const closeBtnRef = useRef(null);
  const imgRef = useRef(null);
  const openerRef = useRef(null);

  // Cache browser-decoded natural dimensions per photo src (reflects EXIF orientation)
  const [decodedDims, setDecodedDims] = useState({});
  const [failedSrcs, setFailedSrcs] = useState({});

  const recordDecodedDimensions = useCallback((photoKey, imgEl) => {
    if (!photoKey || !imgEl) return;

    const commit = () => {
      const nw = imgEl.naturalWidth;
      const nh = imgEl.naturalHeight;
      if (nw > 0 && nh > 0) {
        setDecodedDims((prev) => {
          const existing = prev[photoKey];
          if (existing && existing.width === nw && existing.height === nh) return prev;
          return { ...prev, [photoKey]: { width: nw, height: nh } };
        });
      }
    };

    if (typeof imgEl.decode === 'function') {
      imgEl.decode().then(commit).catch(commit);
    } else {
      commit();
    }
  }, []);

  // Capture cached image dimensions immediately if the browser already decoded it
  useEffect(() => {
    if (!isOpen || !currentPhoto) return;
    const key = getPhotoKey(currentPhoto);
    const imgEl = imgRef.current;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      recordDecodedDimensions(key, imgEl);
    }
  }, [isOpen, currentPhoto, recordDecodedDimensions]);

  // Reset mobile/overflow scroll position when navigating between photographs
  useEffect(() => {
    if (stageScrollRef.current) {
      stageScrollRef.current.scrollTop = 0;
    }
  }, [currentIndex]);

  // Remember element that opened the lightbox and restore focus on close
  useEffect(() => {
    let focusTimer = null;
    if (isOpen) {
      if (!openerRef.current && document.activeElement instanceof HTMLElement) {
        openerRef.current = document.activeElement;
      }
      document.body.style.overflow = 'hidden';
      focusTimer = setTimeout(() => closeBtnRef.current?.focus({ preventScroll: true }), 40);
    } else {
      document.body.style.overflow = '';
      if (openerRef.current) {
        openerRef.current.focus({ preventScroll: true });
        openerRef.current = null;
      }
    }
    return () => {
      if (focusTimer) clearTimeout(focusTimer);
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Keyboard navigation, Escape close, and focus trap
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onNavigate((currentIndex - 1 + photos.length) % photos.length);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNavigate((currentIndex + 1) % photos.length);
      } else if (e.key === 'Tab') {
        if (!modalRef.current) return;
        const focusable = Array.from(
          modalRef.current.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null && !el.disabled);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !modalRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !modalRef.current.contains(document.activeElement)
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentIndex, photos.length, onClose, onNavigate]);

  // Determine orientation strictly from decoded natural dimensions (falling back to metadata only pre-load)
  const currentKey = currentPhoto ? getPhotoKey(currentPhoto) : '';
  const currentDecoded = currentKey ? decodedDims[currentKey] : null;
  const activeWidth = currentDecoded?.width || currentPhoto?.width || 0;
  const activeHeight = currentDecoded?.height || currentPhoto?.height || 0;
  const orientation = classifyOrientation(activeWidth, activeHeight) || 'landscape';
  const isFailed = currentKey ? Boolean(failedSrcs[currentKey]) : false;

  // Deterministic left/right alternation for successive portrait photographs (never random)
  const portraitSide = useMemo(() => {
    if (!isOpen || orientation !== 'portrait') return 'left';
    let precedingPortraits = 0;
    for (let i = 0; i < currentIndex; i++) {
      const p = photos[i];
      const key = getPhotoKey(p);
      const dims = decodedDims[key];
      const w = dims?.width || p?.width || 0;
      const h = dims?.height || p?.height || 0;
      if (classifyOrientation(w, h) === 'portrait') {
        precedingPortraits += 1;
      }
    }
    return precedingPortraits % 2 === 1 ? 'right' : 'left';
  }, [isOpen, orientation, currentIndex, photos, decodedDims]);

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  const renderImage = (maxHeightClass) => {
    if (!currentPhoto) return null;

    if (isFailed) {
      return (
        <div className="flex w-full max-w-[360px] aspect-[4/3] items-center justify-center rounded-[var(--radius-photo)] bg-surface text-muted font-mono text-xs flex-col p-6 text-center">
          <span>[Photo missing: {currentPhoto.src.split('/').pop()}]</span>
        </div>
      );
    }

    return (
      <img
        ref={imgRef}
        src={currentPhoto.src}
        alt={
          currentPhoto.alt && !currentPhoto.alt.startsWith('[EDIT')
            ? currentPhoto.alt
            : currentPhoto.title || 'Field observation photograph'
        }
        decoding="async"
        onLoad={(e) => recordDecodedDimensions(currentKey, e.currentTarget)}
        onError={() =>
          setFailedSrcs((prev) => ({ ...prev, [currentKey]: true }))
        }
        className={`block w-auto h-auto max-w-full ${maxHeightClass} object-contain rounded-[var(--radius-photo)]`}
      />
    );
  };

  return (
    <AnimatePresence>
      {isOpen && currentPhoto && (
        <motion.div
          ref={modalRef}
          data-theme="dark"
          data-lightbox-orientation={orientation}
          data-lightbox-portrait-side={orientation === 'portrait' ? portraitSide : undefined}
          role="dialog"
          aria-modal="true"
          aria-label={
            currentPhoto.title
              ? `Photograph: ${currentPhoto.title}`
              : 'Field notes photo lightbox'
          }
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.2 }}
          className="fixed inset-0 z-[80] flex flex-col p-4 sm:p-5 md:p-7 bg-bg/95 backdrop-blur-md"
          onClick={handleBackdropClick}
        >
          {/* Top Bar: Counter & Close Control */}
          <div className="flex items-center justify-between font-mono text-xs text-muted max-w-[1440px] w-full mx-auto pb-3 border-b border-line shrink-0">
            <span className="tabular-nums">
              {String(currentIndex + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
            </span>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              className="glass min-h-[44px] px-5 py-2 text-text hover:text-accent font-mono text-xs uppercase tracking-widest transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent flex items-center justify-center cursor-pointer"
              aria-label="Close lightbox modal"
            >
              <span className="relative z-[1]">[esc] close</span>
            </button>
          </div>

          {/* Center Area: flanking prev/next on md+ (never covering the photo) + orientation-aware stage */}
          <div
            className="flex-1 min-h-0 flex items-center gap-3 md:gap-5 max-w-[1440px] w-full mx-auto py-4"
            onClick={handleBackdropClick}
          >
            {/* Desktop Previous Button (outside photograph) */}
            <button
              type="button"
              onClick={() => onNavigate((currentIndex - 1 + photos.length) % photos.length)}
              className="hidden md:flex glass shrink-0 min-h-[44px] min-w-[44px] px-3.5 py-2.5 font-mono text-xs text-text hover:text-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent items-center justify-center cursor-pointer"
              aria-label="Previous photograph"
            >
              <span className="relative z-[1]">&larr;</span>
            </button>

            {/* Scrollable Stage Container (prevents clipping on short viewports & mobile) */}
            <div
              ref={stageScrollRef}
              className="scrollbar-none flex-1 min-w-0 h-full overflow-y-auto flex items-start md:items-center justify-center"
              onClick={handleBackdropClick}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={currentKey}
                  initial={reducedMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reducedMotion ? undefined : { opacity: 0 }}
                  transition={{ duration: reducedMotion ? 0 : 0.2, ease: TRANSITION_EASE }}
                  className="w-full my-auto"
                  onClick={handleBackdropClick}
                >
                  {orientation === 'portrait' && (
                    <div
                      className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 lg:gap-12 items-start md:items-center w-full max-w-[1160px] mx-auto"
                      onClick={handleBackdropClick}
                    >
                      {/* Portrait Image Column (mirror-symmetric 6/6 split on md+) */}
                      <div
                        className={`md:col-span-6 flex justify-center ${
                          portraitSide === 'right'
                            ? 'md:order-2 md:justify-start'
                            : 'md:order-1 md:justify-end'
                        }`}
                        onClick={handleBackdropClick}
                      >
                        {renderImage('max-h-[56svh] md:max-h-[78svh]')}
                      </div>

                      {/* Portrait Metadata Column (beside photo on md+, stacked below on mobile) */}
                      <div
                        className={`md:col-span-6 flex ${
                          portraitSide === 'right'
                            ? 'md:order-1 md:justify-end'
                            : 'md:order-2 md:justify-start'
                        }`}
                      >
                        <div className="w-full md:max-w-[440px] text-left">
                          <PhotoMetadata photo={currentPhoto} orientation="portrait" />
                        </div>
                      </div>
                    </div>
                  )}

                  {orientation === 'square' && (
                    <div
                      className="w-full max-w-[960px] mx-auto flex flex-col items-center gap-5"
                      onClick={handleBackdropClick}
                    >
                      <div className="w-full flex justify-center">
                        {renderImage('max-h-[54svh] md:max-h-[60svh]')}
                      </div>
                      <PhotoMetadata photo={currentPhoto} orientation="square" />
                    </div>
                  )}

                  {orientation === 'landscape' && (
                    <div
                      className="w-full max-w-[1040px] mx-auto flex flex-col gap-3.5 md:gap-4"
                      onClick={handleBackdropClick}
                    >
                      <div className="w-full flex justify-center">
                        {renderImage('max-h-[50svh] sm:max-h-[52svh] md:max-h-[55svh]')}
                      </div>
                      <PhotoMetadata photo={currentPhoto} orientation="landscape" />
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Desktop Next Button (outside photograph) */}
            <button
              type="button"
              onClick={() => onNavigate((currentIndex + 1) % photos.length)}
              className="hidden md:flex glass shrink-0 min-h-[44px] min-w-[44px] px-3.5 py-2.5 font-mono text-xs text-text hover:text-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent items-center justify-center cursor-pointer"
              aria-label="Next photograph"
            >
              <span className="relative z-[1]">&rarr;</span>
            </button>
          </div>

          {/* Mobile Bottom Navigation Bar (keeps phone photos 100% unobstructed) */}
          <div className="flex md:hidden items-center justify-between gap-4 pt-3 border-t border-line shrink-0">
            <button
              type="button"
              onClick={() => onNavigate((currentIndex - 1 + photos.length) % photos.length)}
              className="glass min-h-[44px] px-4 py-2 font-mono text-xs text-text hover:text-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent flex items-center justify-center cursor-pointer"
              aria-label="Previous photograph"
            >
              <span className="relative z-[1]">&larr; prev</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate((currentIndex + 1) % photos.length)}
              className="glass min-h-[44px] px-4 py-2 font-mono text-xs text-text hover:text-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent flex items-center justify-center cursor-pointer"
              aria-label="Next photograph"
            >
              <span className="relative z-[1]">next &rarr;</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
