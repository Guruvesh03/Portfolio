import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { photos } from '../data/photos';
import BackToTopButton from '../components/BackToTopButton';
import Lightbox from '../components/Lightbox';
import MarkerHighlight from '../components/MarkerHighlight';
import ScrollRevealGalleryItem from '../components/ScrollRevealGalleryItem';
import WeightBloom from '../components/WeightBloom';

export default function Photography() {
  const [lightboxIndex, setLightboxIndex] = useState(null);

  return (
    <main id="main-content" data-theme="dark" className="w-full min-h-screen bg-bg text-text pb-32 md:pb-[24vh]">
      <section
        id="field-notes-archive"
        aria-label="Field notes archive"
        className="relative z-10 max-w-[1140px] mx-auto px-4 md:px-6 pt-20 md:pt-24 overflow-x-clip"
      >
        {/* Navigation Breadcrumb (min 44px tap target) */}
        <div className="mb-6">
          <Link
            to="/"
            className="min-h-[44px] inline-flex items-center font-mono text-xs text-muted hover:text-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            &larr; Back to overview
          </Link>
        </div>

        {/* Header Block (ambient starfield scoped gently around heading only) */}
        <header data-ambient-zone="field-heading" className="mb-20 md:mb-[18vh] pb-7 border-b border-line">
          <span className="font-mono text-[11px] text-muted uppercase tracking-widest block mb-2.5">
            archive // field notes
          </span>
          <WeightBloom
            as="h1"
            text="Field notes"
            mode="load"
            className="font-serif font-normal text-text tracking-tight mb-3"
            style={{ fontSize: 'clamp(2.2rem, 5.2vw, 3.6rem)', lineHeight: 1.02 }}
          />
          <MarkerHighlight
            as="p"
            text="Field notes on light, urban wildlife, and overlooked structures in Nashik."
            phrase="light, urban wildlife, and overlooked structures"
            mode="scroll"
            className="font-sans text-sm md:text-[15px] text-muted max-w-xl font-light leading-relaxed"
          />
        </header>

        {/* Two-scroll gallery with alternating portraits, centred landscapes, and corner glows */}
        <div className="flex flex-col gap-0">
          {(() => {
            let portraitCount = 0;
            return photos.map((photo, index) => {
              const isLandscape = (photo.width || 0) > (photo.height || 0);
              const portraitSide = isLandscape
                ? undefined
                : portraitCount++ % 2 === 0
                ? 'left'
                : 'right';
              const sizes = isLandscape
                ? '(min-width: 768px) 70vw, 92vw'
                : '(min-width: 768px) 440px, 92vw';

              return (
                <ScrollRevealGalleryItem
                  key={photo.id || photo.src}
                  photo={photo}
                  index={index}
                  portraitSide={portraitSide}
                  priority={index === 0}
                  sizes={sizes}
                  onSelect={setLightboxIndex}
                />
              );
            });
          })()}
        </div>
      </section>

      {/* Floating Back to Top control (visible after first photo, hidden while lightbox is open) */}
      <BackToTopButton
        scopeSelector="#field-notes-archive"
        lightboxOpen={lightboxIndex !== null}
      />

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
