import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';

const TRAVEL_DISTANCE = 240;
const DESKTOP_BREAKPOINT = 768;
const SPRING_CONFIG = { stiffness: 300, damping: 30, mass: 0.45 };
const HIGHLIGHT_EASE = [0.2, 0.7, 0.2, 1];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(start, end, t) {
  return start + (end - start) * t;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function ThemeIcon({ mode }) {
  const maskId = `theme-moon-mask-${useId().replace(/:/g, '')}`;
  const isSun = mode === 'dark';

  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="theme-icon-svg"
      style={{ transform: isSun ? 'rotate(0deg)' : 'rotate(-36deg)' }}
    >
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="24" height="24" fill="white" />
          <circle
            cx="17"
            cy="7"
            r="6.2"
            fill="black"
            className="theme-icon-mask-circle"
            style={{
              transform: isSun ? 'translate(8px, -8px) scale(0)' : 'translate(0px, 0px) scale(1)',
            }}
          />
        </mask>
      </defs>
      <circle
        cx="12"
        cy="12"
        r="7.5"
        fill="currentColor"
        stroke="none"
        mask={`url(#${maskId})`}
        className="theme-icon-core"
        style={{
          transform: isSun ? 'scale(0.56)' : 'scale(1)',
        }}
      />
      <g
        className="theme-icon-rays"
        style={{
          opacity: isSun ? 1 : 0,
          transform: isSun ? 'scale(1) rotate(0deg)' : 'scale(0.4) rotate(45deg)',
        }}
      >
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </g>
    </svg>
  );
}

