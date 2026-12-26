import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const GREETINGS = [
  { text: 'Hello,', lang: 'en', fontFamily: 'var(--font-display-italic)', italic: true },
  { text: 'नमस्ते,', lang: 'hi', fontFamily: 'var(--font-devanagari)', italic: false },
  { text: 'नमस्कार,', lang: 'mr', fontFamily: 'var(--font-devanagari)', italic: false },
  { text: 'Hola,', lang: 'es', fontFamily: 'var(--font-display-italic)', italic: true },
  { text: 'Bonjour,', lang: 'fr', fontFamily: 'var(--font-display-italic)', italic: true },
  { text: 'Ciao,', lang: 'it', fontFamily: 'var(--font-display-italic)', italic: true },
  { text: 'Hallo,', lang: 'de', fontFamily: 'var(--font-display-italic)', italic: true },
  { text: 'Olá,', lang: 'pt', fontFamily: 'var(--font-display-italic)', italic: true },
  { text: 'Hej,', lang: 'sv', fontFamily: 'var(--font-display-italic)', italic: true },
  { text: 'Aloha,', lang: 'haw', fontFamily: 'var(--font-display-italic)', italic: true },
  { text: 'Konnichiwa,', lang: 'ja', fontFamily: 'var(--font-display-italic)', italic: true },
  { text: 'Annyeong,', lang: 'ko', fontFamily: 'var(--font-display-italic)', italic: true },
  { text: 'Sawubona,', lang: 'zu', fontFamily: 'var(--font-display-italic)', italic: true },
  { text: 'Namaskaram,', lang: 'te', fontFamily: 'var(--font-display-italic)', italic: true },
];

const INTERVAL_MS = 2500;
const TRANSITION_EASE = [0.2, 0.7, 0.2, 1];
const TRANSITION_DURATION = 0.5;

export default function Greeting({ active = true, className = '' }) {
  const reducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reducedMotion || !active) return;

    let timerId = null;

    const clearTimer = () => {
      if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
      }
    };

    const startTimer = () => {
      clearTimer();
      if (document.hidden) return;
      timerId = setInterval(() => {
        setIndex((prev) => (prev + 1) % GREETINGS.length);
      }, INTERVAL_MS);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearTimer();
      } else {
        startTimer();
      }
    };

    startTimer();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [active, reducedMotion]);

  if (reducedMotion) {
    return (
      <div className={`w-[14rem] max-w-full h-[2.1rem] md:h-[2.4rem] flex items-center ${className}`}>
        <span
          lang="en"
          className="text-[1.45rem] md:text-[1.75rem] leading-none text-muted italic select-none"
          style={{ fontFamily: 'var(--font-display-italic)' }}
        >
          Hello,
        </span>
      </div>
    );
  }

  const current = GREETINGS[index];

  return (
    <div
      className={`relative w-[14rem] max-w-full h-[2.1rem] md:h-[2.4rem] overflow-hidden select-none ${className}`}
    >
      {/* Screen readers hear only "Hello," */}
      <span className="sr-only">Hello,</span>

      <span aria-hidden="true" className="relative block w-full h-full">
        <AnimatePresence mode="sync" initial={false}>
          <motion.span
            key={current.text}
            lang={current.lang}
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            transition={{ duration: TRANSITION_DURATION, ease: TRANSITION_EASE }}
            className={`absolute left-0 inset-y-0 flex items-center whitespace-nowrap text-muted ${
              current.italic
                ? 'italic text-[1.45rem] md:text-[1.75rem] leading-none'
                : 'not-italic text-[1.2rem] md:text-[1.45rem] leading-[1.35]'
            }`}
            style={{ fontFamily: current.fontFamily, fontWeight: 400 }}
          >
            {current.text}
          </motion.span>
        </AnimatePresence>
      </span>
    </div>
  );
}
