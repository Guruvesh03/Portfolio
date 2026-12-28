import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'portfolio_theme';
const ANCHOR_IDS = ['hero', 'about', 'work', 'stack', 'pause', 'field-notes', 'contact', 'footer'];

const ThemeContext = createContext({
  mode: 'light',
  toggleMode: () => {},
  setMode: () => {},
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
    // Fallback to nearest section heading below probe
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

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(readInitialMode);
  const pendingAnchorRef = useRef(null);

  const applyMode = useCallback((nextMode) => {
    const valid = nextMode === 'dark' ? 'dark' : 'light';
    if (valid === mode) return;

    // Capture current visible section BEFORE Dusk bands mount/unmount
    if (window.scrollY > 40) {
      pendingAnchorRef.current = captureAnchor();
    } else {
      pendingAnchorRef.current = null;
    }

    try {
      localStorage.setItem(STORAGE_KEY, valid);
    } catch {
      // Ignore storage access errors (private browsing / restricted storage)
    }

    document.documentElement.setAttribute('data-theme-mode', valid);
    setModeState(valid);
  }, [mode]);

  const toggleMode = useCallback(() => {
    applyMode(mode === 'light' ? 'dark' : 'light');
  }, [mode, applyMode]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme-mode', mode);
  }, [mode]);

  // Restore reader to exact same section & trigger Framer Motion/scroll recalculation after toggle
  useLayoutEffect(() => {
    const anchor = pendingAnchorRef.current;
    if (!anchor) {
      // Still nudge layout listeners so scroll-linked progress updates when dusk bands toggle
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event('resize'));
        window.dispatchEvent(new Event('scroll'));
      });
      return;
    }

    const restore = () => {
      const el = document.getElementById(anchor.id);
      if (el) {
        const rect = el.getBoundingClientRect();
        const targetScroll = Math.max(0, window.scrollY + (rect.top - anchor.offsetTop));
        window.scrollTo({ top: targetScroll, behavior: 'auto' });
      }
      window.dispatchEvent(new Event('resize'));
      window.dispatchEvent(new Event('scroll'));
    };

    restore();
    const raf1 = requestAnimationFrame(() => {
      restore();
      pendingAnchorRef.current = null;
    });

    return () => cancelAnimationFrame(raf1);
  }, [mode]);

  return (
    <ThemeContext.Provider value={{ mode, toggleMode, setMode: applyMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
