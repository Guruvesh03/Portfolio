import React, { useState } from 'react';
import { motion } from 'framer-motion';
import EditableField from './EditableField';

export default function FieldPhoto({
  photo,
  onClick,
  priority = false,
  className = '',
  showCaption = true,
  sizes = '(min-width: 1024px) 33vw, 100vw',
  captionOpacity,
  shadowOpacity,
  coverY,
  imageScale,
  interactive = true,
  forceVisible = false,
  onFocus,
  onBlur,
}) {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const aspectRatio = photo.width && photo.height ? `${photo.width} / ${photo.height}` : '4 / 3';

  // Accurate srcSet descriptors using actual gridWidth/width (no duplicate entries)
  const gridW = photo.gridWidth || photo.width;
  const srcSetParts = [];
  if (photo.grid && photo.grid !== photo.src && gridW && gridW !== photo.width) {
    srcSetParts.push(`${photo.grid} ${gridW}w`);
  }
  if (photo.src && photo.width) {
    srcSetParts.push(`${photo.src} ${photo.width}w`);
  }
  const srcSet = srcSetParts.length > 0 ? srcSetParts.join(', ') : undefined;
  const defaultSrc =
    srcSetParts.length > 1 ? photo.grid || photo.src : photo.src || photo.grid;

  return (
    <figure className={`group flex flex-col ${className}`}>
      <div className="relative w-full">
        {shadowOpacity !== undefined && (
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none rounded-[var(--radius-photo)]"
            style={{
              opacity: shadowOpacity,
              boxShadow: 'var(--shadow-overlap)',
            }}
          />
        )}
        <div
          data-cursor={interactive ? 'view' : undefined}
          className={`relative z-10 w-full overflow-hidden rounded-[var(--radius-photo)] bg-surface focus-within:ring-1 focus-within:ring-accent focus-visible:outline-none ${
            interactive ? 'cursor-pointer' : 'cursor-default'
          }`}
          style={{
            aspectRatio,
            backgroundImage: photo.blur ? `url("${photo.blur}")` : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
          onClick={interactive ? onClick : undefined}
          onKeyDown={(e) => {
            if (!onClick) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClick();
            }
          }}
          onFocus={onFocus}
          onBlur={onBlur}
          tabIndex={onClick ? 0 : undefined}
          role={onClick ? 'button' : undefined}
          aria-label={onClick ? `View photo: ${photo.caption}` : undefined}
        >
          {!hasError ? (
            imageScale !== undefined ? (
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
                style={forceVisible ? { scale: 1 } : { scale: imageScale, willChange: 'transform' }}
                className={`block w-full h-full object-contain transition-opacity duration-300 motion-reduce:transition-none ${
                  isLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ) : (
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
                className={`block w-full h-full object-contain transition-opacity duration-300 motion-reduce:transition-none ${
                  isLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )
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

          {/* Scroll-linked lifting cover overlay (when coverY is provided) */}
          {coverY !== undefined && (
            <motion.div
              aria-hidden="true"
              className="absolute inset-0 z-20 bg-bg pointer-events-none"
              style={{
                y: forceVisible ? '-100%' : coverY,
                willChange: 'transform',
              }}
            />
          )}
        </div>
      </div>

      {showCaption && (
        <motion.figcaption
          style={
            forceVisible
              ? { opacity: 1 }
              : captionOpacity !== undefined
              ? { opacity: captionOpacity }
              : undefined
          }
          className="mt-2.5 flex flex-col gap-1 font-mono text-xs text-muted transition-[color,filter] duration-300 group-hover:brightness-125 group-hover:text-text"
        >
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex-1 truncate">
              <EditableField
                value={photo.caption}
                className="text-muted group-hover:text-text transition-colors duration-300"
              />
            </div>
            <div className="flex-shrink-0">
              <EditableField
                value={photo.year}
                className="text-muted group-hover:text-text transition-colors duration-300"
              />
            </div>
          </div>
          {photo.alt && !photo.alt.startsWith('[EDIT') && (
            <p className="font-sans text-[11px] leading-relaxed text-muted line-clamp-2">
              {photo.alt}
            </p>
          )}
        </motion.figcaption>
      )}
    </figure>
  );
}
