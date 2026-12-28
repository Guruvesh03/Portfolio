import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import EditableField from './EditableField';
import InkTitle from './InkTitle';
import MarkerHighlight from './MarkerHighlight';

const HIGHLIGHT_PHRASES = {
  sentimate: 'consent-driven, human-reviewed follow-up',
  securecase: 'real SHA-256 fingerprint',
  'scholar-mentor': 'multiple isolated institution communities',
};

const CASE_EASE = [0.2, 0.7, 0.2, 1];

function WorkCard({
  project,
  featured,
  featuredIndex,
  reducedMotion,
  isMobile,
  onOpen,
}) {
  const wrapperRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ['start 95%', 'start 62%'],
  });

  const y = useTransform(scrollYProgress, [0, 1], [isMobile ? 10 : 16, 0]);
  const ruleScaleX = useTransform(scrollYProgress, [0, 0.65], [0, 1]);

  const placementClass = featured
    ? featuredIndex % 2 === 1
      ? 'md:col-span-9 md:col-start-4'
      : 'md:col-span-9 md:col-start-1'
    : 'h-full';

  const cardShell = (
    <motion.button
      type="button"
      onClick={(e) => onOpen(project, e.currentTarget)}
      data-cursor="view"
      aria-haspopup="dialog"
      className={`group relative w-full text-left flex flex-col justify-between bg-transparent hover:bg-text/[0.025] rounded-[var(--radius-photo)] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-bg cursor-pointer ${
        featured
          ? 'pt-7 sm:pt-9 pb-8 sm:pb-10 px-2 sm:px-3 -mx-2 sm:-mx-3 w-[calc(100%+16px)] sm:w-[calc(100%+24px)]'
          : 'pt-6 pb-7 px-2 -mx-2 w-[calc(100%+16px)] h-full'
      }`}
    >
      {/* Scroll-linked base hairline drawing left-to-right */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 right-0 h-[1px] overflow-hidden"
      >
        {reducedMotion ? (
          <span className="block w-full h-full bg-line" />
        ) : (
          <motion.span
            className="block w-full h-full bg-muted/35 origin-left"
            style={{ scaleX: ruleScaleX, willChange: 'transform' }}
          />
        )}
      </span>

      {/* Top accent hairline sweeping across on hover/focus */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 right-0 h-[1px] bg-accent origin-left scale-x-0 transition-transform duration-300 ease-out motion-safe:group-hover:scale-x-100 motion-safe:group-focus-visible:scale-x-100"
      />

      <div className={featured ? 'flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-8' : 'space-y-4'}>
        {/* Large editorial journal index number */}
        <span
          className={`font-serif font-light tabular-nums leading-none text-accent transition-colors shrink-0 ${
            featured
              ? 'text-4xl sm:text-5xl md:text-[3.5rem] sm:min-w-[4.25rem]'
              : 'text-3xl sm:text-[2.25rem] block'
          }`}
        >
          {project.number}
        </span>

        <div className="flex-1 min-w-0 space-y-3.5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              {project.status && (
                <EditableField
                  value={project.status}
                  className="block text-[11px] uppercase tracking-[0.14em] font-mono text-muted"
                />
              )}
              <div className="relative inline-block max-w-full">
                <InkTitle
                  className={`font-serif font-normal pb-0.5 break-words ${
                    featured
                      ? 'text-3xl sm:text-4xl md:text-[2.6rem] leading-[1.08]'
                      : 'text-2xl sm:text-[1.6rem] leading-[1.14]'
                  }`}
                >
                  {project.title}
                </InkTitle>
                <span
                  className="absolute left-0 bottom-0 w-full h-[1px] bg-accent origin-left scale-x-0 transition-transform duration-300 ease-out motion-safe:group-hover:scale-x-100 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>

            {featured && (
              <span
                aria-hidden="true"
                className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-muted group-hover:text-accent transition-colors whitespace-nowrap shrink-0 pt-1"
              >
                Open <span className="transition-transform duration-200 group-hover:translate-x-0.5">&rarr;</span>
              </span>
            )}
          </div>

          {project.description && (
            HIGHLIGHT_PHRASES[project.id] ? (
              <MarkerHighlight
                as="p"
                text={project.description}
                phrase={HIGHLIGHT_PHRASES[project.id]}
                mode="scroll"
                className={`font-sans text-text/90 leading-relaxed font-light ${
                  featured ? 'text-sm sm:text-base max-w-[62ch]' : 'text-sm line-clamp-4'
                }`}
              />
            ) : (
              <p
                className={`font-sans text-text/85 leading-relaxed font-light ${
                  featured
                    ? 'text-sm sm:text-base max-w-[62ch]'
                    : 'text-sm line-clamp-4'
                }`}
              >
                {project.description}
              </p>
            )
          )}

          {/* Stack as a plain mono line + subtle mobile/compact Open cue */}
          <div className="pt-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            {project.stack && project.stack.length > 0 && (
              <p className="font-mono text-[11.5px] leading-relaxed text-text/75 group-hover:text-text transition-colors">
                {project.stack.join(' · ')}
              </p>
            )}
            <span
              aria-hidden="true"
              className={`font-mono text-[11px] uppercase tracking-wider text-muted group-hover:text-accent transition-colors whitespace-nowrap shrink-0 ${
                featured ? 'sm:hidden' : ''
              }`}
            >
              Open <span className="inline-block transition-transform duration-200 group-hover:translate-x-0.5">&rarr;</span>
            </span>
          </div>
        </div>
      </div>
    </motion.button>
  );

  return (
    <div ref={wrapperRef} className={placementClass}>
      {reducedMotion ? (
        <div className={featured ? '' : 'h-full'}>{cardShell}</div>
      ) : (
        <motion.div
          style={{ y }}
          className={featured ? '' : 'h-full'}
        >
          {cardShell}
        </motion.div>
      )}
    </div>
  );
}

