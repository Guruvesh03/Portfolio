import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';

function ScrollWord({ word, index, total, progress, yFrom = 18 }) {
  const spread = 0.45;
  const start = total > 1 ? (index / (total - 1)) * spread : 0;
  const end = Math.min(1, start + (1 - spread));

  const y = useTransform(progress, [start, end], [yFrom, 0]);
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

function AnimatedWords({ text, progress, reducedMotion, yFrom = 18 }) {
  const words = text.split(' ');
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, index) => (
          <React.Fragment key={`${word}-${index}`}>
            {reducedMotion ? (
              <span className="inline-block">{word}</span>
            ) : (
              <ScrollWord
                word={word}
                index={index}
                total={words.length}
                progress={progress}
                yFrom={yFrom}
              />
            )}
            {index < words.length - 1 ? ' ' : null}
          </React.Fragment>
        ))}
      </span>
    </>
  );
}

// Original hand-painted Sahyadri / Western Ghats watercolor horizon with gentle scroll parallax
function MountainHorizon({ progress, reducedMotion, isPhone }) {
  const imgY = useTransform(progress, [0, 1], isPhone ? [8, -4] : [28, -10]);
  const imgScale = useTransform(progress, [0, 1], isPhone ? [1.02, 1] : [1.04, 1]);
  const fadeIn = useTransform(progress, [0, 0.35, 1], [0.65, 1, 1]);

  return (
    <motion.div
      aria-hidden="true"
      style={reducedMotion ? undefined : { opacity: fadeIn }}
      className="pointer-events-none select-none relative w-full h-[280px] sm:h-[360px] md:h-[430px] lg:h-[480px] -mt-7 sm:mt-auto overflow-hidden"
    >
      <motion.img
        src="/images/pause-mountains.webp"
        alt=""
        width={1344}
        height={544}
        loading="lazy"
        decoding="async"
        style={
          reducedMotion
            ? undefined
            : { y: imgY, scale: imgScale, willChange: 'transform' }
        }
        className="block w-full h-full object-cover object-bottom mix-blend-multiply"
      />

      {/* Seamless warm-paper top fade melting straight into #pause-light */}
      <div
        className="absolute inset-x-0 top-0 h-[20%] sm:h-[30%]"
        style={{
          background:
            'linear-gradient(to bottom, #F3EEE3 0%, rgba(243, 238, 227, 0.72) 38%, transparent 100%)',
        }}
      />

      {/* Eased deep-green bottom fade melting seamlessly into #field-notes */}
      <div
        data-theme="dark"
        className="absolute inset-x-0 bottom-0 h-[38%] sm:h-[45%]"
        style={{
          background:
            'linear-gradient(to bottom, rgba(15, 29, 21, 0) 0%, rgba(15, 29, 21, 0.08) 20%, rgba(14, 25, 19, 0.25) 40%, rgba(12, 20, 16, 0.55) 62%, rgba(11, 16, 13, 0.85) 82%, var(--bg) 100%)',
        }}
      />
    </motion.div>
  );
}

export default function PauseSection() {
  const darkRef = useRef(null);
  const lightRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const [isPhone, setIsPhone] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsPhone(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const { scrollYProgress: darkProgress } = useScroll({
    target: darkRef,
    offset: ['start 82%', 'center 46%'],
  });
  const darkSubOpacity = useTransform(darkProgress, [0.45, 0.95], [0, 1]);
  const darkSubY = useTransform(darkProgress, [0.45, 0.95], [14, 0]);

  const { scrollYProgress: lightProgress } = useScroll({
    target: lightRef,
    offset: ['start 82%', 'center 42%'],
  });
  const lightSubOpacity = useTransform(lightProgress, [0.5, 0.98], [0, 1]);
  const lightSubY = useTransform(lightProgress, [0.5, 0.98], [14, 0]);

  const { scrollYProgress: horizonProgress } = useScroll({
    target: lightRef,
    offset: ['start end', 'end start'],
  });

  return (
    <div id="pause-wrapper" className="w-full">
      {/* Beat A — Dark starry pause (always dark in both Light and Dark mode) */}
      <section
        ref={darkRef}
        id="pause"
        data-theme="dark"
        data-bg-zone="dark"
        data-ambient-zone="pause"
        aria-label="Quote part one"
        className="relative w-full min-h-[84svh] bg-transparent text-text flex flex-col items-center justify-center px-6 py-24 md:py-32"
      >
        <div className="relative z-10 flex flex-col items-center text-center max-w-[920px] mx-auto">
          <h2
            className="font-serif italic font-semibold text-[#FFFFFF] leading-[1.08] tracking-[-0.025em]"
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: 'clamp(2.35rem, 6vw, 4.75rem)',
              textShadow: '0 0 32px rgba(233, 236, 232, 0.22)',
            }}
          >
            <AnimatedWords
              text="Some things I build."
              progress={darkProgress}
              reducedMotion={reducedMotion}
              yFrom={20}
            />
          </h2>

          <motion.p
            style={
              reducedMotion
                ? undefined
                : { opacity: darkSubOpacity, y: darkSubY, willChange: 'transform, opacity' }
            }
            className="mt-6 max-w-[52ch] font-sans text-sm sm:text-base md:text-[1.05rem] text-muted leading-relaxed font-light"
          >
            APIs, data flows, and systems shaped to stay quiet and clear once they ship.
          </motion.p>
        </div>
      </section>

      {/* Beat B — Pure bright white quote moment with misty mountain horizon (ALWAYS light theme) */}
      <section
        ref={lightRef}
        id="pause-light"
        data-theme="paper"
        data-bg-zone="paper"
        aria-label="Quote part two"
        className="relative w-full sm:min-h-[92svh] bg-transparent text-text flex flex-col justify-start sm:justify-between pt-20 sm:pt-28 md:pt-36 overflow-x-clip"
      >
        <div className="relative z-10 flex flex-col items-center text-center max-w-[920px] mx-auto px-6 pb-0 sm:pb-8 md:pb-12">
          <h2
            className="flex flex-col items-center font-serif italic font-semibold text-[#17201C] leading-[1.06] tracking-[-0.025em]"
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: 'clamp(2.25rem, 5.6vw, 4.6rem)',
            }}
          >
            <span>
              <AnimatedWords
                text="Others I simply"
                progress={lightProgress}
                reducedMotion={reducedMotion}
                yFrom={18}
              />
            </span>
            <span className="mt-1">
              <AnimatedWords
                text="stop to notice."
                progress={lightProgress}
                reducedMotion={reducedMotion}
                yFrom={22}
              />
            </span>
          </h2>

          <motion.p
            style={
              reducedMotion
                ? undefined
                : { opacity: lightSubOpacity, y: lightSubY, willChange: 'transform, opacity' }
            }
            className="mt-6 max-w-[52ch] font-sans text-sm sm:text-base md:text-[1.05rem] text-muted leading-relaxed font-light"
          >
            Light on old stone, a quiet street before morning, and animals that hold still long enough to be seen.
          </motion.p>
        </div>

        {/* Full-bleed layered misty green mountain horizon with subtle scroll parallax */}
        <MountainHorizon progress={horizonProgress} reducedMotion={reducedMotion} isPhone={isPhone} />
      </section>
    </div>
  );
}
