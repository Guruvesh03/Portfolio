import React, { useEffect, useRef, useState } from 'react';
import { useMotionValue, useTransform } from 'framer-motion';
import FieldPhoto from './FieldPhoto';

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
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
