import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/** First gust, counted from when the effect has loaded (about a second after the page opens). */
const FIRST_GUST_MS = 1500;
const NEXT_GUST_MS: [number, number] = [35000, 50000];
const MAX_GUSTS_PER_VISIT = 3;

const LEAF_COLORS = ['#c8102e', '#d9342b', '#e0532a', '#ec7a2c', '#f2b134', '#f5d36b'];

const random = (min: number, max: number) => min + Math.random() * (max - min);

interface Point {
  x: number;
  y: number;
}

interface Leaf {
  path: [Point, Point, Point, Point];
  delay: number;
  duration: number;
  size: number;
  color: string;
  spin: number;
  flutter: number;
  phase: number;
}

interface Streak {
  path: [Point, Point, Point, Point];
  delay: number;
  duration: number;
  width: number;
}

const bezier = ([p0, p1, p2, p3]: [Point, Point, Point, Point], t: number): Point => {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
};

const drawLeaf = (ctx: CanvasRenderingContext2D, size: number, color: string) => {
  // A pointed maple-ish leaf: two curved sides meeting at the tip, with a midrib.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.quadraticCurveTo(-size * 0.2, -size * 0.75, size, 0);
  ctx.quadraticCurveTo(-size * 0.2, size * 0.75, -size, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 10, 5, 0.45)';
  ctx.lineWidth = Math.max(0.6, size * 0.08);
  ctx.beginPath();
  ctx.moveTo(-size * 1.25, 0);
  ctx.lineTo(size * 0.85, 0);
  ctx.stroke();
};

/**
 * Where the wind should lead: the page's main action (get the subtitles) when it is on
 * screen, otherwise just across the screen.
 */
function findTarget(): { point: Point; element: HTMLElement | null } {
  const element = document.querySelector<HTMLElement>('[data-primary-action] a, [data-primary-action] button, [data-primary-action] > div');
  const viewWidth = window.innerWidth;
  const viewHeight = window.innerHeight;
  if (element) {
    const rect = element.getBoundingClientRect();
    if (rect.width > 0 && rect.top > 60 && rect.bottom < viewHeight - 20) {
      return { point: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, element };
    }
  }
  return { point: { x: viewWidth * 0.62, y: viewHeight * random(0.35, 0.6) }, element: null };
}

