import React, { useEffect, useRef, useState } from 'react';
import { useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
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
  const reducedMotion = useReducedMotion();
  const progress = useMotionValue(reducedMotion ? 1 : 0);
  const [revealed, setRevealed] = useState(Boolean(reducedMotion));
  const [focused, setFocused] = useState(false);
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

  const coverY = useTransform(progress, [0, 1], ['0%', '-100%']);
  const imageScale = useTransform(progress, [0, 1], [isMobile ? 1.02 : 1.035, 1]);
  const captionOpacity = useTransform(progress, [0.55, 1], [0, 1]);

  useEffect(() => {
    if (reducedMotion) {
      progress.set(1);
      setRevealed(true);
      return;
    }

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
  }, [progress, reducedMotion]);

  if (reducedMotion) {
    return (
      <div ref={cardRef} className={className}>
        <FieldPhoto
          photo={photo}
          priority={priority}
          showCaption={showCaption}
          sizes={sizes}
          onClick={() => onSelect(index)}
        />
      </div>
    );
  }

  return (
    <div ref={cardRef} className={className}>
      <FieldPhoto
        photo={photo}
        priority={priority}
        showCaption={showCaption}
        sizes={sizes}
        onClick={() => onSelect(index)}
        coverY={coverY}
        imageScale={imageScale}
        captionOpacity={showCaption ? captionOpacity : undefined}
        interactive={revealed || focused}
        forceVisible={focused}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
    </div>
  );
}
