import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import EditableField from './EditableField';
import InkTitle from './InkTitle';

function MaskedRow({ label, value, scrollYProgress, start, end, reducedMotion, borderTop = true }) {
  const y = useTransform(scrollYProgress, [start, end], [14, 0]);
  const opacity = useTransform(scrollYProgress, [start, end], [0, 1]);

  return (
    <div className={`${borderTop ? 'border-t border-line/70 pt-3' : ''} pb-3`}>
      <div className="overflow-hidden">
        {reducedMotion ? (
          <div className="flex flex-col gap-1">
            <span className="font-mono text-[10px] text-muted uppercase tracking-[0.16em]">
              {label}
            </span>
            <EditableField
              as="span"
              value={value}
              className="font-sans text-sm sm:text-[15px] text-text/90 leading-relaxed select-text"
            />
          </div>
        ) : (
          <motion.div
            style={{ y, opacity, willChange: 'transform, opacity' }}
            className="flex flex-col gap-1"
          >
            <span className="font-mono text-[10px] text-muted uppercase tracking-[0.16em]">
              {label}
            </span>
            <EditableField
              as="span"
              value={value}
              className="font-sans text-sm sm:text-[15px] text-text/90 leading-relaxed select-text"
            />
          </motion.div>
        )}
      </div>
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
  const titleProgress = useTransform(scrollYProgress, [0, 0.5], [0, 1]);
  // 2. Hairline draws across
  const lineScaleX = useTransform(scrollYProgress, [0.22, 0.62], [0, 1]);

  // Show only filled fields — never invent text
  const rows = [
    photo.caption ? { key: 'place', label: 'Place', value: photo.caption } : null,
    photo.year ? { key: 'year', label: 'Year', value: photo.year } : null,
    photo.light ? { key: 'light', label: 'Light', value: photo.light } : null,
    photo.story ? { key: 'story', label: 'Story', value: photo.story } : null,
  ].filter(Boolean);

  // 3. Rows rise 14px from a mask, one after another within 0.38 -> 1.0
  const rowWindowStart = 0.38;
  const rowSpan = 0.62;
  const step = rows.length > 0 ? rowSpan / rows.length : rowSpan;

  const isBelow = layout === 'below';
  const belowGridCols =
    rows.length >= 4
      ? 'sm:grid-cols-2 lg:grid-cols-4'
      : rows.length === 3
      ? 'sm:grid-cols-3'
      : 'sm:grid-cols-2';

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
      <div aria-hidden="true" className="relative h-[1px] w-full overflow-hidden mb-3">
        {reducedMotion ? (
          <span className="block w-full h-full bg-muted/45" />
        ) : (
          <motion.span
            className="block w-full h-full bg-muted/45 origin-left"
            style={{ scaleX: lineScaleX, willChange: 'transform' }}
          />
        )}
      </div>

      {/* Metadata rows (only filled fields) */}
      {rows.length > 0 && (
        <div
          className={
            isBelow
              ? `grid grid-cols-1 ${belowGridCols} gap-x-8 gap-y-2`
              : 'flex flex-col'
          }
        >
          {rows.map((row, idx) => {
            const start = Math.min(0.92, rowWindowStart + idx * step * 0.72);
            const end = Math.min(1, start + Math.max(0.22, step * 0.9));
            return (
              <MaskedRow
                key={row.key}
                label={row.label}
                value={row.value}
                scrollYProgress={scrollYProgress}
                start={start}
                end={end}
                reducedMotion={reducedMotion}
                borderTop={!isBelow && idx > 0}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
