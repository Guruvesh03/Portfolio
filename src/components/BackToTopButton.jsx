import React, { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

export default function BackToTopButton({
  scopeSelector,
  hideNearSelector = null,
  lightboxOpen = false,
}) {
  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (lightboxOpen) {
      setVisible(false);
      return;
    }

    let rafId = null;

    const evaluate = () => {
      rafId = null;
      const scope = document.querySelector(scopeSelector);
      if (!scope) {
        setVisible(false);
        return;
      }

      const firstPhoto = scope.querySelector('article');
      if (!firstPhoto) {
        setVisible(false);
        return;
      }

      const vh = window.innerHeight;
      const passedFirst = firstPhoto.getBoundingClientRect().top <= vh * 0.25;
      const stillInScope = scope.getBoundingClientRect().bottom > vh * 0.35;

      let nearCta = false;
      if (hideNearSelector) {
        const ctas = document.querySelectorAll(hideNearSelector);
        for (let i = 0; i < ctas.length; i++) {
          const r = ctas[i].getBoundingClientRect();
          if (r.top < vh && r.bottom > 0) {
            nearCta = true;
            break;
          }
        }
      }

      const next = Boolean(passedFirst && stillInScope && !nearCta);
      setVisible((prev) => (prev === next ? prev : next));
    };

    const schedule = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(evaluate);
      }
    };

    evaluate();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [scopeSelector, hideNearSelector, lightboxOpen]);

  const handleClick = () => {
    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Back to the top"
      title="Back to the top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      data-back-to-top
      className={`fixed z-40 w-12 h-12 rounded-full inline-flex items-center justify-center bg-surface/90 border border-line text-text hover:border-accent hover:text-accent backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg transition-opacity duration-[250ms] motion-reduce:transition-none ${
        visible ? 'opacity-100 pointer-events-auto cursor-pointer' : 'opacity-0 pointer-events-none'
      }`}
      style={{
        right: 'max(16px, env(safe-area-inset-right))',
        bottom: 'max(16px, env(safe-area-inset-bottom))',
      }}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 19V5" />
        <path d="m5 12 7-7 7 7" />
      </svg>
    </button>
  );
}
