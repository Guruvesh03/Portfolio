import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { photos } from '../data/photos';
import { CoverRevealCard } from '../components/FieldNoteStack';
import FieldPhoto from '../components/FieldPhoto';
import FieldRecord from '../components/FieldRecord';
import Lightbox from '../components/Lightbox';
import MarkerHighlight from '../components/MarkerHighlight';
import WeightBloom from '../components/WeightBloom';

export default function Photography() {
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const reducedMotion = useReducedMotion();

  let portraitCounter = 0;

  return (
    <main id="main-content" data-theme="dark" className="w-full min-h-screen bg-bg text-text pb-28 md:pb-40">
      <section
        id="field-notes-archive"
        aria-label="Field notes archive"
        className="max-w-[1280px] mx-auto px-6 pt-24 md:pt-28"
      >
        {/* Navigation Breadcrumb (min 44px tap target) */}
        <div className="mb-8">
          <Link
            to="/"
            className="min-h-[44px] inline-flex items-center font-mono text-xs text-muted hover:text-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            &larr; Back to overview
          </Link>
        </div>

        {/* Header Block */}
        <header className="mb-16 md:mb-24 pb-8 border-b border-line">
          <span className="font-mono text-xs text-muted uppercase tracking-widest block mb-3">
            archive // field notes
          </span>
          <WeightBloom
            as="h1"
            text="Field notes"
            mode="load"
            className="font-serif font-normal text-text tracking-tight mb-4"
            style={{ fontSize: 'clamp(2.5rem, 7vw, 5rem)', lineHeight: 1 }}
          />
          <MarkerHighlight
            as="p"
            text="Field notes on light, urban wildlife, and overlooked structures in Nashik."
            phrase="light, urban wildlife, and overlooked structures"
            mode="scroll"
            className="font-sans text-base md:text-lg text-muted max-w-2xl font-light"
          />
        </header>

        {/* Editorial entries: generous 140px desktop / 72px phone spacing */}
        <div className="flex flex-col gap-[72px] md:gap-[140px]">
          {photos.map((photo, index) => {
            const isLandscape = (photo.width || 0) > (photo.height || 0);
            const aspect =
              photo.width && photo.height ? photo.width / photo.height : 0.75;
            // Never display wider than half native pixel width (protects 01, 08, 09 = 1086px -> 543px max)
            const halfNativeW = photo.width ? Math.floor(photo.width / 2) : 1232;
            const priority = index === 0;

            if (isLandscape) {
              const maxLandscapeW = Math.min(1232, halfNativeW);
              const sizes = `(min-width: 1280px) ${maxLandscapeW}px, calc(100vw - 48px)`;

              return (
                <article key={photo.id || photo.src} className="w-full">
                  <div
                    className="w-full mx-auto"
                    style={{ maxWidth: `${maxLandscapeW}px` }}
                  >
                    {reducedMotion ? (
                      <FieldPhoto
                        photo={photo}
                        priority={priority}
                        showCaption={false}
                        sizes={sizes}
                        onClick={() => setLightboxIndex(index)}
                      />
                    ) : (
                      <CoverRevealCard
                        photo={photo}
                        index={index}
                        priority={priority}
                        showCaption={false}
                        sizes={sizes}
                        onSelect={setLightboxIndex}
                      />
                    )}
                    <FieldRecord photo={photo} layout="below" className="mt-8" />
                  </div>
                </article>
              );
            }

            // Portrait: side-by-side on md+, alternating left/right, max height 88vh & max width w/2
            const photoOnRight = portraitCounter % 2 === 1;
            portraitCounter += 1;

            const portraitMaxW = `min(100%, ${halfNativeW}px, calc(88vh * ${aspect.toFixed(4)}))`;
            const sizes = `(min-width: 768px) min(58vw, ${halfNativeW}px), calc(100vw - 48px)`;

            return (
              <article
                key={photo.id || photo.src}
                className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-start md:items-center"
              >
                {/* Photo column */}
                <div
                  className={`md:col-span-7 flex ${
                    photoOnRight
                      ? 'md:order-2 md:justify-end'
                      : 'md:order-1 md:justify-start'
                  }`}
                >
                  <div className="w-full" style={{ maxWidth: portraitMaxW }}>
                    {reducedMotion ? (
                      <FieldPhoto
                        photo={photo}
                        priority={priority}
                        showCaption={false}
                        sizes={sizes}
                        onClick={() => setLightboxIndex(index)}
                      />
                    ) : (
                      <CoverRevealCard
                        photo={photo}
                        index={index}
                        priority={priority}
                        showCaption={false}
                        sizes={sizes}
                        onSelect={setLightboxIndex}
                      />
                    )}
                  </div>
                </div>

                {/* Field Record column */}
                <div
                  className={`md:col-span-5 ${
                    photoOnRight ? 'md:order-1' : 'md:order-2'
                  }`}
                >
                  <FieldRecord photo={photo} layout="side" />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Lightbox Modal */}
      <Lightbox
        photos={photos}
        currentIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
      />
    </main>
  );
}