/** One gust of wind: leaves sweep in from the left, pass around the target and leave. */
const Gust: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const viewWidth = window.innerWidth;
    const viewHeight = window.innerHeight;
    canvas.width = Math.round(viewWidth * dpr);
    canvas.height = Math.round(viewHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isMobile = viewWidth < 640;
    const { point: target, element } = findTarget();
    // Leaves pass through the target and keep going up and to the right, off screen.
    const exit = { x: viewWidth + 80, y: Math.max(-60, target.y - viewHeight * 0.45) };
    const spread = isMobile ? 26 : 40;

    const leaves: Leaf[] = Array.from({ length: isMobile ? 24 : 42 }, () => {
      const start = { x: random(-160, -30), y: random(viewHeight * 0.25, viewHeight * 1.05) };
      const near = { x: target.x + random(-spread, spread), y: target.y + random(-spread, spread) * 0.6 };
      return {
        path: [
          start,
          { x: random(viewWidth * 0.1, target.x * 0.6), y: start.y + random(-120, 60) },
          near,
          { x: exit.x + random(0, 120), y: exit.y + random(-80, 140) },
        ],
        delay: random(0, 1.3),
        duration: random(2.6, 3.6),
        size: random(5, 9) * (isMobile ? 0.8 : 1),
        color: LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)],
        spin: random(3, 8) * (Math.random() < 0.5 ? -1 : 1),
        flutter: random(6, 16),
        phase: random(0, Math.PI * 2),
      };
    });

    const streaks: Streak[] = Array.from({ length: isMobile ? 4 : 7 }, () => {
      const startY = random(viewHeight * 0.3, viewHeight * 0.95);
      return {
        path: [
          { x: -40, y: startY },
          { x: viewWidth * random(0.15, 0.35), y: startY + random(-80, 40) },
          { x: target.x + random(-60, 30), y: target.y + random(-30, 30) },
          { x: exit.x, y: exit.y + random(-40, 120) },
        ],
        delay: random(0, 0.9),
        duration: random(1.6, 2.2),
        width: random(1, 2.2),
      };
    });

    // The main button glows as the gust reaches it: the wind is pointing at it.
    const glowTimer = element
      ? setTimeout(() => {
          element.animate(
            [
              { boxShadow: '0 0 0 0 rgba(242, 177, 52, 0)' },
              { boxShadow: '0 0 0 6px rgba(242, 177, 52, 0.45), 0 0 34px 8px rgba(224, 83, 42, 0.45)' },
              { boxShadow: '0 0 0 0 rgba(242, 177, 52, 0)' },
            ],
            { duration: 1600, easing: 'ease-out' },
          );
        }, 1700)
      : undefined;

    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      ctx.clearRect(0, 0, viewWidth, viewHeight);
      let running = false;

      for (const streak of streaks) {
        const t = (elapsed - streak.delay) / streak.duration;
        if (t >= 1.35) continue;
        running = true;
        if (t <= 0) continue;
        // A short bright segment travelling along the curve, like a ribbon of wind.
        const head = Math.min(t, 1);
        const tail = Math.max(0, head - 0.22);
        ctx.beginPath();
        for (let s = 0; s <= 12; s += 1) {
          const p = bezier(streak.path, tail + ((head - tail) * s) / 12);
          if (s === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        const fade = t > 1 ? 1 - (t - 1) / 0.35 : Math.min(1, t * 4);
        ctx.strokeStyle = `rgba(255, 250, 235, ${0.35 * fade})`;
        ctx.lineWidth = streak.width;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      for (const leaf of leaves) {
        const t = (elapsed - leaf.delay) / leaf.duration;
        if (t >= 1) continue;
        running = true;
        if (t <= 0) continue;
        // Ease in-out, so leaves gather near the target before they rush away.
        const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        const p = bezier(leaf.path, eased);
        const wobble = Math.sin(elapsed * 4 + leaf.phase) * leaf.flutter * (1 - Math.abs(0.5 - t));
        ctx.save();
        ctx.globalAlpha = Math.min(1, t * 6, (1 - t) * 6);
        ctx.translate(p.x, p.y + wobble);
        ctx.rotate(elapsed * leaf.spin + leaf.phase);
        // Squashing one axis makes the leaf look like it tumbles in 3D.
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(elapsed * 3 + leaf.phase)));
        drawLeaf(ctx, leaf.size, leaf.color);
        ctx.restore();
      }

      if (running) {
        raf = requestAnimationFrame(tick);
      } else {
        onDoneRef.current();
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(glowTimer);
    };
  }, []);

  return createPortal(
    <canvas ref={canvasRef} aria-hidden="true" className="fixed inset-0 z-40 h-full w-full pointer-events-none" />,
    document.body,
  );
};

/**
 * Ghost of Tsushima easter egg: the guiding wind. In the game the wind shows the way
 * instead of a map marker; here a gust of autumn leaves sweeps across the screen to the
 * page's main button now and then. Skipped for people who prefer reduced motion.
 */
export const GuidingWind: React.FC = () => {
  const [gusts, setGusts] = useState(0);
  const [blowing, setBlowing] = useState(false);

  useEffect(() => {
    if (blowing || gusts >= MAX_GUSTS_PER_VISIT) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const delay = gusts === 0 ? FIRST_GUST_MS : random(...NEXT_GUST_MS);
    const timer = setTimeout(() => setBlowing(true), delay);
    return () => clearTimeout(timer);
  }, [blowing, gusts]);

  if (!blowing) return null;
  return (
    <Gust
      key={gusts}
      onDone={() => {
        setBlowing(false);
        setGusts((n) => n + 1);
      }}
    />
  );
};
