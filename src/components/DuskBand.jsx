import React, { useId } from 'react';

export default function DuskBand({ direction = 'dark-to-paper' }) {
  const noiseId = `dusk-grain-${useId().replace(/:/g, '')}`;
  const isReverse = direction === 'paper-to-dark';

  return (
    <div
      aria-hidden="true"
      data-dusk={direction}
      className={`relative z-[2] w-full h-[50vh] min-h-[260px] max-h-[560px] -my-px pointer-events-none select-none overflow-hidden ${
        isReverse ? 'dusk-band-reverse' : 'dusk-band'
      }`}
    >
      {/* Ultra-subtle anti-banding grain faded to 0% at both edges so RGB ends stay exact */}
      <svg
        className="dusk-grain absolute inset-0 w-full h-full opacity-[0.035] mix-blend-soft-light"
        preserveAspectRatio="none"
      >
        <filter id={noiseId}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.72"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${noiseId})`} />
      </svg>
    </div>
  );
}
