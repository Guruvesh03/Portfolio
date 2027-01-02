import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { projects } from '../data/projects';
import { heroImage, portraitPrintImage, portraitCutoutImage, photos } from '../data/photos';
import { useTheme } from '../context/ThemeContext';
import AboutInkParagraph from '../components/AboutInkParagraph';
import AboutPortraitFrame from '../components/AboutPortraitFrame';
import BackToTopButton from '../components/BackToTopButton';
import ChapterHeading from '../components/ChapterHeading';
import CopyEmailControl from '../components/CopyEmailControl';
import Greeting from '../components/Greeting';
import LedgerDraw from '../components/LedgerDraw';
import Lightbox from '../components/Lightbox';
import MarkerHighlight from '../components/MarkerHighlight';
import PauseSection from '../components/PauseSection';
import ScrollRevealGalleryItem from '../components/ScrollRevealGalleryItem';
import WeightBloom from '../components/WeightBloom';
import WorkShowcase from '../components/WorkShowcase';

// Curated mixed-orientation home teaser indices (01 portrait, 06 landscape, 02 portrait)
const HOME_PHOTO_INDICES = [0, 5, 1];

const NOW_ROWS = [
  { key: 'building', label: 'Building:', content: <span className="text-text">Sentimate, my final-year project (explainable ML, React)</span> },
  { key: 'learning', label: 'Learning:', content: <span className="text-text">Backend development, PostgreSQL, system design basics</span> },
  { key: 'practicing', label: 'Practicing:', content: <span className="text-text">Data structures and algorithms</span> },
];

const STACK_ROWS = [
  { key: 'languages', label: 'Languages:', content: <span className="text-text">Python, Java, JavaScript, C++</span> },
  { key: 'backend', label: 'Backend and data:', content: <span className="text-text">PostgreSQL, Supabase, MongoDB, SQL</span> },
  { key: 'frontend', label: 'Frontend:', content: <span className="text-text">React, HTML, CSS</span> },
  { key: 'ml', label: 'ML:', content: <span className="text-text">Scikit-learn, XGBoost, SHAP, NLP</span> },
  { key: 'cloud', label: 'Cloud:', content: <span className="text-text">AWS (Academy coursework)</span> },
  { key: 'tools', label: 'Tools:', content: <span className="text-text">Git, GitHub, Postman</span> },
];

function FieldNotesCta({ className = '' }) {
  return (
    <Link
      to="/photography"
      className={`min-h-[48px] px-5 sm:px-6 py-3 rounded-full border-[1.5px] border-accent bg-accent/10 text-text hover:bg-accent hover:text-bg active:scale-[0.99] transition-[color,background-color,border-color,transform] duration-200 font-sans text-[14.5px] sm:text-[15px] font-medium leading-none inline-flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg ${className}`}
    >
      <span>Care to see what I saw?</span>
      <span aria-hidden="true" className="inline-block">
        &rarr;
      </span>
    </Link>
  );
}

function AboutHeadingRule() {
  const ref = useRef(null);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 88%', 'start 78%'],
  });
  const scaleX = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <div ref={ref} aria-hidden="true" className="h-[1px] w-14 mt-2 overflow-hidden">
      {reducedMotion ? (
        <span className="block w-full h-full bg-accent" />
      ) : (
        <motion.span
          className="block w-full h-full bg-accent origin-left"
          style={{ scaleX, willChange: 'transform' }}
        />
      )}
    </div>
  );
}

