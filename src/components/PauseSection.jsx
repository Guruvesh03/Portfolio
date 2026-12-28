import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';

const PAUSE_LINE = 'Some things I build. Others I simply stop to notice.';

function PauseWord({ word, index, total, progress }) {
  // Stagger words smoothly across the scroll range so the line reads in order
  const spread = 0.5;
  const start = total > 1 ? (index / (total - 1)) * spread : 0;
  const end = Math.min(1, start + (1 - spread));

  const y = useTransform(progress, [start, end], [16, 0]);
  const opacity = useTransform(progress, [start, end], [0, 1]);

  return (
    <motion.span
      style={{ y, opacity, willChange: 'transform, opacity' }}
      className="inline-block"
    >
      {word}
    </motion.span>
  );
}

export default function PauseSection() {
  const sectionRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const words = PAUSE_LINE.split(' ');

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 85%', 'center 48%'],
  });

  return (
    <section
      ref={sectionRef}
      id="pause"
      aria-label="Pause"
      className="w-full min-h-[70vh] bg-bg text-text flex items-center justify-center px-6 py-24 border-b border-line"
    >
      <p
        className="font-serif font-normal text-text text-center leading-[1.18] tracking-[-0.02em] max-w-[26ch]"
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: 'clamp(32px, 5vw, 64px)',
        }}
      >
        <span className="sr-only">{PAUSE_LINE}</span>
        <span aria-hidden="true">
          {words.map((word, index) => (
            <React.Fragment key={`${word}-${index}`}>
              {reducedMotion ? (
                <span className="inline-block">{word}</span>
              ) : (
                <PauseWord
                  word={word}
                  index={index}
                  total={words.length}
                  progress={scrollYProgress}
                />
              )}
              {index < words.length - 1 ? ' ' : null}
            </React.Fragment>
          ))}
        </span>
      </p>
    </section>
  );
}
