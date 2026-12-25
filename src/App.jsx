import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import CornerMark from './components/CornerMark';
import IntroLoader from './components/IntroLoader';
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
    return { loaderActive: false, splitStarted: false, revealContent: true, skipped: false };
  }

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) {
    return { loaderActive: false, splitStarted: false, revealContent: true, skipped: false };
  }

  const params = new URLSearchParams(window.location.search);
  const forceIntro = params.get('intro') === '1';
  const hasHash = Boolean(window.location.hash);
  const onPhotography = window.location.pathname === '/photography';

  if (onPhotography) {
    writeIntroSeen();
    return { loaderActive: false, splitStarted: false, revealContent: true, skipped: false };
  }

  if (hasHash) {
    writeIntroSeen();
    return { loaderActive: false, splitStarted: false, revealContent: true, skipped: false };
  }

  if (!forceIntro && readIntroSeen()) {
    return { loaderActive: false, splitStarted: false, revealContent: true, skipped: false };
  }

  return { loaderActive: true, splitStarted: false, revealContent: false, skipped: false };
}

function ScrollHandler() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const element = document.querySelector(hash);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
        return;
      }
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
  const heroImgRef = useRef(null);

  const handleSplitStart = useCallback(() => {
    setIntroState((prev) => (prev.splitStarted ? prev : { ...prev, splitStarted: true }));
  }, []);

  const handleStartContentReveal = useCallback(() => {
    setIntroState((prev) => (prev.revealContent ? prev : { ...prev, revealContent: true }));
  }, []);

  const handleIntroComplete = useCallback(() => {
    writeIntroSeen();
    setIntroState({ loaderActive: false, splitStarted: true, revealContent: true, skipped: false });
  }, []);

  const handleIntroSkip = useCallback(() => {
    writeIntroSeen();
    setIntroState({ loaderActive: false, splitStarted: true, revealContent: true, skipped: true });
  }, []);

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col font-sans selection:bg-accent selection:text-bg">
      <ScrollHandler />
      {introState.loaderActive && (
        <IntroLoader
          targetRef={heroHeadingRef}
          word1Ref={heroWord1Ref}
          word2Ref={heroWord2Ref}
          heroImgRef={heroImgRef}
          onSplitStart={handleSplitStart}
          onStartContentReveal={handleStartContentReveal}
          onComplete={handleIntroComplete}
          onSkip={handleIntroSkip}
        />
      )}
      <CornerMark
        heroRef={heroHeadingRef}
        heroWord1Ref={heroWord1Ref}
        heroWord2Ref={heroWord2Ref}
        introActive={introState.loaderActive}
        onHeroHiddenChange={setHeroHiddenByMark}
      />
      <Navbar
        revealContent={introState.revealContent}
        introSkipped={introState.skipped}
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
                heroImgRef={heroImgRef}
                introActive={introState.loaderActive}
                splitStarted={introState.splitStarted}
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
  );
}
