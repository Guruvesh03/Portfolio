import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

const STORAGE_KEY = 'portfolio_theme';
const ANCHOR_IDS = ['hero', 'about', 'work', 'stack', 'pause', 'field-notes', 'contact', 'footer'];
const VT_DURATION_MS = 700;
const VT_EASING = 'cubic-bezier(0.65, 0, 0.35, 1)';

const supportsViewTransition = () =>
  typeof document !== 'undefined' && typeof document.startViewTransition === 'function';

const ThemeContext = createContext({
  mode: 'light',
  toggleMode: () => {},
  setMode: () => {},
  supportsVT: false,
});

function readInitialMode() {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme-mode');
    if (attr === 'dark' || attr === 'light') return attr;
  }
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function captureAnchor() {
  const probeY = 120;
  let chosen = null;

  for (const id of ANCHOR_IDS) {
    const el = document.getElementById(id);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.top <= probeY && rect.bottom > probeY) {
      chosen = { id, offsetTop: rect.top };
      break;
    }
  }

  if (!chosen) {
    let bestDist = Infinity;
    for (const id of ANCHOR_IDS) {
      const el = document.getElementById(id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const dist = Math.abs(rect.top - probeY);
      if (dist < bestDist) {
        bestDist = dist;
        chosen = { id, offsetTop: rect.top };
      }
    }
  }

  return chosen;
}

function resolveOrigin(originOrEvent) {
  if (originOrEvent?.currentTarget?.getBoundingClientRect) {
    const rect = originOrEvent.currentTarget.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  if (
    originOrEvent &&
    typeof originOrEvent.x === 'number' &&
    typeof originOrEvent.y === 'number'
  ) {
    return { x: originOrEvent.x, y: originOrEvent.y };
  }
  return { x: window.innerWidth / 2, y: 42 };
}

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(readInitialMode);
  const [supportsVT] = useState(supportsViewTransition);
  const pendingAnchorRef = useRef(null);
  const isTransitioningRef = useRef(false);

  const restoreScrollAndRecalc = useCallback(() => {
    const anchor = pendingAnchorRef.current;
    if (anchor) {
      const el = document.getElementById(anchor.id);
      if (el) {
        const rect = el.getBoundingClientRect();
        const targetScroll = Math.max(0, window.scrollY + (rect.top - anchor.offsetTop));
        window.scrollTo({ top: targetScroll, behavior: 'auto' });
      }
    }
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('scroll'));
  }, []);

  const applyMode = useCallback(
    (nextMode, originOrEvent) => {
      const valid = nextMode === 'dark' ? 'dark' : 'light';
      if (valid === mode || isTransitioningRef.current) return;

      const commitTheme = () => {
        if (window.scrollY > 40) {
          pendingAnchorRef.current = captureAnchor();
        } else {
          pendingAnchorRef.current = null;
        }

        try {
          localStorage.setItem(STORAGE_KEY, valid);
        } catch {
          // Ignore storage access errors
        }

        document.documentElement.setAttribute('data-theme-mode', valid);
        setModeState(valid);
      };

      const reducedMotion = Boolean(
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      );

      // Reduced motion: switch instantly with zero transition
      if (reducedMotion) {
        document.documentElement.classList.add('theme-vt-active');
        flushSync(commitTheme);
        restoreScrollAndRecalc();
        pendingAnchorRef.current = null;
        requestAnimationFrame(() => {
          document.documentElement.classList.remove('theme-vt-active');
        });
        return;
      }

      // Unsupported browser: keep existing CSS crossfade
      if (!supportsViewTransition()) {
        commitTheme();
        return;
      }

      // Supported browser: circular View Transition expanding from the clicked sun/moon button
      isTransitioningRef.current = true;
      const { x, y } = resolveOrigin(originOrEvent);
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      document.documentElement.classList.add('theme-vt-active');

      let transition;
      try {
        transition = document.startViewTransition(() => {
          flushSync(() => {
            commitTheme();
          });
          // Keep scroll anchor exact right inside the new snapshot
          restoreScrollAndRecalc();
        });
      } catch {
        document.documentElement.classList.remove('theme-vt-active');
        isTransitioningRef.current = false;
        commitTheme();
        return;
      }

      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: VT_DURATION_MS,
              easing: VT_EASING,
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {});

      transition.finished
        .catch(() => {})
        .finally(() => {
          document.documentElement.classList.remove('theme-vt-active');
          isTransitioningRef.current = false;
          pendingAnchorRef.current = null;
          restoreScrollAndRecalc();
          requestAnimationFrame(() => restoreScrollAndRecalc());
        });
    },
    [mode, restoreScrollAndRecalc]
  );

  const toggleMode = useCallback(
    (originOrEvent) => {
      applyMode(mode === 'light' ? 'dark' : 'light', originOrEvent);
    },
    [mode, applyMode]
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme-mode', mode);
  }, [mode]);

  // Restore reader to exact same section & trigger Framer Motion recalculation after non-VT toggles
  useLayoutEffect(() => {
    if (isTransitioningRef.current) return;
    const anchor = pendingAnchorRef.current;
    if (!anchor) {
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event('resize'));
        window.dispatchEvent(new Event('scroll'));
      });
      return;
    }

    restoreScrollAndRecalc();
    const raf1 = requestAnimationFrame(() => {
      restoreScrollAndRecalc();
      pendingAnchorRef.current = null;
    });

    return () => cancelAnimationFrame(raf1);
  }, [mode, restoreScrollAndRecalc]);

  return (
    <ThemeContext.Provider value={{ mode, toggleMode, setMode: applyMode, supportsVT }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
