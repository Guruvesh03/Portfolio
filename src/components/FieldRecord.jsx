import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import EditableField from './EditableField';
import InkTitle from './InkTitle';

function MaskedBlock({ children, scrollYProgress, start, end, reducedMotion, className = '' }) {
  const y = useTransform(scrollYProgress, [start, end], [14, 0]);
  const opacity = useTransform(scrollYProgress, [start, end], [0, 1]);

  return (
    <div className={`overflow-hidden ${className}`}>
      {reducedMotion ? (
        <div>{children}</div>
      ) : (
        <motion.div style={{ y, opacity, willChange: 'transform, opacity' }}>
          {children}
        </motion.div>
      )}
    </div>
  );
}

export default function FieldRecord({ photo, layout = 'side', className = '' }) {
  const recordRef = useRef(null);
  const reducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: recordRef,
    offset: ['start 85%', 'start 50%'],
  });

  // 1. Title inks in left to right (first half of 85% -> 50%)
  const titleProgress = useTransform(scrollYProgress, [0, 0.45], [0, 1]);
  // 2. Hairline draws across
  const lineScaleX = useTransform(scrollYProgress, [0.18, 0.52], [0, 1]);

  const placeAndYear = [photo.caption, photo.year].filter(Boolean).join(' · ');

  // Strict display order: title, place and year, story, light, "Look closer"
  const sections = [
    placeAndYear ? { key: 'meta', type: 'meta', value: placeAndYear } : null,
    photo.story ? { key: 'story', type: 'story', value: photo.story } : null,
    photo.light ? { key: 'light', type: 'field', label: 'Light', value: photo.light } : null,
    photo.lookCloser
      ? { key: 'lookCloser', type: 'field', label: 'Look closer', value: photo.lookCloser }
      : null,
  ].filter(Boolean);

  const rowWindowStart = 0.28;
  const rowSpan = 0.72;
  const step = sections.length > 0 ? rowSpan / sections.length : rowSpan;

  const isBelow = layout === 'below';

  return (
    <div ref={recordRef} className={`w-full select-text ${className}`}>
      {/* Number + Title */}
      <div className="mb-4">
        <span className="font-mono text-xs text-accent tabular-nums block mb-2">
          {photo.id}
        </span>
        <InkTitle
          progress={titleProgress}
          className={`font-serif font-normal leading-[1.08] tracking-tight ${
            isBelow ? 'text-2xl sm:text-3xl md:text-[2.2rem]' : 'text-2xl sm:text-3xl md:text-[2.4rem]'
          }`}
        >
          {photo.title}
        </InkTitle>
      </div>

      {/* Drawing 1px hairline */}
      <div aria-hidden="true" className="relative h-[1px] w-full overflow-hidden mb-4">
        {reducedMotion ? (
          <span className="block w-full h-full bg-muted/45" />
        ) : (
          <motion.span
            className="block w-full h-full bg-muted/45 origin-left"
            style={{ scaleX: lineScaleX, willChange: 'transform' }}
          />
        )}
      </div>

      {/* Ordered record sections (empty fields omitted) */}
      {isBelow ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-10 gap-y-4 items-start">
          {/* Left column: place/year + story (max ~60ch) */}
          <div className="lg:col-span-7 space-y-4 min-w-0">
            {sections
              .filter((s) => s.type === 'meta' || s.type === 'story')
              .map((sec) => {
                const idx = sections.indexOf(sec);
                const start = Math.min(0.88, rowWindowStart + idx * step * 0.72);
                const end = Math.min(1, start + Math.max(0.2, step * 0.9));

                return (
                  <MaskedBlock
                    key={sec.key}
                    scrollYProgress={scrollYProgress}
                    start={start}
                    end={end}
                    reducedMotion={reducedMotion}
                  >
                    {sec.type === 'meta' ? (
                      <p className="font-mono text-xs text-muted tracking-wider">
                        <EditableField value={sec.value} />
                      </p>
                    ) : (
                      <p className="font-sans text-[15px] sm:text-base text-text/90 leading-relaxed font-light max-w-[60ch]">
                        {sec.value}
                      </p>
                    )}
                  </MaskedBlock>
                );
              })}
          </div>

          {/* Right column: light + look closer */}
          <div className="lg:col-span-5 flex flex-col min-w-0">
            {sections
              .filter((s) => s.type === 'field')
              .map((sec, fIdx) => {
                const idx = sections.indexOf(sec);
                const start = Math.min(0.88, rowWindowStart + idx * step * 0.72);
                const end = Math.min(1, start + Math.max(0.2, step * 0.9));

                return (
                  <div
                    key={sec.key}
                    className={`${fIdx > 0 ? 'border-t border-line/70 pt-3' : 'lg:pt-0 pt-3 border-t border-line/70 lg:border-t-0'} pb-3`}
                  >
                    <MaskedBlock
                      scrollYProgress={scrollYProgress}
                      start={start}
                      end={end}
                      reducedMotion={reducedMotion}
                    >
                      <span className="font-mono text-[10px] text-muted uppercase tracking-[0.16em] block mb-1">
                        {sec.label}
                      </span>
                      <p className="font-sans text-sm sm:text-[15px] text-text/85 leading-relaxed font-light max-w-[60ch]">
                        {sec.value}
                      </p>
                    </MaskedBlock>
                  </div>
                );
              })}
          </div>
        </div>
      ) : (
        <div className="flex flex-col">
          {sections.map((sec, idx) => {
            const start = Math.min(0.88, rowWindowStart + idx * step * 0.72);
            const end = Math.min(1, start + Math.max(0.2, step * 0.9));

            return (
              <div
                key={sec.key}
                className={`${idx > 0 ? 'border-t border-line/70 pt-3.5' : ''} pb-3.5`}
              >
                <MaskedBlock
                  scrollYProgress={scrollYProgress}
                  start={start}
                  end={end}
                  reducedMotion={reducedMotion}
                >
                  {sec.type === 'meta' ? (
                    <p className="font-mono text-xs text-muted tracking-wider">
                      <EditableField value={sec.value} />
                    </p>
                  ) : sec.type === 'story' ? (
                    <p className="font-sans text-[15px] sm:text-base text-text/90 leading-relaxed font-light max-w-[60ch]">
                      {sec.value}
                    </p>
                  ) : (
                    <>
                      <span className="font-mono text-[10px] text-muted uppercase tracking-[0.16em] block mb-1">
                        {sec.label}
                      </span>
                      <p className="font-sans text-sm sm:text-[15px] text-text/85 leading-relaxed font-light max-w-[60ch]">
                        {sec.value}
                      </p>
                    </>
                  )}
                </MaskedBlock>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
