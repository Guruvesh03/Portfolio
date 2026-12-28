import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import UnifiedNav from './components/UnifiedNav';
import IntroLoader from './components/IntroLoader';
import AmbientBackground from './components/AmbientBackground';
import { ThemeProvider } from './context/ThemeContext';
import Home from './pages/Home';
import Photography from './pages/Photography';

const INTRO_STORAGE_KEY = 'portfolio_intro_seen';

function readIntroSeen() {
  try {
    return sessionStorage.getItem(INTRO_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeIntroSeen() {
  try {
    sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
  } catch {
    // Ignore storage access errors (private browsing / restricted storage)
  }
}

function getInitialIntroState() {
  if (typeof window === 'undefined') {
    return { loaderActive: false, revealContent: true, skipped: false };
  }

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) {
    return { loaderActive: false, revealContent: true, skipped: false };
  }

  const params = new URLSearchParams(window.location.search);
  const forceIntro = params.get('intro') === '1';
  const hasHash = Boolean(window.location.hash);
  const onPhotography = window.location.pathname === '/photography';

  if (onPhotography) {
    writeIntroSeen();
    return { loaderActive: false, revealContent: true, skipped: false };
  }

  if (hasHash) {
    writeIntroSeen();
    return { loaderActive: false, revealContent: true, skipped: false };
  }

  if (!forceIntro && readIntroSeen()) {
    return { loaderActive: false, revealContent: true, skipped: false };
  }

  return { loaderActive: true, revealContent: false, skipped: false };
}

function ScrollHandler() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      let cancelled = false;
      let timerId = null;

      const scrollToHash = (attemptsLeft) => {
        if (cancelled) return;
        const element = document.querySelector(hash);
        if (element) {
          const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          element.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
          return;
        }
        if (attemptsLeft > 0) {
          timerId = setTimeout(() => scrollToHash(attemptsLeft - 1), 60);
        }
      };

      requestAnimationFrame(() => scrollToHash(6));
      return () => {
        cancelled = true;
        if (timerId !== null) clearTimeout(timerId);
      };
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

export default function App() {
  const [introState, setIntroState] = useState(getInitialIntroState);
  const [heroHiddenByMark, setHeroHiddenByMark] = useState(false);

  const heroHeadingRef = useRef(null);
  const heroWord1Ref = useRef(null);
  const heroWord2Ref = useRef(null);
  const heroBandRef = useRef(null);
  const heroImgRef = useRef(null);

  const handleStartContentReveal = useCallback(() => {
    setIntroState((prev) => (prev.revealContent ? prev : { ...prev, revealContent: true }));
  }, []);

  const handleIntroComplete = useCallback(() => {
    writeIntroSeen();
    setIntroState({ loaderActive: false, revealContent: true, skipped: false });
  }, []);

  const handleIntroSkip = useCallback(() => {
    writeIntroSeen();
    setIntroState({ loaderActive: false, revealContent: true, skipped: true });
  }, []);

  return (
    <ThemeProvider>
    <div className="min-h-screen bg-bg text-text flex flex-col font-sans selection:bg-accent selection:text-bg">
      <AmbientBackground />
      <ScrollHandler />
      {introState.loaderActive && (
        <IntroLoader
          targetRef={heroHeadingRef}
          word1Ref={heroWord1Ref}
          word2Ref={heroWord2Ref}
          heroBandRef={heroBandRef}
          heroImgRef={heroImgRef}
          onStartContentReveal={handleStartContentReveal}
          onComplete={handleIntroComplete}
          onSkip={handleIntroSkip}
        />
      )}
      <UnifiedNav
        heroRef={heroHeadingRef}
        heroWord1Ref={heroWord1Ref}
        heroWord2Ref={heroWord2Ref}
        introActive={introState.loaderActive}
        revealContent={introState.revealContent}
        introSkipped={introState.skipped}
        onHeroHiddenChange={setHeroHiddenByMark}
      />
      <div className="flex-1">
        <Routes>
          <Route
            path="/"
            element={
              <Home
                heroHeadingRef={heroHeadingRef}
                heroWord1Ref={heroWord1Ref}
                heroWord2Ref={heroWord2Ref}
                heroBandRef={heroBandRef}
                heroImgRef={heroImgRef}
                introActive={introState.loaderActive}
                revealContent={introState.revealContent}
                introSkipped={introState.skipped}
                heroHiddenByMark={heroHiddenByMark}
              />
            }
          />
          <Route path="/photography" element={<Photography />} />
        </Routes>
      </div>
    </div>
    </ThemeProvider>
  );
}
