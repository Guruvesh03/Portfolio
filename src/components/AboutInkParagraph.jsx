import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { MARKER_PATH, STROKE_COLOR, measurePhraseRects } from './MarkerHighlight';

function InkWord({ word, index, total, progress }) {
  const start = (index / total) * 0.72;
  const end = Math.min(0.86, start + 0.14);
  const opacity = useTransform(progress, [start, end], [0.4, 1]);

  return (
    <motion.span style={{ opacity }} className="inline">
      {word}
    </motion.span>
  );
}

export default function AboutInkParagraph({ text, phrases = [], className = '' }) {
  const containerRef = useRef(null);
  const phraseRefs = useRef([]);
  const strokeElsRef = useRef([]);
  const reducedMotion = useReducedMotion();
  const [phraseRects, setPhraseRects] = useState([]);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 80%', 'end 65%'],
  });

  // Tokenize text into words & map each requested phrase to exact word ranges
  const { words, segments, phraseWindows } = useMemo(() => {
    const rawWords = text.split(' ');
    const wordPositions = [];
    let pos = 0;
    for (let i = 0; i < rawWords.length; i++) {
      wordPositions.push({ word: rawWords[i], start: pos, end: pos + rawWords[i].length, index: i });
      pos += rawWords[i].length + 1;
    }

    const found = phrases
      .map((phrase) => {
        const startChar = text.indexOf(phrase);
        if (startChar === -1) return null;
        const endChar = startChar + phrase.length;
        const matching = wordPositions.filter((wp) => wp.end > startChar && wp.start < endChar);
        if (matching.length === 0) return null;
        const firstIdx = matching[0].index;
        const lastIdx = matching[matching.length - 1].index;
        const wordBrightAt = Math.min(0.86, (lastIdx / rawWords.length) * 0.72 + 0.14);
        return {
          phrase,
          firstIdx,
          lastIdx,
          strokeStart: Math.min(0.95, wordBrightAt + 0.01),
          strokeEnd: Math.min(1, wordBrightAt + 0.15),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.firstIdx - b.firstIdx);

    const builtSegments = [];
    let cursor = 0;
    found.forEach((pf, pIndex) => {
      if (pf.firstIdx > cursor) {
        builtSegments.push({ type: 'plain', words: wordPositions.slice(cursor, pf.firstIdx) });
      }
      builtSegments.push({
        type: 'phrase',
        pIndex,
        words: wordPositions.slice(pf.firstIdx, pf.lastIdx + 1),
      });
      cursor = pf.lastIdx + 1;
    });
    if (cursor < wordPositions.length) {
      builtSegments.push({ type: 'plain', words: wordPositions.slice(cursor) });
    }

    return { words: wordPositions, segments: builtSegments, phraseWindows: found };
  }, [text, phrases]);

  const paintAllStrokes = useCallback(
    (progress) => {
      const clamped = Math.min(1, Math.max(0, progress));
      phraseWindows.forEach((pw, pIndex) => {
        const els = strokeElsRef.current[pIndex] || [];
        const count = els.length;
        if (count === 0) return;

        const denom = Math.max(0.001, pw.strokeEnd - pw.strokeStart);
        const phraseP = Math.min(1, Math.max(0, (clamped - pw.strokeStart) / denom));

        for (let i = 0; i < count; i++) {
          const el = els[i];
          if (!el) continue;
          const sliceStart = i / count;
          const lineP = Math.min(1, Math.max(0, (phraseP - sliceStart) * count));
          el.style.clipPath = `inset(0 ${(1 - lineP) * 100}% 0 0)`;
        }
      });
    },
    [phraseWindows]
  );

  useLayoutEffect(() => {
    const containerEl = containerRef.current;
    if (!containerEl) return;

    const remeasure = () => {
      const next = phraseWindows.map((_, pIndex) => {
        const el = phraseRefs.current[pIndex];
        return el ? measurePhraseRects(el, containerEl) : [];
      });
      setPhraseRects(next);
    };

    remeasure();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(remeasure) : null;
    ro?.observe(containerEl);
    window.addEventListener('resize', remeasure);
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(remeasure);
    }

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', remeasure);
    };
  }, [phraseWindows]);

  useLayoutEffect(() => {
    paintAllStrokes(reducedMotion ? 1 : scrollYProgress.get());
  }, [phraseRects, reducedMotion, scrollYProgress, paintAllStrokes]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (!reducedMotion) {
      paintAllStrokes(latest);
    }
  });

  const ruleScaleY = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <div ref={containerRef} className="relative pl-4 sm:pl-5 select-text">
      {/* 2px accent reading-guide rule growing downward in step with the words */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-1 bottom-1 w-[2px] bg-line/40"
      >
        {reducedMotion ? (
          <span className="block w-full h-full bg-accent" />
        ) : (
          <motion.span
            className="block w-full h-full bg-accent origin-top"
            style={{ scaleY: ruleScaleY, willChange: 'transform' }}
          />
        )}
      </span>

      {/* Hand-drawn uneven muted-green SVG strokes strictly behind real text */}
      {phraseRects.map((rects, pIndex) =>
        rects.map((rect, rIndex) => (
          <span
            key={`${pIndex}-${rIndex}`}
            ref={(el) => {
              if (!strokeElsRef.current[pIndex]) strokeElsRef.current[pIndex] = [];
              strokeElsRef.current[pIndex][rIndex] = el;
            }}
            aria-hidden="true"
            className="absolute pointer-events-none z-0 block"
            style={{
              left: `${rect.left}px`,
              top: `${rect.top}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
              clipPath: reducedMotion ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)',
              willChange: 'clip-path',
            }}
          >
            <svg
              viewBox="0 0 100 24"
              preserveAspectRatio="none"
              className="block w-full h-full"
            >
              <path d={MARKER_PATH} fill={STROKE_COLOR} />
            </svg>
          </span>
        ))
      )}

      <p className={`relative z-10 select-text ${className}`}>
        {/* Single normal sentence flow for screen readers */}
        <span className="sr-only">{text}</span>

        <span aria-hidden="true">
          {segments.map((seg, sIdx) => {
            const renderWords = seg.words.map((wp, wi) => (
              <React.Fragment key={wp.index}>
                {reducedMotion ? (
                  wp.word
                ) : (
                  <InkWord
                    word={wp.word}
                    index={wp.index}
                    total={words.length}
                    progress={scrollYProgress}
                  />
                )}
                {wp.index < words.length - 1 ? ' ' : null}
              </React.Fragment>
            ));

            if (seg.type === 'phrase') {
              return (
                <span
                  key={`phrase-${seg.pIndex}`}
                  ref={(el) => {
                    phraseRefs.current[seg.pIndex] = el;
                  }}
                >
                  {renderWords}
                </span>
              );
            }

            return <React.Fragment key={`plain-${sIdx}`}>{renderWords}</React.Fragment>;
          })}
        </span>
      </p>
    </div>
  );
}
