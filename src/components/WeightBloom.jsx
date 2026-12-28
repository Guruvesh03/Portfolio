import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';

const EASE = [0.2, 0.7, 0.2, 1];
const WORD_STAGGER = 0.08;
const START_WEIGHT = 300;
const END_WEIGHT = 600;

function ScrollWord({ word, wordIndex, totalWords, progress }) {
  const spanRef = useRef(null);

  const spread = Math.min(0.4, totalWords > 1 ? (totalWords - 1) * 0.18 : 0);
  const start = totalWords > 1 ? (wordIndex / (totalWords - 1)) * spread : 0;
  const end = Math.min(1, start + (1 - spread));

  const y = useTransform(progress, [start, end], ['105%', '0%']);

  const applyWeight = useCallback(
    (p) => {
      const el = spanRef.current;
      if (!el) return;
      const denom = Math.max(0.001, end - start);
      const localP = Math.min(1, Math.max(0, (p - start) / denom));
      const w = Math.round(START_WEIGHT + (END_WEIGHT - START_WEIGHT) * localP);
      el.style.fontVariationSettings = `'wght' ${w}`;
    },
    [start, end]
  );

  useLayoutEffect(() => {
    applyWeight(progress.get());
  }, [applyWeight, progress]);

  useMotionValueEvent(progress, 'change', applyWeight);

  return (
    <span className="relative inline-block overflow-hidden whitespace-nowrap align-bottom py-[0.04em]">
      {/* Invisible final-weight ghost reserves exact width so nothing shifts or rewraps */}
      <span
        aria-hidden="true"
        className="invisible select-none block"
        style={{ fontWeight: END_WEIGHT, fontVariationSettings: `'wght' ${END_WEIGHT}` }}
      >
        {word}
      </span>
      <motion.span
        ref={spanRef}
        className="absolute inset-0 block"
        style={{
          y,
          fontVariationSettings: `'wght' ${START_WEIGHT}`,
          willChange: 'transform',
        }}
      >
        {word}
      </motion.span>
    </span>
  );
}

function LoadWord({ word, wordIndex, totalWords }) {
  const spanRef = useRef(null);
  const delay = wordIndex * WORD_STAGGER;
  const duration = Math.max(0.45, 0.8 - Math.max(0, totalWords - 1) * WORD_STAGGER);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    const ctrl = animate(START_WEIGHT, END_WEIGHT, {
      duration,
      delay,
      ease: EASE,
      onUpdate: (latest) => {
        el.style.fontVariationSettings = `'wght' ${Math.round(latest)}`;
      },
    });

    return () => ctrl.stop();
  }, [delay, duration]);

  return (
    <span className="relative inline-block overflow-hidden whitespace-nowrap align-bottom py-[0.04em]">
      <span
        aria-hidden="true"
        className="invisible select-none block"
        style={{ fontWeight: END_WEIGHT, fontVariationSettings: `'wght' ${END_WEIGHT}` }}
      >
        {word}
      </span>
      <motion.span
        ref={spanRef}
        className="absolute inset-0 block"
        initial={{ y: '105%' }}
        animate={{ y: '0%' }}
        transition={{ duration, delay, ease: EASE }}
        style={{
          fontVariationSettings: `'wght' ${START_WEIGHT}`,
          willChange: 'transform',
        }}
      >
        {word}
      </motion.span>
    </span>
  );
}

function WeightBloomScroll({ as: Tag, text, className, style, fontsTick }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 88%', 'start 60%'],
  });
  const words = text.split(' ');

  return (
    <Tag ref={ref} className={className} style={{ ...style, fontWeight: END_WEIGHT }}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" data-fonts-tick={fontsTick}>
        {words.map((word, wi) => (
          <React.Fragment key={`${word}-${wi}`}>
            <ScrollWord
              word={word}
              wordIndex={wi}
              totalWords={words.length}
              progress={scrollYProgress}
            />
            {wi < words.length - 1 ? ' ' : null}
          </React.Fragment>
        ))}
      </span>
    </Tag>
  );
}

function WeightBloomLoad({ as: Tag, text, className, style, fontsTick }) {
  const words = text.split(' ');

  return (
    <Tag className={className} style={{ ...style, fontWeight: END_WEIGHT }}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" data-fonts-tick={fontsTick}>
        {words.map((word, wi) => (
          <React.Fragment key={`${word}-${wi}`}>
            <LoadWord word={word} wordIndex={wi} totalWords={words.length} />
            {wi < words.length - 1 ? ' ' : null}
          </React.Fragment>
        ))}
      </span>
    </Tag>
  );
}

export default function WeightBloom({
  as: Tag = 'h2',
  text,
  mode = 'scroll', // 'load' | 'scroll'
  className = '',
  style = undefined,
}) {
  const reducedMotion = useReducedMotion();
  const [fontsTick, setFontsTick] = useState(0);

  // Recalculate reserved measurements after fonts load and on debounced resize
  useEffect(() => {
    let active = true;
    let resizeTimer = null;

    const bump = () => {
      if (active) setFontsTick((n) => n + 1);
    };
    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(bump, 120);
    };

    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(bump);
    }
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      active = false;
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  if (reducedMotion) {
    return (
      <Tag
        className={className}
        style={{
          ...style,
          fontWeight: END_WEIGHT,
          fontVariationSettings: `'wght' ${END_WEIGHT}`,
        }}
      >
        {text}
      </Tag>
    );
  }

  if (mode === 'load') {
    return (
      <WeightBloomLoad
        as={Tag}
        text={text}
        className={className}
        style={style}
        fontsTick={fontsTick}
      />
    );
  }

  return (
    <WeightBloomScroll
      as={Tag}
      text={text}
      className={className}
      style={style}
      fontsTick={fontsTick}
    />
  );
}