export default function WorkShowcase({ projects }) {
  const reducedMotion = useReducedMotion();
  const [selectedProject, setSelectedProject] = useState(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const modalRef = useRef(null);
  const closeBtnRef = useRef(null);
  const lastTriggerRef = useRef(null);
  const pushedHistoryRef = useRef(false);
  const isOpenRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const featuredProjects = projects.filter((p) => p.featured !== false);
  const otherProjects = projects.filter((p) => p.featured === false);

  const closeModal = useCallback((fromPopState = false) => {
    if (!isOpenRef.current) return;
    isOpenRef.current = false;
    setSelectedProject(null);

    if (!fromPopState && pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
    } else {
      pushedHistoryRef.current = false;
    }

    requestAnimationFrame(() => {
      lastTriggerRef.current?.focus({ preventScroll: true });
    });
  }, []);

  const openModal = useCallback((project, triggerEl) => {
    lastTriggerRef.current = triggerEl;
    isOpenRef.current = true;
    setSelectedProject(project);

    try {
      window.history.pushState(
        { ...(window.history.state || {}), workCaseId: project.id },
        '',
        window.location.href
      );
      pushedHistoryRef.current = true;
    } catch {
      pushedHistoryRef.current = false;
    }
  }, []);

  // Browser Back closes the case view cleanly
  useEffect(() => {
    const handlePopState = () => {
      if (isOpenRef.current) {
        closeModal(true);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [closeModal]);

  // Body scroll lock, Escape close, focus trap, and initial focus
  useEffect(() => {
    if (!selectedProject) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = setTimeout(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    }, 40);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal(false);
        return;
      }

      if (e.key === 'Tab') {
        const dialog = modalRef.current;
        if (!dialog) return;
        const focusable = dialog.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !dialog.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialog.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedProject, closeModal]);

  return (
    <div>
      {/* Featured: 3 large open journal entries alternating left and right on desktop */}
      <div className="relative z-10 space-y-6 md:space-y-10">
        {featuredProjects.map((project, idx) => (
          <div key={project.id} className="grid grid-cols-1 md:grid-cols-12">
            <WorkCard
              project={project}
              featured
              featuredIndex={idx}
              reducedMotion={reducedMotion}
              isMobile={isMobile}
              onOpen={openModal}
            />
          </div>
        ))}
      </div>

      {/* Other three: open journal row (1 col phone, 2 col tablet so titles never split, 3 col desktop) */}
      {otherProjects.length > 0 && (
        <div className="relative z-10 mt-10 md:mt-14 pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-8 items-stretch">
            {otherProjects.map((project) => (
              <WorkCard
                key={project.id}
                project={project}
                featured={false}
                featuredIndex={0}
                reducedMotion={reducedMotion}
                isMobile={isMobile}
                onOpen={openModal}
              />
            ))}
          </div>
        </div>
      )}

      {/* Centered Case View Dialog */}
      <AnimatePresence>
        {selectedProject && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 md:p-10"
            role="presentation"
          >
            {/* Backdrop */}
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0.15 : 0.3, ease: CASE_EASE }}
              onClick={() => closeModal(false)}
              className="absolute inset-0 bg-bg/90"
            />

            {/* Case Panel: 14px radius, hairline-free outer edge, hidden visual scrollbar */}
            <motion.div
              ref={modalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`work-case-title-${selectedProject.id}`}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.985 }}
              animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={
                reducedMotion
                  ? { opacity: 0, transition: { duration: 0.15 } }
                  : { opacity: 0, y: 12, scale: 0.99, transition: { duration: 0.24, ease: CASE_EASE } }
              }
              transition={{
                duration: reducedMotion ? 0.18 : 0.4,
                ease: CASE_EASE,
              }}
              className="scrollbar-none relative z-10 w-full max-w-[780px] max-h-[88svh] overflow-y-auto bg-surface rounded-[var(--radius-panel)] p-6 sm:p-8 md:p-10"
            >
              {/* Top Bar: number + status + pill close button */}
              <div className="flex items-start justify-between gap-4 pb-6 border-b border-line">
                <div className="flex items-baseline gap-3.5 flex-wrap min-w-0">
                  <span className="font-serif text-2xl sm:text-3xl text-accent tabular-nums leading-none">
                    {selectedProject.number}
                  </span>
                  {selectedProject.status && (
                    <EditableField
                      value={selectedProject.status}
                      className="text-[11px] uppercase tracking-[0.14em] font-mono text-muted"
                    />
                  )}
                </div>

                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={() => closeModal(false)}
                  aria-label="Close project case view"
                  className="min-h-[40px] px-4 py-1.5 border border-line text-muted hover:text-accent hover:border-accent bg-transparent font-mono text-[11px] uppercase tracking-wider rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer shrink-0"
                >
                  Close [esc]
                </button>
              </div>

              {/* Inner Case Content */}
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, transition: { duration: 0.15 } }}
                transition={{
                  duration: reducedMotion ? 0 : 0.35,
                  delay: reducedMotion ? 0 : 0.18,
                  ease: CASE_EASE,
                }}
                className="pt-6 space-y-6"
              >
                <h2
                  id={`work-case-title-${selectedProject.id}`}
                  className="font-serif text-3xl sm:text-4xl font-normal text-text leading-[1.08] break-words"
                >
                  {selectedProject.title}
                </h2>

                {selectedProject.description && (
                  HIGHLIGHT_PHRASES[selectedProject.id] ? (
                    <MarkerHighlight
                      key={`hl-${selectedProject.id}`}
                      as="p"
                      text={selectedProject.description}
                      phrase={HIGHLIGHT_PHRASES[selectedProject.id]}
                      mode="once"
                      delay={0.55}
                      className="font-sans text-sm sm:text-base text-text/90 leading-relaxed"
                    />
                  ) : (
                    <p className="font-sans text-sm sm:text-base text-text/90 leading-relaxed">
                      {selectedProject.description}
                    </p>
                  )
                )}

                {selectedProject.problem && (
                  <div className="pt-5 border-t border-line">
                    <h3 className="font-mono text-xs text-muted uppercase tracking-wider mb-1.5">
                      Problem
                    </h3>
                    <EditableField
                      as="p"
                      value={selectedProject.problem}
                      className="font-sans text-sm sm:text-base text-text/90 leading-relaxed"
                    />
                  </div>
                )}

                {selectedProject.hardPart && (
                  <div className="pt-5 border-t border-line">
                    <h3 className="font-mono text-xs text-muted uppercase tracking-wider mb-1.5">
                      The hard part
                    </h3>
                    <EditableField
                      as="p"
                      value={selectedProject.hardPart}
                      className="font-sans text-sm sm:text-base text-text/90 leading-relaxed"
                    />
                  </div>
                )}

                {selectedProject.note && (
                  <div className="pt-5 border-t border-line">
                    <h3 className="font-mono text-xs text-muted uppercase tracking-wider mb-1.5">
                      Note
                    </h3>
                    <EditableField
                      as="p"
                      value={selectedProject.note}
                      className="font-mono text-xs text-muted leading-relaxed"
                    />
                  </div>
                )}

                {selectedProject.stack && selectedProject.stack.length > 0 && (
                  <div className="pt-5 border-t border-line">
                    <h3 className="font-mono text-xs text-muted uppercase tracking-wider mb-2">
                      Stack
                    </h3>
                    <p className="font-mono text-xs sm:text-[13px] leading-relaxed text-text/90">
                      {selectedProject.stack.join(' · ')}
                    </p>
                  </div>
                )}

                {selectedProject.links && selectedProject.links.length > 0 && (
                  <div className="pt-5 border-t border-line">
                    <h3 className="font-mono text-xs text-muted uppercase tracking-wider mb-2">
                      Links
                    </h3>
                    <div className="flex flex-wrap items-center gap-4">
                      {selectedProject.links.map((link) => {
                        const isEditableLink = link.href.startsWith('[EDIT');
                        return isEditableLink ? (
                          <span
                            key={link.label}
                            className="inline-flex items-center gap-1 font-mono text-xs px-2.5 py-0.5 text-silver bg-text/[0.06] rounded-full"
                          >
                            <span>{link.label}:</span>
                            <span>{link.href}</span>
                          </span>
                        ) : (
                          <a
                            key={link.label}
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] inline-flex items-center font-mono text-xs text-text hover:text-accent border-b border-accent pb-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                          >
                            {link.label} &rarr;
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </motion.div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