export default function UnifiedNav({
  heroRef,
  heroWord1Ref,
  heroWord2Ref,
  introActive = false,
  revealContent = true,
  introSkipped = false,
  onHeroHiddenChange,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const isPhotography = location.pathname === '/photography';
  const reducedMotion = useReducedMotion();
  const { mode, toggleMode } = useTheme();
  const toggleLabel = mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= DESKTOP_BREAKPOINT : true
  );
  const [resumeAvailable, setResumeAvailable] = useState(true);
  const [activeSection, setActiveSection] = useState(isPhotography ? 'photography' : null);
  const [navTheme, setNavTheme] = useState('dark');
  const [menuOpen, setMenuOpen] = useState(false);
  const [nameInteractive, setNameInteractive] = useState(isPhotography);
  const [travelFontSize, setTravelFontSize] = useState(96);

  const navPillRef = useRef(null);
  const slotWrapRef = useRef(null);
  const slotContentRef = useRef(null);
  const desktopNameBtnRef = useRef(null);
  const desktopNameTextRef = useRef(null);
  const menuBtnRef = useRef(null);
  const menuPanelRef = useRef(null);
  const firstMenuLinkRef = useRef(null);
  const heroHiddenRef = useRef(false);
  const lastActiveRef = useRef('work');
  const metricsRef = useRef(null);

  // Target progress driven directly by scroll (0 = hero, 1 = docked in pill name slot)
  const rawProgress = useMotionValue(isPhotography ? 1 : 0);
  const smoothProgress = useSpring(rawProgress, SPRING_CONFIG);

  // GPU-only MotionValues updated without React re-renders
  const travelX = useMotionValue(0);
  const travelY = useMotionValue(0);
  const travelScale = useMotionValue(1);
  const travelOpacity = useMotionValue(0);
  const slotNameOpacity = useMotionValue(isPhotography ? 1 : 0);
  const slotWidth = useMotionValue(0);
  const slotOpacity = useMotionValue(isPhotography ? 1 : 0);

  // Track >= 768px breakpoint cleanly and close mobile menu when resizing to desktop
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${DESKTOP_BREAKPOINT}px)`);
    const update = () => {
      setIsDesktop(mq.matches);
      if (mq.matches) setMenuOpen(false);
    };
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Track active [data-bg-zone] behind the pill (reversible) and sync <meta name="theme-color">
  useEffect(() => {
    const syncThemeColor = (theme) => {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', theme === 'paper' ? '#FFFFFF' : '#0A0D0C');
      }
    };

    if (isPhotography || introActive) {
      setNavTheme('dark');
      syncThemeColor('dark');
      return;
    }

    const detectTheme = () => {
      const probeY = window.innerHeight * 0.45;
      const zones = document.querySelectorAll('main [data-bg-zone]');
      let found = 'dark';

      for (let i = 0; i < zones.length; i++) {
        const rect = zones[i].getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom > probeY) {
          found = zones[i].getAttribute('data-bg-zone') === 'paper' ? 'paper' : 'dark';
          break;
        }
      }

      setNavTheme((prev) => {
        if (prev !== found) syncThemeColor(found);
        return prev === found ? prev : found;
      });
      syncThemeColor(found);
    };

    let rafId = null;
    const schedule = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(() => {
          rafId = null;
          detectTheme();
        });
      }
    };

    detectTheme();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [isPhotography, introActive, location.pathname, mode]);

  // Verify /resume.pdf actually exists (hide Resume link if missing or SPA HTML fallback)
  useEffect(() => {
    let active = true;
    fetch('/resume.pdf', { method: 'HEAD' })
      .then((res) => {
        if (!active) return;
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        const isValid = res.ok && !ct.includes('text/html');
        setResumeAvailable(isValid);
      })
      .catch(() => {
        if (active) setResumeAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  // Body scroll lock, Escape close, focus trap, and focus restore for mobile menu
  useEffect(() => {
    if (!menuOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = setTimeout(() => {
      firstMenuLinkRef.current?.focus({ preventScroll: true });
    }, 30);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenuOpen(false);
        requestAnimationFrame(() => menuBtnRef.current?.focus({ preventScroll: true }));
        return;
      }

      if (e.key === 'Tab') {
        const panel = menuPanelRef.current;
        const toggle = menuBtnRef.current;
        const inside = panel
          ? Array.from(
              panel.querySelectorAll(
                'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
              )
            )
          : [];
        const focusables = toggle ? [toggle, ...inside] : inside;
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !focusables.includes(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !focusables.includes(document.activeElement)) {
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
  }, [menuOpen]);

  const updateHeroHidden = useCallback(
    (hidden) => {
      const heroEl = heroRef?.current;
      if (heroEl && !introActive) {
        heroEl.style.opacity = hidden ? '0' : '1';
      }
      if (heroHiddenRef.current !== hidden) {
        heroHiddenRef.current = hidden;
        onHeroHiddenChange?.(hidden);
      }
    },
    [heroRef, introActive, onHeroHiddenChange]
  );

  // Apply smoothed travel progress straight to DOM MotionValues
  const applyRef = useRef(() => {});
  useEffect(() => {
    const apply = (p) => {
      const m = metricsRef.current;
      if (!m || isPhotography || introActive || reducedMotion || !isDesktop) return;

      const cp = clamp(p, 0, 1);
      const eased = easeOutCubic(cp);

      if (m.crossfade) {
        slotWidth.set(m.slotFullWidth * eased);
        slotOpacity.set(clamp(cp * 1.35, 0, 1));
        travelOpacity.set(0);
        slotNameOpacity.set(cp);
        updateHeroHidden(false);
        setNameInteractive((prev) => (prev === (cp >= 0.35) ? prev : cp >= 0.35));
        return;
      }

      if (cp <= 0.001) {
        slotWidth.set(0);
        slotOpacity.set(0);
        travelOpacity.set(0);
        slotNameOpacity.set(0);
        updateHeroHidden(false);
        setNameInteractive((prev) => (prev ? false : prev));
        return;
      }

      if (cp >= 0.998) {
        slotWidth.set(m.slotFullWidth);
        slotOpacity.set(1);
        travelOpacity.set(0);
        slotNameOpacity.set(1);
        updateHeroHidden(true);
        setNameInteractive((prev) => (prev ? prev : true));
        return;
      }

      const s = m.startScale * Math.pow(m.endScale / m.startScale, eased);

      slotWidth.set(m.slotFullWidth * eased);
      slotOpacity.set(clamp(cp * 1.35, 0, 1));
      travelX.set(lerp(m.startX, m.endX, eased));
      travelY.set(lerp(m.liveStartY, m.endY, eased));
      travelScale.set(s);
      travelOpacity.set(1);
      slotNameOpacity.set(0);
      updateHeroHidden(true);
      setNameInteractive((prev) => (prev === (cp >= 0.85) ? prev : cp >= 0.85));
    };

    applyRef.current = apply;
    const unsub = smoothProgress.on('change', apply);
    return () => unsub();
  }, [
    smoothProgress,
    isPhotography,
    introActive,
    reducedMotion,
    isDesktop,
    travelX,
    travelY,
    travelScale,
    travelOpacity,
    slotNameOpacity,
    slotWidth,
    slotOpacity,
    updateHeroHidden,
  ]);

  // Measure layout & update hero-name-to-pill progress on scroll/resize
  useEffect(() => {
    if (isPhotography) {
      updateHeroHidden(false);
      metricsRef.current = null;
      rawProgress.jump(1);
      travelOpacity.set(0);
      slotNameOpacity.set(1);
      setNameInteractive(true);
      return;
    }

    if (introActive) {
      const heroEl = heroRef?.current;
      if (heroEl) heroEl.style.opacity = '0';
      metricsRef.current = null;
      rawProgress.jump(0);
      travelOpacity.set(0);
      slotNameOpacity.set(0);
      setNameInteractive(false);
      return;
    }

    if (!isDesktop) {
      metricsRef.current = null;
      rawProgress.jump(0);
      travelOpacity.set(0);
      slotNameOpacity.set(0);
      updateHeroHidden(false);
      setNameInteractive(false);
      return;
    }

    let rafId = null;

    const measure = () => {
      rafId = null;
      const heroEl = heroRef?.current;
      const word1El = heroWord1Ref?.current;
      const word2El = heroWord2Ref?.current;
      const slotBtnEl = desktopNameBtnRef.current;
      const slotTextEl = desktopNameTextRef.current;

      if (!heroEl || !slotBtnEl) {
        updateHeroHidden(false);
        return;
      }

      const heroRect = heroEl.getBoundingClientRect();
      const slotRect = slotBtnEl.getBoundingClientRect();
      const pillRect = navPillRef.current ? navPillRef.current.getBoundingClientRect() : slotRect;
      const navBottom = pillRect.bottom + 8;
      const slotFullWidth = slotContentRef.current ? slotContentRef.current.scrollWidth : 0;

      if (reducedMotion) {
        const scrolledPast = heroRect.bottom <= navBottom;
        metricsRef.current = null;
        travelOpacity.set(0);
        slotWidth.set(scrolledPast ? slotFullWidth : 0);
        slotOpacity.set(scrolledPast ? 1 : 0);
        slotNameOpacity.set(scrolledPast ? 1 : 0);
        updateHeroHidden(false);
        setNameInteractive(scrolledPast);
        return;
      }

      let isWrapped = false;
      if (word1El && word2El) {
        const w1Rect = word1El.getBoundingClientRect();
        const w2Rect = word2El.getBoundingClientRect();
        isWrapped = Math.abs(w2Rect.top - w1Rect.top) > 10;
      }

      if (isWrapped) {
        metricsRef.current = { crossfade: true, slotFullWidth };
        const fadeStart = navBottom + 40;
        const fadeEnd = navBottom - 40;
        const p = clamp((fadeStart - heroRect.top) / (fadeStart - fadeEnd), 0, 1);
        rawProgress.set(p);
        return;
      }

      const triggerTop = navBottom + TRAVEL_DISTANCE;
      const p = clamp((triggerTop - heroRect.top) / TRAVEL_DISTANCE, 0, 1);

      const heroFontSize = parseFloat(window.getComputedStyle(heroEl).fontSize) || 96;
      const pillFontSize = slotTextEl
        ? parseFloat(window.getComputedStyle(slotTextEl).fontSize) || 14
        : 14;

      if (Math.abs(heroFontSize - travelFontSize) > 0.5) {
        setTravelFontSize(heroFontSize);
      }

      // Compute final landing point from the FULLY EXPANDED centred pill geometry
      const currentSlotWidth = slotWrapRef.current
        ? slotWrapRef.current.getBoundingClientRect().width
        : 0;
      const deltaW = slotFullWidth - currentSlotWidth;
      const pillStyle = navPillRef.current ? window.getComputedStyle(navPillRef.current) : null;
      const pillPadLeft = pillStyle ? parseFloat(pillStyle.paddingLeft) || 4 : 4;
      const pillBorderLeft = pillStyle ? parseFloat(pillStyle.borderLeftWidth) || 1 : 1;
      const btnPadLeft = parseFloat(window.getComputedStyle(slotBtnEl).paddingLeft) || 16;
      const finalPillLeft = pillRect.left - deltaW / 2;
      const endX = finalPillLeft + pillBorderLeft + pillPadLeft + btnPadLeft;
      const textH = slotTextEl ? slotTextEl.getBoundingClientRect().height || 14 : 14;
      const endY = pillRect.top + (pillRect.height - textH) / 2;

      metricsRef.current = {
        crossfade: false,
        slotFullWidth,
        startX: heroRect.left,
        liveStartY: Math.max(navBottom, heroRect.top),
        endX,
        endY,
        startScale: 1,
        endScale: pillFontSize / heroFontSize,
      };

      rawProgress.set(p);
      applyRef.current(smoothProgress.get());
    };

    const schedule = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(measure);
      }
    };

    // Snap immediately on mount/route return so there's zero swoop on mid-page reload
    measure();
    smoothProgress.jump(rawProgress.get());
    applyRef.current(smoothProgress.get());

    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(schedule);
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [
    isPhotography,
    introActive,
    reducedMotion,
    isDesktop,
    resumeAvailable,
    heroRef,
    heroWord1Ref,
    heroWord2Ref,
    rawProgress,
    smoothProgress,
    travelOpacity,
    slotNameOpacity,
    travelFontSize,
    updateHeroHidden,
  ]);

  useEffect(() => {
    return () => {
      const heroEl = heroRef?.current;
      if (heroEl) heroEl.style.opacity = '';
      heroHiddenRef.current = false;
      onHeroHiddenChange?.(false);
    };
  }, [heroRef, onHeroHiddenChange]);

  // Track active section for sliding nav highlight
  useEffect(() => {
    if (isPhotography) {
      setActiveSection('photography');
      return;
    }

    let bottomRafId = null;
    const handleScroll = () => {
      if (bottomRafId !== null) return;
      bottomRafId = requestAnimationFrame(() => {
        bottomRafId = null;
        if (window.scrollY < 100) {
          setActiveSection(null);
          return;
        }
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 60) {
          setActiveSection('contact');
          lastActiveRef.current = 'contact';
        }
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    const sectionIds = ['hero', 'about', 'work', 'stack', 'pause', 'pause-light', 'field-notes', 'contact'];
    const elements = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);

    if (elements.length === 0) {
      return () => {
        if (bottomRafId !== null) cancelAnimationFrame(bottomRafId);
        window.removeEventListener('scroll', handleScroll);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          if (id === 'hero' || id === 'pause' || id === 'pause-light') {
            setActiveSection(null);
          } else if (id === 'about') {
            setActiveSection('about');
            lastActiveRef.current = 'about';
          } else if (id === 'work') {
            setActiveSection('work');
            lastActiveRef.current = 'work';
          } else if (id === 'stack') {
            setActiveSection(lastActiveRef.current || 'work');
          } else if (id === 'field-notes') {
            setActiveSection('photography');
            lastActiveRef.current = 'photography';
          } else if (id === 'contact') {
            setActiveSection('contact');
            lastActiveRef.current = 'contact';
          }
        });
      },
      { rootMargin: '-25% 0px -40% 0px', threshold: 0 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => {
      if (bottomRafId !== null) cancelAnimationFrame(bottomRafId);
      window.removeEventListener('scroll', handleScroll);
      observer.disconnect();
    };
  }, [isPhotography]);

  const handleHomeClick = (e) => {
    if (menuOpen) setMenuOpen(false);
    if (!isPhotography) {
      e.preventDefault();
      window.scrollTo({
        top: 0,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
      if (window.location.hash) {
        window.history.pushState(null, '', '/');
      }
    }
  };

  const handleSectionLink = (e, sectionId, hash) => {
    e.preventDefault();
    if (menuOpen) setMenuOpen(false);
    setActiveSection(sectionId);
    lastActiveRef.current = sectionId;

    if (isPhotography) {
      navigate(`/${hash}`);
      return;
    }

    const target = document.querySelector(hash);
    if (target) {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      window.history.pushState(null, '', hash);
    }
  };

  const handlePhotographyLink = (e) => {
    if (menuOpen) setMenuOpen(false);
    if (isPhotography) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      return;
    }
    handleSectionLink(e, 'photography', '#field-notes');
  };

  const navItems = [
    { id: 'work', label: 'Work', hash: '#work', onClick: (e) => handleSectionLink(e, 'work', '#work') },
    { id: 'about', label: 'About', hash: '#about', onClick: (e) => handleSectionLink(e, 'about', '#about') },
    {
      id: 'photography',
      label: 'Photography',
      hash: '#field-notes',
      to: isPhotography ? '/photography' : undefined,
      onClick: handlePhotographyLink,
    },
  ];

  const highlightTransition = reducedMotion
    ? { duration: 0 }
    : { duration: 0.3, ease: HIGHLIGHT_EASE };
  // Hide floating navbar completely on /photography and inside #field-notes on Home
  const isNavHidden = (isPhotography || activeSection === 'photography') && !menuOpen;

  return (
    <>
      {/* Skip link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-full focus:bg-accent focus:text-bg font-mono text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-text"
      >
        Skip to main content
      </a>

      {/* Unified Floating Centred Pill */}
      <div
        className={`unified-nav-shell ${isNavHidden ? 'nav-hidden' : ''}`}
        data-theme={navTheme}
        aria-hidden={isNavHidden}
      >
        <motion.nav
          ref={navPillRef}
          aria-label="Primary"
          className="unified-nav-pill flex items-center font-sans select-none whitespace-nowrap"
          initial={false}
          animate={{ opacity: revealContent ? 1 : 0 }}
          transition={{
            duration: reducedMotion || introSkipped ? 0 : 0.5,
            ease: HIGHLIGHT_EASE,
          }}
          style={{
            pointerEvents: revealContent ? 'auto' : 'none',
          }}
        >
          {/* Desktop (>= 768px): Collapsible name slot | Work | About | Photography | Resume | Say hello */}
          <div className="hidden md:flex items-center h-full">
            {isPhotography ? (
              <div className="flex items-center h-full shrink-0 whitespace-nowrap">
                <Link
                  ref={desktopNameBtnRef}
                  to="/"
                  onClick={handleHomeClick}
                  aria-label="Guruvesh Bachhav, home"
                  data-cursor="target"
                  className="h-full inline-flex items-center pl-4 pr-3.5 mr-1 rounded-full text-text hover:text-accent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span
                    ref={desktopNameTextRef}
                    className="font-serif font-bold text-[14px] tracking-[-0.03em] leading-none whitespace-nowrap"
                    style={{ fontFamily: 'var(--font-serif)' }}
                  >
                    Guruvesh Bachhav
                  </span>
                </Link>
                <span aria-hidden="true" className="h-4 w-[1px] bg-line mr-1 shrink-0" />
              </div>
            ) : (
              <motion.div
                ref={slotWrapRef}
                style={{ width: slotWidth, opacity: slotOpacity }}
                className="flex items-center h-full overflow-hidden shrink-0"
              >
                <div
                  ref={slotContentRef}
                  className="flex items-center h-full shrink-0 whitespace-nowrap"
                >
                  <button
                    ref={desktopNameBtnRef}
                    type="button"
                    onClick={handleHomeClick}
                    aria-label="Guruvesh Bachhav, scroll to top"
                    data-cursor="target"
                    tabIndex={nameInteractive && !isNavHidden ? 0 : -1}
                    aria-hidden={!nameInteractive || isNavHidden}
                    className={`h-full inline-flex items-center pl-4 pr-3.5 mr-1 rounded-full text-text hover:text-accent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent whitespace-nowrap shrink-0 ${
                      nameInteractive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
                    }`}
                  >
                    <motion.span
                      ref={desktopNameTextRef}
                      className="font-serif font-bold text-[14px] tracking-[-0.03em] leading-none whitespace-nowrap"
                      style={{ fontFamily: 'var(--font-serif)', opacity: slotNameOpacity }}
                    >
                      Guruvesh Bachhav
                    </motion.span>
                  </button>
                  <span aria-hidden="true" className="h-4 w-[1px] bg-line mr-1 shrink-0" />
                </div>
              </motion.div>
            )}

            <div className="flex items-center h-full gap-0.5">
              <LayoutGroup id="unified-nav-desktop">
              {navItems.map((item) => {
                const isActive = activeSection === item.id;
                const href = isPhotography ? `/${item.hash}` : item.hash;
                return (
                  <a
                    key={item.id}
                    href={href}
                    onClick={item.onClick}
                    data-cursor="target"
                    aria-current={isActive ? 'location' : undefined}
                    className={`relative h-full inline-flex items-center justify-center px-3.5 rounded-full text-[13.5px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                      isActive ? 'text-text' : 'text-muted hover:text-text'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-highlight"
                        className="nav-lens absolute inset-0 z-0 pointer-events-none"
                        transition={highlightTransition}
                      />
                    )}
                    <span className="relative z-10 leading-none">{item.label}</span>
                  </a>
                );
              })}

              {resumeAvailable && (
                <a
                  href="/resume.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-cursor="target"
                  className="h-full inline-flex items-center justify-center px-3.5 rounded-full text-[13.5px] text-muted hover:text-text transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="leading-none">Resume</span>
                </a>
              )}

              <a
                href={isPhotography ? '/#contact' : '#contact'}
                onClick={(e) => handleSectionLink(e, 'contact', '#contact')}
                data-cursor="target"
                aria-current={activeSection === 'contact' ? 'location' : undefined}
                className={`relative h-[44px] ml-1 inline-flex items-center justify-center px-4 rounded-full text-[13.5px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  activeSection === 'contact'
                    ? 'text-bg bg-accent'
                    : 'text-accent bg-accent/10 border border-accent/40 hover:bg-accent hover:text-bg'
                }`}
              >
                <span className="relative z-10 leading-none">Say hello</span>
              </a>

              <button
                type="button"
                onClick={toggleMode}
                aria-label={toggleLabel}
                title={toggleLabel}
                data-cursor="target"
                className="min-w-[44px] min-h-[44px] h-[44px] w-[44px] ml-0.5 inline-flex items-center justify-center rounded-full text-muted hover:text-text hover:bg-text/[0.08] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer shrink-0"
              >
                <ThemeIcon mode={mode} />
              </button>
              </LayoutGroup>
            </div>
          </div>

          {/* Mobile (< 768px): GB + Menu button */}
          <div className="flex md:hidden items-center h-full gap-1 pl-1 pr-0.5">
            {isPhotography ? (
              <Link
                to="/"
                onClick={handleHomeClick}
                aria-label="Guruvesh Bachhav, home"
                className="h-full inline-flex items-center justify-center px-3 rounded-full text-text hover:text-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span
                  className="font-serif font-bold text-[15px] tracking-[-0.03em] leading-none"
                  style={{ fontFamily: 'var(--font-serif)' }}
                >
                  GB
                </span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleHomeClick}
                aria-label="Guruvesh Bachhav, scroll to top"
                className="h-full inline-flex items-center justify-center px-3 rounded-full text-text hover:text-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
              >
                <span
                  className="font-serif font-bold text-[15px] tracking-[-0.03em] leading-none"
                  style={{ fontFamily: 'var(--font-serif)' }}
                >
                  GB
                </span>
              </button>
            )}

            <span aria-hidden="true" className="h-4 w-[1px] bg-line shrink-0" />

            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-menu"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="h-[44px] inline-flex items-center gap-2 px-3.5 rounded-full text-[13px] font-medium text-text hover:text-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
            >
              <span className="leading-none">{menuOpen ? 'Close' : 'Menu'}</span>
              <span
                aria-hidden="true"
                className="relative w-3.5 h-3 inline-flex flex-col justify-between shrink-0"
              >
                <span
                  className={`block w-full h-[1.5px] bg-current rounded-full transition-transform duration-200 origin-center ${
                    menuOpen ? 'translate-y-[5.25px] rotate-45' : ''
                  }`}
                />
                <span
                  className={`block w-full h-[1.5px] bg-current rounded-full transition-transform duration-200 origin-center ${
                    menuOpen ? '-translate-y-[5.25px] -rotate-45' : ''
                  }`}
                />
              </span>
            </button>
          </div>
        </motion.nav>
      </div>

      {/* Mobile Menu Overlay + Focus-Trapped Sheet */}
      <AnimatePresence>
        {menuOpen && !isDesktop && (
          <div className="fixed inset-0 z-[49] md:hidden" data-theme={navTheme} role="presentation">
            {/* Outside tap backdrop */}
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.2, ease: HIGHLIGHT_EASE }}
              onClick={() => {
                setMenuOpen(false);
                requestAnimationFrame(() => menuBtnRef.current?.focus({ preventScroll: true }));
              }}
              className="absolute inset-0 bg-bg/75 backdrop-blur-md"
            />

            {/* Menu Panel positioned cleanly below the pill without conflicting transform centering */}
            <div
              className="fixed flex justify-center pointer-events-none"
              style={{
                top: 'calc(76px + env(safe-area-inset-top))',
                left: 'calc(16px + env(safe-area-inset-left))',
                right: 'calc(16px + env(safe-area-inset-right))',
              }}
            >
              <motion.div
                ref={menuPanelRef}
                id="mobile-nav-menu"
                role="dialog"
                aria-modal="true"
                aria-label="Navigation menu"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: reducedMotion ? 0 : 0.24, ease: HIGHLIGHT_EASE }}
                className="mobile-nav-panel pointer-events-auto w-full max-w-[340px] p-3 flex flex-col gap-1"
              >
                <a
                  ref={firstMenuLinkRef}
                  href="/"
                  onClick={handleHomeClick}
                  className={`min-h-[48px] px-4 rounded-full flex items-center justify-between text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    !isPhotography && activeSection === null
                      ? 'text-text bg-text/[0.08]'
                      : 'text-text/90 hover:text-accent hover:bg-text/[0.05]'
                  }`}
                >
                  <span>Home</span>
                </a>

                {navItems.map((item) => {
                  const isActive = activeSection === item.id;
                  const href = isPhotography ? `/${item.hash}` : item.hash;
                  return (
                    <a
                      key={item.id}
                      href={href}
                      onClick={item.onClick}
                      aria-current={isActive ? 'location' : undefined}
                      className={`min-h-[48px] px-4 rounded-full flex items-center justify-between text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        isActive
                          ? 'text-text bg-text/[0.08]'
                          : 'text-text/90 hover:text-accent hover:bg-text/[0.05]'
                      }`}
                    >
                      <span>{item.label}</span>
                    </a>
                  );
                })}

                {resumeAvailable && (
                  <a
                    href="/resume.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="min-h-[48px] px-4 rounded-full flex items-center justify-between text-[15px] text-text/90 hover:text-accent hover:bg-text/[0.05] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span>Resume</span>
                    <span aria-hidden="true" className="text-muted text-sm">&#x2197;</span>
                  </a>
                )}

                <div className="pt-2 mt-1 border-t border-line flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={toggleMode}
                    aria-label={toggleLabel}
                    className="min-h-[48px] px-4 rounded-full flex items-center justify-between text-[15px] text-text/90 hover:text-accent hover:bg-text/[0.05] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer w-full"
                  >
                    <span>{mode === 'dark' ? 'Light mode' : 'Dark mode'}</span>
                    <ThemeIcon mode={mode} />
                  </button>
                  <a
                    href={isPhotography ? '/#contact' : '#contact'}
                    onClick={(e) => handleSectionLink(e, 'contact', '#contact')}
                    className="min-h-[48px] px-4 rounded-full flex items-center justify-center text-[15px] font-medium bg-accent/10 border border-accent/40 text-accent hover:bg-accent hover:text-bg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    Say hello
                  </a>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Permanently mounted traveling hero name clone (desktop single-line h1 only) */}
      {!isPhotography && !reducedMotion && isDesktop && (
        <motion.div
          aria-hidden="true"
          data-theme={navTheme}
          className="fixed top-0 left-0 z-[51] pointer-events-none select-none font-serif font-bold text-text tracking-[-0.03em] leading-none whitespace-nowrap py-1 transition-colors duration-200"
          style={{
            fontFamily: 'var(--font-serif)',
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1,
            fontSize: `${travelFontSize}px`,
            x: travelX,
            y: travelY,
            scale: travelScale,
            opacity: travelOpacity,
            transformOrigin: 'top left',
            willChange: 'transform, opacity',
          }}
        >
          Guruvesh Bachhav
        </motion.div>
      )}
    </>
  );
}
