import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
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
const CASE_DURATION = 0.6;

function WorkCard({
  project,
  featured,
  featuredIndex,
  isHiddenForModal,
  reducedMotion,
  onOpen,
}) {
  const wrapperRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ['start 95%', 'start 62%'],
  });

  const y = useTransform(scrollYProgress, [0, 1], [28, 0]);
  const clipPath = useTransform(
    scrollYProgress,
    [0, 1],
    ['inset(16% 0% 0% 0%)', 'inset(0% 0% 0% 0%)']
  );
  const opacity = useTransform(scrollYProgress, [0, 0.7], [0.25, 1]);

  const placementClass = featured
    ? featuredIndex % 2 === 1
      ? 'md:col-span-9 md:col-start-4'
      : 'md:col-span-9 md:col-start-1'
    : 'h-full';

  const cardShell = (
    <motion.button
      type="button"
      layoutId={reducedMotion ? undefined : `work-card-${project.id}`}
      transition={{ duration: CASE_DURATION, ease: CASE_EASE }}
      onClick={(e) => onOpen(project, e.currentTarget)}
      data-cursor="view"
      aria-haspopup="dialog"
      className={`group w-full text-left flex flex-col justify-between bg-surface border border-line hover:border-accent/55 rounded-none transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg cursor-pointer ${
        featured ? 'p-6 sm:p-8 md:p-10 min-h-[240px]' : 'p-5 sm:p-6 h-full'
      } ${isHiddenForModal ? 'opacity-0 pointer-events-none' : ''}`}
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <span className="font-mono text-xs text-accent tabular-nums">
              {project.number}
            </span>
            {project.status && (
              <EditableField
                value={project.status}
                className="text-[11px] uppercase tracking-wider font-mono text-muted border border-line px-2 py-0.5 rounded-none"
              />
            )}
          </div>
          <span
            aria-hidden="true"
            className="font-mono text-[11px] text-muted group-hover:text-accent transition-colors shrink-0"
          >
            [ open ]
          </span>
        </div>

        <div className="relative inline-block max-w-full">
          <InkTitle
            className={`font-serif font-normal pb-0.5 break-words ${
              featured
                ? 'text-3xl sm:text-4xl md:text-[2.6rem] leading-[1.08]'
                : 'text-xl sm:text-2xl leading-[1.15]'
            }`}
          >
            {project.title}
          </InkTitle>
          <span
            className="absolute left-0 bottom-0 w-full h-[1px] bg-accent origin-left scale-x-0 transition-transform duration-300 ease-out motion-safe:group-hover:scale-x-100 pointer-events-none"
            aria-hidden="true"
          />
        </div>

        {project.description && (
          HIGHLIGHT_PHRASES[project.id] ? (
            <MarkerHighlight
              as="p"
              text={project.description}
              phrase={HIGHLIGHT_PHRASES[project.id]}
              mode="scroll"
              className={`font-sans text-muted leading-relaxed ${
                featured ? 'text-sm sm:text-base max-w-2xl' : 'text-sm line-clamp-4'
              }`}
            />
          ) : (
            <p
              className={`font-sans text-muted leading-relaxed ${
                featured
                  ? 'text-sm sm:text-base max-w-2xl'
                  : 'text-sm line-clamp-4'
              }`}
            >
              {project.description}
            </p>
          )
        )}
      </div>

      {project.stack && project.stack.length > 0 && (
        <div className="mt-6 pt-4 border-t border-line/60 flex flex-wrap gap-2">
          {project.stack.map((tech) => (
            <span
              key={tech}
              className="font-mono text-[11px] px-2 py-0.5 border border-line text-text/80 bg-bg/40 rounded-none"
            >
              {tech}
            </span>
          ))}
        </div>
      )}
    </motion.button>
  );

  return (
    <div ref={wrapperRef} className={placementClass}>
      {reducedMotion ? (
        <div className={featured ? '' : 'h-full'}>{cardShell}</div>
      ) : (
        <motion.div
          style={{
            y,
            clipPath,
            opacity,
            willChange: 'transform, clip-path, opacity',
          }}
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
  const modalRef = useRef(null);
  const closeBtnRef = useRef(null);
  const lastTriggerRef = useRef(null);
  const pushedHistoryRef = useRef(false);
  const isOpenRef = useRef(false);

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
    <LayoutGroup id="selected-work">
      {/* Featured: 3 large cards alternating left and right on desktop */}
      <div className="space-y-10 md:space-y-14">
        {featuredProjects.map((project, idx) => (
          <div key={project.id} className="grid grid-cols-1 md:grid-cols-12">
            <WorkCard
              project={project}
              featured
              featuredIndex={idx}
              isHiddenForModal={selectedProject?.id === project.id}
              reducedMotion={reducedMotion}
              onOpen={openModal}
            />
          </div>
        ))}
      </div>

      {/* Other three: smaller 3-card row (1 column on phones) */}
      {otherProjects.length > 0 && (
        <div className="mt-14 md:mt-16 pt-10 md:pt-12 border-t border-line/60">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {otherProjects.map((project) => (
              <WorkCard
                key={project.id}
                project={project}
                featured={false}
                featuredIndex={0}
                isHiddenForModal={selectedProject?.id === project.id}
                reducedMotion={reducedMotion}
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

            {/* Expanding Case Card */}
            <motion.div
              ref={modalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`work-case-title-${selectedProject.id}`}
              layoutId={reducedMotion ? undefined : `work-card-${selectedProject.id}`}
              initial={reducedMotion ? { opacity: 0 } : undefined}
              animate={reducedMotion ? { opacity: 1 } : undefined}
              exit={reducedMotion ? { opacity: 0 } : undefined}
              transition={{
                duration: reducedMotion ? 0.18 : CASE_DURATION,
                ease: CASE_EASE,
              }}
              className="relative z-10 w-full max-w-[780px] max-h-[88svh] overflow-y-auto bg-surface border border-line rounded-none p-5 sm:p-8 md:p-10"
            >
              {/* Top Bar: number + close button */}
              <div className="flex items-start justify-between gap-4 pb-6 border-b border-line">
                <div className="flex items-center gap-3 flex-wrap min-w-0">
                  <span className="font-mono text-xs text-accent tabular-nums">
                    {selectedProject.number}
                  </span>
                  {selectedProject.status && (
                    <EditableField
                      value={selectedProject.status}
                      className="text-[11px] uppercase tracking-wider font-mono text-muted border border-line px-2 py-0.5 rounded-none"
                    />
                  )}
                </div>

                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={() => closeModal(false)}
                  aria-label="Close project case view"
                  className="min-h-[44px] px-3.5 py-2 border border-line text-muted hover:text-accent hover:border-accent bg-transparent font-mono text-[11px] uppercase tracking-wider rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer shrink-0"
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
                  <div className="pt-5 border-t border-line/60">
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
                  <div className="pt-5 border-t border-line/60">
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
                  <div className="pt-5 border-t border-line/60">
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
                  <div className="pt-5 border-t border-line/60">
                    <h3 className="font-mono text-xs text-muted uppercase tracking-wider mb-2.5">
                      Stack
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedProject.stack.map((tech) => (
                        <span
                          key={tech}
                          className="font-mono text-xs px-2.5 py-1 bg-bg/60 border border-line text-text rounded-none"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedProject.links && selectedProject.links.length > 0 && (
                  <div className="pt-5 border-t border-line/60">
                    <h3 className="font-mono text-xs text-muted uppercase tracking-wider mb-2">
                      Links
                    </h3>
                    <div className="flex flex-wrap items-center gap-4">
                      {selectedProject.links.map((link) => {
                        const isEditableLink = link.href.startsWith('[EDIT');
                        return isEditableLink ? (
                          <span
                            key={link.label}
                            className="inline-flex items-center gap-1 font-mono text-xs px-2 py-0.5 border border-dashed border-silver text-silver bg-white/[0.06] rounded-none"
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
    </LayoutGroup>
  );
}
