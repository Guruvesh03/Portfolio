import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';

const TWO_PI = Math.PI * 2;
const MAX_DT = 0.05;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function createSoftSprite(rgb, coreAlpha, midAlpha) {
  const size = 24;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(${rgb}, ${coreAlpha})`);
  grad.addColorStop(0.42, `rgba(${rgb}, ${midAlpha})`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return off;
}

function getStarCount(width, height) {
  const area = width * height;
  // ~92 stars across viewport so each zone (hero / pause / field heading) feels naturally sprinkled
  return Math.round(clamp((area / (1440 * 900)) * 92, 42, 125));
}

function initStars(count, width, height, isMobile) {
  const scale = isMobile ? 0.9 : 1;
  return Array.from({ length: count }, () => {
    const isCoolBlue = Math.random() < 0.24;
    const isBright = Math.random() < 0.14;
    const period = rand(3.0, 8.0);
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: rand(2.8, 10.2),
      vy: rand(-2.2, 3.4),
      swayAmp: rand(0.8, 2.4),
      swayFreq: rand(0.12, 0.32),
      phase: rand(0, TWO_PI),
      radius: (isBright ? rand(1.25, 1.8) : rand(0.55, 1.15)) * scale,
      baseAlpha: isBright ? rand(0.58, 0.84) : rand(0.24, 0.62),
      twinklePhase: rand(0, TWO_PI),
      twinkleSpeed: TWO_PI / period,
      twinkleDepth: rand(0.28, 0.56),
      hasHalo: isBright,
      tone: isCoolBlue ? 1 : 0,
    };
  });
}

function spawnComet(width, height, isMobile) {
  const goingRight = Math.random() < 0.65;
  const angleDeg = goingRight ? rand(20, 36) : rand(144, 160);
  const angle = (angleDeg * Math.PI) / 180;
  const speed = isMobile ? rand(120, 185) : rand(165, 270);
  const length = isMobile ? rand(62, 105) : rand(90, 155);
  const lifeDuration = rand(1.25, 2.15);

  const startX = goingRight ? rand(-60, width * 0.68) : rand(width * 0.32, width + 60);
  const startY = rand(-30, height * 0.55);

  return {
    x: startX,
    y: startY,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    dx: Math.cos(angle),
    dy: Math.sin(angle),
    length,
    headRadius: isMobile ? rand(1.1, 1.45) : rand(1.25, 1.8),
    peakAlpha: isMobile ? rand(0.45, 0.65) : rand(0.52, 0.78),
    age: 0,
    duration: lifeDuration,
  };
}

function readVisibleZones(vh) {
  const els = document.querySelectorAll('[data-ambient-zone]');
  const zones = [];
  for (let i = 0; i < els.length; i++) {
    const el = els[i];
    const kind = el.getAttribute('data-ambient-zone');
    const r = el.getBoundingClientRect();

    let top = r.top;
    let bottom = r.bottom;
    let featherTop = 0;
    let featherBottom = 0;

    if (kind === 'field-heading') {
      // Soft halo around the Field notes heading only, fading cleanly before photos begin
      top = r.top - 72;
      bottom = r.bottom + 40;
      featherTop = 44;
      featherBottom = 48;
    } else if (kind === 'pause') {
      featherTop = 64;
      featherBottom = 64;
    } else if (kind === 'hero') {
      featherBottom = 40;
    }

    if (bottom > 0 && top < vh) {
      zones.push({
        kind,
        top,
        bottom,
        featherTop,
        featherBottom,
      });
    }
  }
  return zones;
}

function verticalZoneFade(y, zone) {
  let f = 1;
  if (zone.featherTop > 0 && y < zone.top + zone.featherTop) {
    f = Math.min(f, (y - zone.top) / zone.featherTop);
  }
  if (zone.featherBottom > 0 && y > zone.bottom - zone.featherBottom) {
    f = Math.min(f, (zone.bottom - y) / zone.featherBottom);
  }
  return clamp(f, 0, 1);
}

export default function AmbientBackground() {
  const { mode } = useTheme();
  const { pathname } = useLocation();
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const motionMq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reducedMotion = Boolean(motionMq?.matches);

    const starWhiteHalo = createSoftSprite('238, 242, 240', 0.9, 0.25);
    const starBlueHalo = createSoftSprite('186, 212, 244', 0.9, 0.28);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let isMobile = width < 768;
    let dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    let stars = [];
    let comets = [];
    let nextCometTimer = rand(1.6, 3.2);
    let rafId = null;
    let lastTime = 0;
    let resizeTimer = null;
    let disposed = false;
    let hadDrawn = false;

    const syncCanvasSize = (preservePositions) => {
      const prevW = width || 1;
      const prevH = height || 1;

      width = window.innerWidth;
      height = window.innerHeight;
      isMobile = width < 768;
      dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetStars = getStarCount(width, height);

      if (preservePositions && stars.length > 0) {
        const sx = width / prevW;
        const sy = height / prevH;
        stars.forEach((s) => {
          s.x *= sx;
          s.y *= sy;
        });
        if (stars.length > targetStars) stars.length = targetStars;
        else if (stars.length < targetStars) stars.push(...initStars(targetStars - stars.length, width, height, isMobile));
      } else {
        stars = initStars(targetStars, width, height, isMobile);
      }

      canvas.dataset.starCount = String(stars.length);
    };

    const drawZone = (zone) => {
      const clipTop = Math.max(0, zone.top);
      const clipBottom = Math.min(height, zone.bottom);
      if (clipBottom <= clipTop) return;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, clipTop, width, clipBottom - clipTop);
      ctx.clip();

      // Stars (feathered softly at zone edges)
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        if (s.y < clipTop - 10 || s.y > clipBottom + 10) continue;

        const edge = verticalZoneFade(s.y, zone);
        if (edge <= 0.01) continue;

        const twinkle = reducedMotion
          ? 1
          : 1 - s.twinkleDepth * (0.5 + 0.5 * Math.sin(s.twinklePhase));
        const a = s.baseAlpha * twinkle * edge;
        if (a <= 0.01) continue;

        if (s.hasHalo) {
          ctx.globalAlpha = a * 0.45;
          const halo = s.tone === 1 ? starBlueHalo : starWhiteHalo;
          const haloSize = s.radius * 5.2;
          ctx.drawImage(halo, s.x - haloSize * 0.5, s.y - haloSize * 0.5, haloSize, haloSize);
        }

        ctx.globalAlpha = a;
        ctx.fillStyle = s.tone === 1 ? '#BCD4F2' : '#ECEFE9';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, TWO_PI);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Subtle comets clipped cleanly to this dark zone
      if (!reducedMotion && comets.length > 0) {
        const zoneMul = zone.kind === 'field-heading' ? 0.72 : 1;
        for (let i = 0; i < comets.length; i++) {
          const c = comets[i];
          const t = clamp(c.age / c.duration, 0, 1);
          let env = 1;
          if (t < 0.18) env = t / 0.18;
          else if (t > 0.68) env = (1 - t) / 0.32;

          const edge = verticalZoneFade(c.y, zone);
          const a = clamp(env, 0, 1) * c.peakAlpha * zoneMul * edge;
          if (a <= 0.01) continue;

          const tailX = c.x - c.dx * c.length;
          const tailY = c.y - c.dy * c.length;

          const grad = ctx.createLinearGradient(c.x, c.y, tailX, tailY);
          grad.addColorStop(0, `rgba(232, 240, 250, ${a * 0.85})`);
          grad.addColorStop(0.22, `rgba(196, 218, 246, ${a * 0.42})`);
          grad.addColorStop(1, 'rgba(186, 212, 242, 0)');

          ctx.strokeStyle = grad;
          ctx.lineWidth = c.headRadius * 1.15;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          const haloSize = c.headRadius * 8.5;
          ctx.globalAlpha = a * 0.42;
          ctx.drawImage(starBlueHalo, c.x - haloSize * 0.5, c.y - haloSize * 0.5, haloSize, haloSize);

          ctx.globalAlpha = a;
          ctx.fillStyle = '#F5F8FF';
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.headRadius, 0, TWO_PI);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    };

    const renderFrame = () => {
      const zones = readVisibleZones(height);
      if (zones.length === 0) {
        if (hadDrawn) {
          ctx.clearRect(0, 0, width, height);
          hadDrawn = false;
        }
        return;
      }

      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < zones.length; i++) {
        drawZone(zones[i]);
      }
      hadDrawn = true;
    };

    const stepSimulation = (dt) => {
      const pad = 10;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.phase += s.swayFreq * dt;
        s.twinklePhase += s.twinkleSpeed * dt;
        s.x += (s.vx + Math.sin(s.phase) * s.swayAmp) * dt;
        s.y += (s.vy + Math.cos(s.phase * 0.8 + 0.9) * (s.swayAmp * 0.55)) * dt;

        if (s.x < -pad) s.x += width + pad * 2;
        else if (s.x > width + pad) s.x -= width + pad * 2;
        if (s.y < -pad) s.y += height + pad * 2;
        else if (s.y > height + pad) s.y -= height + pad * 2;
      }

      const maxComets = isMobile ? 1 : 2;
      nextCometTimer -= dt;
      if (nextCometTimer <= 0 && comets.length < maxComets) {
        comets.push(spawnComet(width, height, isMobile));
        nextCometTimer = rand(4.5, 10.5);
      }

      for (let i = comets.length - 1; i >= 0; i--) {
        const c = comets[i];
        c.age += dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (
          c.age >= c.duration ||
          c.x > width + c.length + 60 ||
          c.x < -c.length - 60 ||
          c.y > height + c.length + 60
        ) {
          comets.splice(i, 1);
        }
      }
    };

    const tick = (now) => {
      if (disposed || document.hidden || reducedMotion) {
        rafId = null;
        return;
      }

      if (lastTime === 0) lastTime = now;
      const dt = Math.min(MAX_DT, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      stepSimulation(dt);
      renderFrame();

      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (disposed || document.hidden) return;
      if (reducedMotion) {
        comets = [];
        renderFrame();
        return;
      }
      if (rafId === null) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTime = 0;
    };

    const handleVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };

    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (disposed) return;
        syncCanvasSize(true);
        if (reducedMotion) renderFrame();
      }, 120);
    };

    const handleScrollReduced = () => {
      if (reducedMotion) renderFrame();
    };

    const handleMotionChange = (e) => {
      reducedMotion = e.matches;
      stopLoop();
      if (reducedMotion) {
        comets = [];
        renderFrame();
      } else {
        startLoop();
      }
    };

    syncCanvasSize(false);
    renderFrame();
    startLoop();

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('scroll', handleScrollReduced, { passive: true });
    motionMq?.addEventListener('change', handleMotionChange);

    canvas.__redrawAmbient = () => renderFrame();

    return () => {
      disposed = true;
      stopLoop();
      if (resizeTimer) clearTimeout(resizeTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScrollReduced);
      motionMq?.removeEventListener('change', handleMotionChange);
      delete canvas.__redrawAmbient;
    };
  }, []);

  // Re-sync static/active clipping immediately on route or theme change
  useEffect(() => {
    requestAnimationFrame(() => canvasRef.current?.__redrawAmbient?.());
  }, [mode, pathname]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-ambient-bg="scoped"
      className="fixed inset-0 z-[1] w-full h-full pointer-events-none select-none"
    />
  );
}