export default function Home({
  heroHeadingRef,
  heroWord1Ref,
  heroWord2Ref,
  heroBandRef,
  heroImgRef,
  introActive = false,
  revealContent = true,
  introSkipped = false,
  heroHiddenByMark = false,
}) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [portraitImgFailed, setPortraitImgFailed] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [activeCanvasTheme, setActiveCanvasTheme] = useState('dark');
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const heroSectionRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const { mode, supportsVT } = useTheme();
  const isDarkMode = mode === 'dark';
  const activePortrait = isDarkMode ? portraitCutoutImage : portraitPrintImage;

  // Preload both portraits so View Transitions capture the new portrait immediately with zero blank frame
  React.useEffect(() => {
    [portraitPrintImage.src, portraitCutoutImage.src].forEach((src) => {
      if (!src) return;
      const img = new Image();
      img.src = src;
      if (typeof img.decode === 'function') img.decode().catch(() => {});
    });
  }, []);

  // Scroll-driven full-viewport canvas theme melt (#0A0D0C <-> #F3EEE3)
  React.useEffect(() => {
    const detect = () => {
      const probeY = window.innerHeight * 0.45;
      const zones = document.querySelectorAll('main [data-bg-zone]');
      let found = 'dark';
      for (let i = 0; i < zones.length; i++) {
        const rect = zones[i].getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom > probeY) {
          found = zones[i].getAttribute('data-bg-zone') === 'paper' ? 'paper' : 'dark';
          break;
        }
      }
      setActiveCanvasTheme((prev) => (prev === found ? prev : found));
    };

    let rafId = null;
    const schedule = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(() => {
          rafId = null;
          detect();
        });
      }
    };

    detect();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [mode]);

  React.useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const heroParallaxY = useTransform(heroScrollProgress, [0, 1], [0, 36]);
  const heroParallaxOpacity = useTransform(heroScrollProgress, [0, 1], [1, 0.85]);
  const useHeroParallax = isDesktop && !reducedMotion && !introActive;

  React.useEffect(() => {
    setPortraitImgFailed(false);
  }, [mode]);

  return (
    <main id="main-content" className="w-full">
      {/* Single full-viewport backdrop that smoothly melts between #0A0D0C and #F3EEE3 on scroll */}
      <div
        aria-hidden="true"
        data-theme={activeCanvasTheme}
        className="theme-canvas-backdrop fixed inset-0 z-0 pointer-events-none bg-bg"
      />

      {/* 1. HERO (dark theme) */}
      <section
        ref={heroSectionRef}
        id="hero"
        data-theme="dark"
        data-bg-zone="dark"
        data-ambient-zone="hero"
        aria-label="Hero"
        className="relative w-full bg-transparent text-text"
      >
        {/* Photo band: balanced across laptop (1366x768), mobile, and widescreen (1920px) */}
        <div
          ref={heroBandRef}
          className={`relative z-10 w-full h-[44svh] sm:h-[46svh] min-h-[260px] max-h-[460px] 2xl:max-h-[540px] overflow-hidden ${
            introActive ? 'bg-bg' : 'bg-surface'
          }`}
        >
          {!heroImgFailed ? (
            <motion.div
              className="w-full h-full"
              style={
                useHeroParallax
                  ? { y: heroParallaxY, opacity: heroParallaxOpacity, willChange: 'transform, opacity' }
                  : undefined
              }
            >
              <motion.img
                ref={heroImgRef}
                src={heroImage.src}
                width={heroImage.width}
                height={heroImage.height}
                alt=""
                fetchpriority="high"
                decoding="async"
                onError={() => setHeroImgFailed(true)}
                initial={introActive || reducedMotion ? false : { scale: 1.025 }}
                animate={{ scale: 1 }}
                transition={{
                  duration: introActive || reducedMotion ? 0 : 0.85,
                  ease: [0.2, 0.7, 0.2, 1],
                }}
                className="w-full h-full object-cover"
                style={{
                  objectPosition: 'var(--hero-pos, var(--hero-pos-desktop))',
                  opacity: introActive ? 0 : 1,
                  willChange: introActive ? undefined : 'transform',
                }}
              />
            </motion.div>
          ) : (
            <div className="w-full h-full bg-surface flex items-center justify-center">
              <span className="font-mono text-xs text-muted uppercase tracking-widest">
                [hero photo]
              </span>
            </div>
          )}

          {/* Subtle top scrim behind the nav */}
          <div
            className="absolute top-0 left-0 right-0 h-[120px] pointer-events-none z-10"
            style={{
              background:
                'linear-gradient(to bottom, var(--hero-scrim-top) 0%, transparent 100%)',
            }}
            aria-hidden="true"
          />

          {/* Bottom fade into Hero dark canvas */}
          <div
            className="absolute bottom-0 left-0 right-0 h-[120px] pointer-events-none z-10"
            style={{
              background:
                'linear-gradient(to bottom, transparent 0%, #0A0D0C 100%)',
            }}
            aria-hidden="true"
          />
        </div>

        {/* Below the photo, transparent block over smooth canvas backdrop, max-width 1200px */}
        <div className="w-full bg-transparent">
          <div
            className={`relative z-10 max-w-[1200px] mx-auto px-6 pt-5 md:pt-7 ${
              isDarkMode ? 'pb-12 md:pb-16' : 'pb-9 md:pb-11'
            }`}
          >
            {/* 1. Cycling greeting above the hero name (starts after loader ends) */}
            <motion.div
              initial={false}
              animate={{
                opacity: revealContent ? 1 : 0,
                y: revealContent || reducedMotion ? 0 : 8,
              }}
              transition={{
                duration: reducedMotion || introSkipped ? 0 : 0.45,
                ease: [0.2, 0.7, 0.2, 1],
              }}
              className="mb-1.5 sm:mb-1"
            >
              <Greeting active={!introActive && revealContent} />
            </motion.div>

            {/* 2. Subtle "I'm" stacked cleanly on narrow mobile so wrapped H1 aligns flush-left; inline baseline on sm+ */}
            <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 mb-5 md:mb-6">
              <motion.span
                initial={false}
                animate={{
                  opacity: revealContent && !heroHiddenByMark ? 1 : 0,
                  y: revealContent || reducedMotion ? 0 : 8,
                }}
                transition={{
                  duration: reducedMotion || introSkipped ? 0 : heroHiddenByMark ? 0.2 : 0.45,
                  delay: reducedMotion || introSkipped || heroHiddenByMark ? 0 : 0.04,
                  ease: [0.2, 0.7, 0.2, 1],
                }}
                className="italic text-muted text-[1.2rem] sm:text-[1.45rem] md:text-[1.7rem] leading-none whitespace-nowrap shrink-0 select-none"
                style={{ fontFamily: 'var(--font-display-italic)' }}
              >
                I&apos;m
              </motion.span>

              {/* H1 in Fraunces weight 700, letter-spacing -0.03em, line-height 1, color --text */}
              <h1
                ref={heroHeadingRef}
                className="font-serif font-bold text-text tracking-tight text-left select-none min-w-0"
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontWeight: 700,
                  letterSpacing: '-0.03em',
                  lineHeight: 1,
                  fontSize: 'clamp(2.6rem, 8.2vw, 7.75rem)',
                  color: isDarkMode ? undefined : '#FFFFFF',
                  opacity: introActive || heroHiddenByMark ? 0 : 1,
                }}
              >
                <span
                  ref={heroWord1Ref}
                  className="inline-block py-1 mr-[0.25em] align-top"
                >
                  Guruvesh
                </span>
                <span
                  ref={heroWord2Ref}
                  className="inline-block py-1 align-top"
                >
                  Bachhav
                </span>
              </h1>
            </div>

            {/* 3–5. Staggered supporting intro lines + tactile CTA pills */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-8">
              {/* Left side: two balanced hero intro lines (real text, no orphan wrap) */}
              <div className="w-full min-w-0 max-w-[54ch] space-y-2.5">
                <motion.p
                  initial={false}
                  animate={{
                    opacity: revealContent ? 1 : 0,
                    y: revealContent || reducedMotion ? 0 : 10,
                  }}
                  transition={{
                    duration: reducedMotion || introSkipped ? 0 : 0.48,
                    delay: reducedMotion || introSkipped ? 0 : 0.08,
                    ease: [0.2, 0.7, 0.2, 1],
                  }}
                  className="font-sans text-[1.02rem] md:text-[1.125rem] text-text font-normal leading-[1.55] tracking-[-0.008em] [text-wrap:balance]"
                >
                  I build the parts you don&apos;t see: APIs, data, and the logic that holds them together.
                </motion.p>
                <motion.p
                  initial={false}
                  animate={{
                    opacity: revealContent ? 1 : 0,
                    y: revealContent || reducedMotion ? 0 : 10,
                  }}
                  transition={{
                    duration: reducedMotion || introSkipped ? 0 : 0.48,
                    delay: reducedMotion || introSkipped ? 0 : 0.16,
                    ease: [0.2, 0.7, 0.2, 1],
                  }}
                  className="font-sans text-sm md:text-[15px] text-muted leading-[1.6] [text-wrap:balance]"
                >
                  I finish computer engineering in 2027, and I&apos;m looking for a team where I can grow as a Python backend developer.
                </motion.p>
              </div>

              {/* Right side: two pill buttons with subtle diagonal arrow nudge and press scale */}
              <motion.div
                initial={false}
                animate={{
                  opacity: revealContent ? 1 : 0,
                  y: revealContent || reducedMotion ? 0 : 8,
                }}
                transition={{
                  duration: reducedMotion || introSkipped ? 0 : 0.45,
                  delay: reducedMotion || introSkipped ? 0 : 0.24,
                  ease: [0.2, 0.7, 0.2, 1],
                }}
                className="flex items-center gap-3.5 sm:gap-4 flex-wrap flex-shrink-0"
              >
                <a
                  href="#work"
                  className="group min-h-[44px] px-6 py-2.5 rounded-full border border-accent text-accent hover:bg-accent/10 active:scale-[0.98] transition-[color,background-color,border-color,transform] duration-200 font-sans text-sm font-medium inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                >
                  <span>View work</span>
                  <span
                    aria-hidden="true"
                    className="inline-block transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  >
                    &#x2197;
                  </span>
                </a>
                <a
                  href="/resume.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group min-h-[44px] px-6 py-2.5 rounded-full bg-surface text-text hover:bg-surface-2 border border-line hover:border-muted/60 active:scale-[0.98] transition-[color,background-color,border-color,transform] duration-200 font-sans text-sm font-medium inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                >
                  <span>Resume</span>
                  <span
                    aria-hidden="true"
                    className="inline-block transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  >
                    &#x2197;
                  </span>
                </a>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* MIDDLE BAND: Pure white in light mode, Dark in dark mode (melts smoothly via backdrop) */}
      <div
        data-theme={isDarkMode ? 'dark' : 'paper'}
        data-bg-zone={isDarkMode ? 'dark' : 'paper'}
        className="w-full bg-transparent text-text"
      >
        {/* 2. ABOUT */}
        <section
          id="about"
          aria-label="About"
          className="w-full bg-transparent py-28 border-b border-line scroll-mt-[80px]"
        >
        <div className="relative z-10 max-w-[1200px] mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Columns 1 to 3: The Label */}
            <div className="md:col-span-3">
              <ChapterHeading from="01" to="02" label="about" className="mb-3" />
              <div aria-hidden="true">
                <WeightBloom
                  as="div"
                  text="About"
                  mode="scroll"
                  className="font-serif text-text leading-none mb-4"
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: '3rem',
                  }}
                />
              </div>
              <div className="space-y-1 font-sans text-sm text-muted">
                <motion.p
                  initial={reducedMotion ? false : { y: 12, opacity: 0 }}
                  whileInView={{ y: 0, opacity: 1 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { duration: 0.45, delay: 0, ease: [0.2, 0.7, 0.2, 1] }
                  }
                >
                  Final-year Computer Engineering
                </motion.p>
                <motion.p
                  initial={reducedMotion ? false : { y: 12, opacity: 0 }}
                  whileInView={{ y: 0, opacity: 1 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { duration: 0.45, delay: 0.08, ease: [0.2, 0.7, 0.2, 1] }
                  }
                >
                  Nashik, India
                </motion.p>
              </div>
              <div className="mt-4">
                <motion.a
                  href="/resume.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  initial={reducedMotion ? false : { y: 12, opacity: 0 }}
                  whileInView={{ y: 0, opacity: 1 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { duration: 0.45, delay: 0.16, ease: [0.2, 0.7, 0.2, 1] }
                  }
                  className="min-h-[44px] inline-flex items-center font-sans text-sm text-text hover:text-accent underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                >
                  Download resume
                </motion.a>
              </div>
            </div>

            {/* Columns 4 to 7: The Portrait (sticky top-24, aspect 4:5, data-cursor="target") */}
            <div className="md:col-span-4 flex justify-center md:justify-start self-start">
              <div className="w-full max-w-[340px] lg:max-w-[360px] md:sticky md:top-24">
                <AboutPortraitFrame>
                  <figure className="w-full">
                    {supportsVT || reducedMotion ? (
                      <div
                        key={mode}
                        data-cursor="target"
                        className={
                          isDarkMode
                            ? 'portrait-cutout-wrapper focus-within:ring-1 focus-within:ring-accent'
                            : 'portrait-wrapper focus-within:ring-1 focus-within:ring-accent'
                        }
                      >
                        {!portraitImgFailed ? (
                          <img
                            src={activePortrait.src}
                            alt={
                              isDarkMode
                                ? 'Guruvesh Bachhav portrait'
                                : 'Guruvesh Bachhav smiling outdoors with green hills behind him'
                            }
                            width={activePortrait.width}
                            height={activePortrait.height}
                            decoding="sync"
                            onError={() => setPortraitImgFailed(true)}
                            className={isDarkMode ? 'portrait-cutout-img' : 'portrait-img'}
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                            <span className="font-mono text-xs text-muted tracking-widest uppercase">
                              portrait
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                          key={mode}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{
                            duration: 0.4,
                            ease: [0.2, 0.7, 0.2, 1],
                          }}
                          data-cursor="target"
                          className={
                            isDarkMode
                              ? 'portrait-cutout-wrapper focus-within:ring-1 focus-within:ring-accent'
                              : 'portrait-wrapper focus-within:ring-1 focus-within:ring-accent'
                          }
                        >
                          {!portraitImgFailed ? (
                            <img
                              src={activePortrait.src}
                              alt={
                                isDarkMode
                                  ? 'Guruvesh Bachhav portrait'
                                  : 'Guruvesh Bachhav smiling outdoors with green hills behind him'
                              }
                              width={activePortrait.width}
                              height={activePortrait.height}
                              decoding="sync"
                              onError={() => setPortraitImgFailed(true)}
                              className={isDarkMode ? 'portrait-cutout-img' : 'portrait-img'}
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                              <span className="font-mono text-xs text-muted tracking-widest uppercase">
                                portrait
                              </span>
                            </div>
                          )}
                        </motion.div>
                      </AnimatePresence>
                    )}
                    {activePortrait.caption && (
                      <figcaption className="mt-3 font-mono text-xs text-muted text-center md:text-left">
                        {activePortrait.caption}
                      </figcaption>
                    )}
                  </figure>
                </AboutPortraitFrame>
              </div>
            </div>

            {/* Columns 8 to 12: Heading, Paragraph, and Three Mono Lines */}
            <div className="md:col-span-5 space-y-6">
              <div>
                <WeightBloom
                  as="h3"
                  text="Software developer."
                  mode="scroll"
                  className="font-serif text-text leading-tight"
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: '2rem',
                  }}
                />
                <AboutHeadingRule />
              </div>

              <AboutInkParagraph
                text="I'm a final-year Computer Engineering student from Nashik, graduating in 2027. I interned in Data Science and AI/ML at SupraTech, and I build web applications, APIs and machine-learning tools. My projects range from an explainable early-warning system for student mental health to a tamper-evident platform for legal case records. Outside code, I photograph animals and daily scenes on my phone."
                phrases={[
                  'explainable early-warning system for student mental health',
                  'I photograph animals and daily scenes',
                ]}
                className="font-sans text-base md:text-lg text-text/90 leading-relaxed font-light"
              />

              {/* Three mono lines: Building, Learning, Practicing (unified ledger animation) */}
              <div id="now" className="pt-4 font-sans text-sm">
                <LedgerDraw rows={NOW_ROWS} labelMinWidthClass="sm:min-w-[90px]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. SELECTED WORK (featured alternating cards + 3-card row + case view) */}
      <section
        id="work"
        aria-label="Selected work"
        className="max-w-[1200px] mx-auto px-6 py-24 md:py-32 border-b border-line scroll-mt-[80px]"
      >
        <div className="relative z-10 mb-12 md:mb-16">
          <ChapterHeading from="02" to="03" label="selected work" />
        </div>

        <WorkShowcase projects={projects} />

        {/* Coursework Note */}
        <p className="relative z-10 font-mono text-xs text-muted mt-10">
          Also: AWS EC2 architecture design (coursework project).
        </p>
      </section>

      {/* 4. STACK */}
      <section
        id="stack"
        aria-label="Stack"
        className={`max-w-[1200px] mx-auto px-6 py-24 md:py-32 scroll-mt-[80px] ${
          isDarkMode ? 'border-b border-line' : ''
        }`}
      >
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12">
          <div className="md:col-span-3">
            <ChapterHeading from="03" to="04" label="stack" />
          </div>
          <div className="md:col-span-9 font-sans text-sm md:text-base">
            <LedgerDraw rows={STACK_ROWS} labelMinWidthClass="sm:min-w-[160px]" />
          </div>
        </div>
      </section>
      </div>

      {/* BOTTOM SECTION: Two-beat Pause (dark -> pure white even in dark mode), then dark Field notes, Contact, Footer */}
      <div data-theme="dark" className="w-full bg-transparent text-text">
        <PauseSection />

        {/* Always-dark backdrop below the mountains so #field-notes text & CTA never sit on white while transitioning */}
        <div className="relative w-full">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
            style={{ backgroundColor: 'var(--bg)' }}
          />

          {/* 5. FIELD NOTES / PHOTOGRAPHY (navbar hidden while viewing) */}
          <section
            id="field-notes"
            data-bg-zone="dark"
            aria-label="Field notes"
            className="max-w-[1140px] mx-auto px-4 md:px-6 pt-20 pb-28 md:pt-28 md:pb-40 border-b border-line scroll-mt-[72px] overflow-x-clip"
          >
        <div data-ambient-zone="field-heading" className="relative z-10 mb-14 md:mb-20">
          <ChapterHeading from="04" to="05" label="field notes" />
          <div className="mt-6 flex justify-center">
            <FieldNotesCta />
          </div>
        </div>

        <div className="relative z-10 flex flex-col gap-0">
          {(() => {
            let portraitCount = 0;
            return HOME_PHOTO_INDICES.map((photoIndex) => {
              const photo = photos[photoIndex];
              if (!photo) return null;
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
                  index={photoIndex}
                  portraitSide={portraitSide}
                  priority={false}
                  sizes={sizes}
                  onSelect={setLightboxIndex}
                />
              );
            });
          })()}
        </div>

        {/* Link to all field notes */}
        <div
          data-field-cta
          className="relative z-10 mt-14 md:mt-20 pt-8 border-t border-line flex flex-col items-center gap-5 text-center"
        >
          <p className="font-mono text-xs text-muted">
            Observational records: systems, light, and animals in Nashik. Shot on phone.
          </p>
          <FieldNotesCta />
        </div>
      </section>

      {/* 6. CONTACT */}
      <section
        id="contact"
        data-bg-zone="dark"
        aria-label="Contact"
        className="max-w-[1200px] mx-auto px-6 py-24 md:py-32 border-b border-line scroll-mt-[80px]"
      >
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12">
          <div className="md:col-span-3">
            <ChapterHeading from="05" to="06" label="contact" />
          </div>
          <div className="md:col-span-9 space-y-6 font-sans text-sm md:text-base">
            <LedgerDraw
              labelMinWidthClass="sm:min-w-[120px]"
              rows={[
                {
                  key: 'email',
                  label: 'Email:',
                  allowOverflow: true,
                  content: <CopyEmailControl email="guruveshbachhav@gmail.com" />,
                },
                {
                  key: 'github',
                  label: 'GitHub:',
                  content: (
                    <a
                      href="https://github.com/Guruvesh03"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] inline-flex items-center text-text hover:text-accent border-b border-line hover:border-accent pb-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg break-all sm:break-normal"
                    >
                      https://github.com/Guruvesh03
                    </a>
                  ),
                },
                {
                  key: 'linkedin',
                  label: 'LinkedIn:',
                  content: (
                    <a
                      href="https://www.linkedin.com/in/guruvesh-bachhav-099538312/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] inline-flex items-center text-text hover:text-accent border-b border-line hover:border-accent pb-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg break-all sm:break-normal"
                    >
                      https://www.linkedin.com/in/guruvesh-bachhav-099538312/
                    </a>
                  ),
                },
                {
                  key: 'resume',
                  label: 'Resume:',
                  content: (
                    <a
                      href="/resume.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] inline-flex items-center text-text hover:text-accent border-b border-line hover:border-accent pb-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                    >
                      /resume.pdf
                    </a>
                  ),
                },
              ]}
            />

            <div className="pt-4">
              <MarkerHighlight
                as="p"
                text="Open to software developer roles, graduating 2027."
                phrase="Open to software developer roles"
                mode="scroll"
                className="font-mono text-xs text-accent"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 7. FOOTER */}
      <footer
        id="footer"
        data-bg-zone="dark"
        aria-label="Footer"
        className="max-w-[1200px] mx-auto px-6 py-16"
      >
        <p className="relative z-10 font-mono text-xs text-muted tracking-wider">
          &copy; 2026 Guruvesh Bachhav
        </p>
      </footer>
        </div>
      </div>

      {/* Floating Back to Top control (visible inside #field-notes after first photo) */}
      <BackToTopButton
        scopeSelector="#field-notes"
        hideNearSelector="[data-field-cta]"
        lightboxOpen={lightboxIndex !== null}
      />

      {/* Lightbox for Home Teaser */}
      <Lightbox
        photos={photos}
        currentIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
      />
    </main>
  );
}
