import React, { useEffect, useId, useRef, useState } from 'react';
import { motion, useAnimation, useReducedMotion } from 'framer-motion';

const PRESS_EASE = [0.2, 0.7, 0.2, 1];
const PRESS_DURATION = 0.25;
const HOLD_MS = 2000;
const FADE_OUT_DURATION = 0.4;

function formatStampDate() {
  return new Date()
    .toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
    .toUpperCase();
}

export default function CopyEmailControl({ email }) {
  const reducedMotion = useReducedMotion();
  const filterId = useId().replace(/:/g, '');
  const stampControls = useAnimation();
  const hideTimerRef = useRef(null);
  const clearAnnounceRef = useRef(null);
  const cycleRef = useRef(0);

  const [stampDate, setStampDate] = useState(null);
  const [copyError, setCopyError] = useState(false);
  const [liveMessage, setLiveMessage] = useState('');

  const clearTimers = () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (clearAnnounceRef.current) clearTimeout(clearAnnounceRef.current);
    hideTimerRef.current = null;
    clearAnnounceRef.current = null;
  };

  useEffect(() => clearTimers, []);

  const announce = (msg) => {
    if (clearAnnounceRef.current) clearTimeout(clearAnnounceRef.current);
    setLiveMessage('');
    clearAnnounceRef.current = setTimeout(() => {
      setLiveMessage(msg);
    }, 30);
  };

  const triggerStamp = () => {
    clearTimers();
    const myCycle = ++cycleRef.current;
    setCopyError(false);
    const today = formatStampDate();
    setStampDate(today);
    announce(`Copied ${email} to clipboard.`);

    // Wait a frame so stamp element is guaranteed mounted before restarting controls
    requestAnimationFrame(() => {
      if (cycleRef.current !== myCycle) return;
      stampControls.stop();
      stampControls.set(
        reducedMotion
          ? { opacity: 0, scale: 1, rotate: 0 }
          : { opacity: 0, scale: 1.12, rotate: -4 }
      );
      stampControls.start({
        opacity: 1,
        scale: 1,
        rotate: reducedMotion ? 0 : -4,
        transition: {
          duration: PRESS_DURATION,
          ease: PRESS_EASE,
        },
      });

      // Hold 2s after pressing in, then fade out over 0.4s
      hideTimerRef.current = setTimeout(() => {
        stampControls
          .start({
            opacity: 0,
            transition: {
              duration: FADE_OUT_DURATION,
              ease: PRESS_EASE,
            },
          })
          .then(() => {
            if (cycleRef.current === myCycle) {
              setStampDate(null);
            }
          });
      }, PRESS_DURATION * 1000 + HOLD_MS);
    });
  };

  const handleCopy = async () => {
    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
      clearTimers();
      cycleRef.current += 1;
      setStampDate(null);
      setCopyError(true);
      announce("Couldn't copy, select the address.");
      return;
    }

    try {
      await navigator.clipboard.writeText(email);
      triggerStamp();
    } catch {
      clearTimers();
      cycleRef.current += 1;
      setStampDate(null);
      setCopyError(true);
      announce("Couldn't copy, select the address.");
    }
  };

  return (
    <div className="relative flex flex-col items-start gap-1.5 w-full sm:w-auto">
      <div className="relative inline-flex flex-wrap items-center gap-x-4 gap-y-2 max-w-full">
        <a
          href={`mailto:${email}`}
          className="min-h-[44px] inline-flex items-center text-text hover:text-accent border-b border-line hover:border-accent pb-0.5 transition-colors focus-visible:outline-none select-text break-all sm:break-normal"
        >
          {email}
        </a>

        <button
          type="button"
          onClick={handleCopy}
          className="min-h-[36px] px-3 py-1.5 rounded-[2px] border border-line text-muted hover:text-accent hover:border-accent bg-transparent font-mono text-[11px] uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg cursor-pointer shrink-0"
        >
          Copy email
        </button>

        {/* Absolutely positioned rubber ink stamp (no layout shift, never covers email/button) */}
        {stampDate && (
          <motion.div
            aria-hidden="true"
            initial={
              reducedMotion
                ? { opacity: 0, scale: 1, rotate: 0 }
                : { opacity: 0, scale: 1.12, rotate: -4 }
            }
            animate={stampControls}
            className="pointer-events-none select-none absolute bottom-[calc(100%+6px)] right-0 sm:bottom-auto sm:top-0 sm:bottom-0 sm:my-auto sm:right-auto sm:left-[calc(100%+18px)] h-fit w-max z-20"
            style={{ transformOrigin: 'center center' }}
          >
            <div className="relative px-2.5 py-1 flex flex-col items-center justify-center font-mono uppercase leading-none text-[#5dbb63]/80">
              {/* Slightly uneven ink border drawn with SVG turbulence filter (text stays sharp) */}
              <svg
                aria-hidden="true"
                className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
                viewBox="0 0 112 40"
                preserveAspectRatio="none"
              >
                <defs>
                  <filter id={`ink-edge-${filterId}`} x="-10%" y="-10%" width="120%" height="120%">
                    <feTurbulence
                      type="fractalNoise"
                      baseFrequency="0.09"
                      numOctaves="2"
                      seed="7"
                      result="noise"
                    />
                    <feDisplacementMap
                      in="SourceGraphic"
                      in2="noise"
                      scale="1.8"
                      xChannelSelector="R"
                      yChannelSelector="G"
                    />
                  </filter>
                </defs>
                <rect
                  x="1.5"
                  y="1.5"
                  width="109"
                  height="37"
                  rx="2"
                  fill="rgba(93, 187, 99, 0.05)"
                  stroke="rgba(93, 187, 99, 0.58)"
                  strokeWidth="1.5"
                  filter={`url(#ink-edge-${filterId})`}
                />
                <rect
                  x="4"
                  y="4"
                  width="104"
                  height="32"
                  rx="1"
                  fill="none"
                  stroke="rgba(93, 187, 99, 0.28)"
                  strokeWidth="0.75"
                  filter={`url(#ink-edge-${filterId})`}
                />
              </svg>

              <span className="relative z-10 text-[10px] font-semibold tracking-[0.2em]">
                COPIED
              </span>
              <span className="relative z-10 text-[8px] tracking-[0.12em] text-[#5dbb63]/65 mt-0.5 tabular-nums">
                {stampDate}
              </span>
            </div>
          </motion.div>
        )}
      </div>

      {/* Inline failure fallback */}
      {copyError && (
        <p className="font-mono text-xs text-muted select-text">
          Couldn&apos;t copy, select the address
        </p>
      )}

      {/* Polite screen-reader status announcement */}
      <span role="status" aria-live="polite" className="sr-only">
        {liveMessage}
      </span>
    </div>
  );
}
