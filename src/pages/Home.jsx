import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { projects } from '../data/projects';
import { heroImage, portraitPrintImage, portraitCutoutImage, photos } from '../data/photos';
import { useTheme } from '../context/ThemeContext';
import AboutInkParagraph from '../components/AboutInkParagraph';
import AboutPortraitFrame from '../components/AboutPortraitFrame';
import ChapterHeading from '../components/ChapterHeading';
import CopyEmailControl from '../components/CopyEmailControl';
import DuskBand from '../components/DuskBand';
import { CoverRevealCard } from '../components/FieldNoteStack';
import FieldPhoto from '../components/FieldPhoto';
import FieldRecord from '../components/FieldRecord';
import Greeting from '../components/Greeting';
import LedgerDraw from '../components/LedgerDraw';
import Lightbox from '../components/Lightbox';
import MarkerHighlight from '../components/MarkerHighlight';
import PauseSection from '../components/PauseSection';
import WeightBloom from '../components/WeightBloom';
import WorkShowcase from '../components/WorkShowcase';

// Curated mixed-orientation home teaser indices (01 portrait, 06 landscape, 02 portrait)
const HOME_PHOTO_INDICES = [0, 5, 1];

const STACK_ROWS = [
  { key: 'languages', label: 'Languages:', content: <span className="text-text">Python, Java, JavaScript, C++</span> },
  { key: 'backend', label: 'Backend and data:', content: <span className="text-text">PostgreSQL, Supabase, MongoDB, SQL</span> },
  { key: 'frontend', label: 'Frontend:', content: <span className="text-text">React, HTML, CSS</span> },
  { key: 'ml', label: 'ML:', content: <span className="text-text">Scikit-learn, XGBoost, SHAP, NLP</span> },
  { key: 'cloud', label: 'Cloud:', content: <span className="text-text">AWS (Academy coursework)</span> },
  { key: 'tools', label: 'Tools:', content: <span className="text-text">Git, GitHub, Postman</span> },
];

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
  const reducedMotion = useReducedMotion();
  const { mode } = useTheme();
  const isDarkMode = mode === 'dark';
  const activePortrait = isDarkMode ? portraitCutoutImage : portraitPrintImage;

  React.useEffect(() => {
    setPortraitImgFailed(false);
  }, [mode]);

  return (
    <main id="main-content" className="w-full">
      {/* 1. HERO (dark theme, ends cleanly into Dusk band) */}
      <section
        id="hero"
        data-theme="dark"
        aria-label="Hero"
        className="relative w-full bg-bg text-text"
      >
        {/* Photo band: sized so greeting, name, intro, role line and CTAs fit comfortably on 1366x768 and 390x844 */}
        <div
          ref={heroBandRef}
          className={`relative w-full h-[46svh] md:h-[46svh] min-h-[280px] max-h-[470px] overflow-hidden ${
            introActive ? 'bg-bg' : 'bg-surface'
          }`}
        >
          {!heroImgFailed ? (
            <img
              ref={heroImgRef}
              src={heroImage.src}
              width={heroImage.width}
              height={heroImage.height}
              alt=""
              fetchpriority="high"
              decoding="async"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover"
              style={{
                objectPosition: 'var(--hero-pos, var(--hero-pos-desktop))',
                opacity: introActive ? 0 : 1,
              }}
            />
          ) : (
            <div className="w-full h-full bg-surface flex items-center justify-center">
              <span className="font-mono text-xs text-muted/60 uppercase tracking-widest">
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

          {/* Bottom fade: 120px linear-gradient from transparent to var(--bg) */}
          <div
            className="absolute bottom-0 left-0 right-0 h-[120px] pointer-events-none z-10"
            style={{
              background:
                'linear-gradient(to bottom, transparent 0%, var(--bg) 100%)',
            }}
            aria-hidden="true"
          />
        </div>

        {/* Below the photo, a solid block with background --bg, max-width 1200px */}
        <div className="w-full bg-bg">
          <div className="max-w-[1200px] mx-auto px-6 pt-5 pb-9 md:pt-7 md:pb-11">
            {/* Cycling greeting above the hero name (starts after loader ends) */}
            <motion.div
              initial={false}
              animate={{ opacity: revealContent ? 1 : 0 }}
              transition={{
                duration: reducedMotion || introSkipped ? 0 : 0.5,
                ease: [0.2, 0.7, 0.2, 1],
              }}
              className="mb-1"
            >
              <Greeting active={!introActive && revealContent} />
            </motion.div>

            {/* Small subtle "I'm" alongside H1 (kept outside h1 so IntroLoader and UnifiedNav name travel stay exact) */}
            <div className="flex items-baseline gap-2.5 sm:gap-3 mb-4 md:mb-5">
              <motion.span
                initial={false}
                animate={{ opacity: revealContent && !heroHiddenByMark ? 1 : 0 }}
                transition={{
                  duration: reducedMotion || introSkipped ? 0 : heroHiddenByMark ? 0.2 : 0.5,
                  ease: [0.2, 0.7, 0.2, 1],
                }}
                className="italic text-muted text-[1.2rem] sm:text-[1.45rem] md:text-[1.75rem] leading-none whitespace-nowrap shrink-0 select-none"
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

            {/* Row with two sides: left intro/role line, right buttons (fade in 2.1-2.6s) */}
            <motion.div
              className="flex flex-col md:flex-row md:items-end justify-between gap-5 md:gap-8"
              initial={false}
              animate={{ opacity: revealContent ? 1 : 0 }}
              transition={{
                duration: reducedMotion || introSkipped ? 0 : 0.5,
                ease: [0.2, 0.7, 0.2, 1],
              }}
            >
              {/* Left side: two-line hero intro (real text, max ~60ch) */}
              <div className="w-full min-w-0 max-w-[60ch] space-y-2.5">
                <p className="font-sans text-base md:text-lg text-text font-normal leading-relaxed">
                  I build the parts you don&apos;t see: APIs, data, and the logic that holds them together.
                </p>
                <p className="font-sans text-sm md:text-[15px] text-muted leading-relaxed">
                  I finish computer engineering in 2027, and I&apos;m looking for a team where I can grow as a Python backend developer.
                </p>
              </div>

              {/* Right side: two pill buttons, mono-free, with arrow icon ↗ at end */}
              <div className="flex items-center gap-4 flex-wrap flex-shrink-0">
                <a
                  href="#work"
                  className="min-h-[44px] px-6 py-2.5 rounded-full border border-accent text-accent hover:bg-accent/10 transition-colors font-sans text-sm font-medium inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                >
                  <span>View work</span>
                  <span aria-hidden="true">&#x2197;</span>
                </a>
                <a
                  href="/resume.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-6 py-2.5 rounded-full bg-surface text-text hover:bg-surface-2 border border-line transition-colors font-sans text-sm font-medium inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                >
                  <span>Resume</span>
                  <span aria-hidden="true">&#x2197;</span>
                </a>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Seamless Dusk band: Dark -> Paper (removed completely in dark mode so zero empty gap) */}
      {!isDarkMode && <DuskBand direction="dark-to-paper" />}

      {/* MIDDLE BAND: Paper in light mode, Dark in dark mode */}
      <div data-theme={isDarkMode ? 'dark' : 'paper'} className="theme-band w-full bg-bg text-text">
        {/* 2. ABOUT */}
        <section
          id="about"
          aria-label="About"
          className="theme-band w-full bg-bg py-28 border-b border-line scroll-mt-[80px]"
        >
        <div className="max-w-[1200px] mx-auto px-6">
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
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={mode}
                        initial={reducedMotion ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={reducedMotion ? undefined : { opacity: 0 }}
                        transition={{
                          duration: reducedMotion ? 0 : 0.4,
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

              {/* Three mono lines: Building, Learning, Practicing */}
              <div id="now" className="pt-4 border-t border-line space-y-3 font-sans text-sm">
                <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4">
                  <span className="font-mono text-xs text-muted uppercase tracking-wider min-w-[90px]">
                    Building:
                  </span>
                  <span className="text-text">
                    Sentimate, my final-year project (explainable ML, React)
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4">
                  <span className="font-mono text-xs text-muted uppercase tracking-wider min-w-[90px]">
                    Learning:
                  </span>
                  <span className="text-text">
                    Backend development, PostgreSQL, system design basics
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4">
                  <span className="font-mono text-xs text-muted uppercase tracking-wider min-w-[90px]">
                    Practicing:
                  </span>
                  <span className="text-text">
                    Data structures and algorithms
                  </span>
                </div>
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
        <div className="mb-12 md:mb-16">
          <ChapterHeading from="02" to="03" label="selected work" />
        </div>

        <WorkShowcase projects={projects} />

        {/* Coursework Note */}
        <p className="font-mono text-xs text-muted mt-10">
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
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12">
          <div className="md:col-span-3">
            <ChapterHeading from="03" to="04" label="stack" />
          </div>
          <div className="md:col-span-9 font-sans text-sm md:text-base">
            <LedgerDraw rows={STACK_ROWS} labelMinWidthClass="sm:min-w-[160px]" />
          </div>
        </div>
      </section>
      </div>

      {/* Seamless Dusk band: Paper -> Dark (removed completely in dark mode so zero empty gap) */}
      {!isDarkMode && <DuskBand direction="paper-to-dark" />}

      {/* DARK BAND: Pause, Field notes, Contact, Footer */}
      <div data-theme="dark" className="w-full bg-bg text-text">
        <PauseSection />

        {/* 5. FIELD NOTES / PHOTOGRAPHY (editorial mixed-orientation teaser with field records) */}
        <section
          id="field-notes"
          aria-label="Field notes"
          className="max-w-[1200px] mx-auto px-6 py-24 md:py-32 border-b border-line scroll-mt-[80px]"
        >
        <div className="mb-12 md:mb-16">
          <ChapterHeading from="04" to="05" label="field notes" />
        </div>

        <div className="flex flex-col gap-16 md:gap-28">
          {(() => {
            let portraitCount = 0;
            return HOME_PHOTO_INDICES.map((photoIndex) => {
              const photo = photos[photoIndex];
              if (!photo) return null;

              const isLandscape = (photo.width || 0) > (photo.height || 0);
              const aspect =
                photo.width && photo.height ? photo.width / photo.height : 0.75;
              const halfNativeW = photo.width ? Math.floor(photo.width / 2) : 1152;

              if (isLandscape) {
                const maxLandscapeW = Math.min(1152, halfNativeW);
                const sizes = `(min-width: 1200px) ${maxLandscapeW}px, calc(100vw - 48px)`;

                return (
                  <article key={photo.id || photo.src} className="w-full">
                    <div
                      className="w-full mx-auto"
                      style={{ maxWidth: `${maxLandscapeW}px` }}
                    >
                      {reducedMotion ? (
                        <FieldPhoto
                          photo={photo}
                          priority={false}
                          showCaption={false}
                          sizes={sizes}
                          onClick={() => setLightboxIndex(photoIndex)}
                        />
                      ) : (
                        <CoverRevealCard
                          photo={photo}
                          index={photoIndex}
                          priority={false}
                          showCaption={false}
                          sizes={sizes}
                          onSelect={setLightboxIndex}
                        />
                      )}
                      <FieldRecord photo={photo} layout="below" className="mt-7" />
                    </div>
                  </article>
                );
              }

              const photoOnRight = portraitCount % 2 === 1;
              portraitCount += 1;

              const portraitMaxW = `min(100%, ${halfNativeW}px, calc(82vh * ${aspect.toFixed(4)}))`;
              const sizes = `(min-width: 768px) min(58vw, ${halfNativeW}px), calc(100vw - 48px)`;

              return (
                <article
                  key={photo.id || photo.src}
                  className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-start md:items-center"
                >
                  <div
                    className={`md:col-span-7 flex ${
                      photoOnRight
                        ? 'md:order-2 md:justify-end'
                        : 'md:order-1 md:justify-start'
                    }`}
                  >
                    <div className="w-full" style={{ maxWidth: portraitMaxW }}>
                      {reducedMotion ? (
                        <FieldPhoto
                          photo={photo}
                          priority={false}
                          showCaption={false}
                          sizes={sizes}
                          onClick={() => setLightboxIndex(photoIndex)}
                        />
                      ) : (
                        <CoverRevealCard
                          photo={photo}
                          index={photoIndex}
                          priority={false}
                          showCaption={false}
                          sizes={sizes}
                          onSelect={setLightboxIndex}
                        />
                      )}
                    </div>
                  </div>

                  <div
                    className={`md:col-span-5 ${
                      photoOnRight ? 'md:order-1' : 'md:order-2'
                    }`}
                  >
                    <FieldRecord photo={photo} layout="side" />
                  </div>
                </article>
              );
            });
          })()}
        </div>

        {/* Link to all field notes */}
        <div className="mt-14 md:mt-20 pt-6 border-t border-line flex flex-col sm:flex-row sm:items-baseline justify-between gap-4">
          <p className="font-mono text-xs text-muted">
            Observational records: systems, light, and animals in Nashik. Shot on phone.
          </p>
          <Link
            to="/photography"
            className="min-h-[44px] inline-flex items-center font-mono text-xs uppercase tracking-wider text-text hover:text-accent border-b border-accent pb-0.5 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            See all field notes &rarr;
          </Link>
        </div>
      </section>

      {/* 6. CONTACT */}
      <section
        id="contact"
        aria-label="Contact"
        className="max-w-[1200px] mx-auto px-6 py-24 md:py-32 border-b border-line scroll-mt-[80px]"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12">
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
        aria-label="Footer"
        className="max-w-[1200px] mx-auto px-6 py-16"
      >
        <p className="font-mono text-xs text-muted tracking-wider">
          &copy; 2026 Guruvesh Bachhav
        </p>
      </footer>
      </div>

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
