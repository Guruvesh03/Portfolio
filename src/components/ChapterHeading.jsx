import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';

export default function ChapterHeading({ from, to, label, className = '' }) {
  const containerRef = useRef(null);
  const reducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 85%', 'start 60%'],
  });

  const rollY = useTransform(scrollYProgress, [0, 1], ['0%', '-50%']);
  const lineScaleX = useTransform(scrollYProgress, [0, 1], [0, 1]);

  const fromStr = String(from).padStart(2, '0');
  const toStr = String(to).padStart(2, '0');
  const digitCount = Math.max(fromStr.length, toStr.length);
  const fromDigits = fromStr.padStart(digitCount, '0').split('');
  const toDigits = toStr.padStart(digitCount, '0').split('');

  return (
    <div
      ref={containerRef}
      className={`flex items-center gap-3 w-full ${className}`}
    >
      <h2 className="font-mono text-xs text-muted uppercase tracking-widest font-normal shrink-0 flex items-center">
        {/* Screen readers announce only the final number and title once */}
        <span className="sr-only">{`${toStr} // ${label}`}</span>

        <span aria-hidden="true" className="inline-flex items-center">
          <span
            className="inline-flex items-start tabular-nums"
            style={{ height: '1.15em', lineHeight: '1.15em' }}
          >
            {toDigits.map((targetDigit, i) => {
              const prevDigit = fromDigits[i];
              const changed = prevDigit !== targetDigit;

              if (reducedMotion || !changed) {
                return (
                  <span
                    key={i}
                    className="inline-block"
                    style={{ height: '1.15em', lineHeight: '1.15em' }}
                  >
                    {targetDigit}
                  </span>
                );
              }

              return (
                <span
                  key={i}
                  className="inline-block overflow-hidden"
                  style={{ height: '1.15em', lineHeight: '1.15em' }}
                >
                  <motion.span
                    className="flex flex-col"
                    style={{ y: rollY, willChange: 'transform' }}
                  >
                    <span
                      className="block"
                      style={{ height: '1.15em', lineHeight: '1.15em' }}
                    >
                      {prevDigit}
                    </span>
                    <span
                      className="block"
                      style={{ height: '1.15em', lineHeight: '1.15em' }}
                    >
                      {targetDigit}
                    </span>
                  </motion.span>
                </span>
              );
            })}
          </span>
          <span className="ml-1.5" style={{ lineHeight: '1.15em' }}>
            {`// ${label}`}
          </span>
        </span>
      </h2>

      {/* Muted 1px hairline drawing left-to-right (shortened below 640px) */}
      <span
        aria-hidden="true"
        className="relative h-[1px] flex-1 max-w-[72px] sm:max-w-none overflow-hidden"
      >
        {reducedMotion ? (
          <span className="block w-full h-full bg-muted/35" />
        ) : (
          <motion.span
            className="block w-full h-full bg-muted/35 origin-left"
            style={{ scaleX: lineScaleX, willChange: 'transform' }}
          />
        )}
      </span>
    </div>
  );
}
