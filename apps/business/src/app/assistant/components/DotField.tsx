import { useLayoutEffect, useRef } from 'react';
import { useTheme } from '@octap/shared/components';
import { cn } from '@/utils/cn';

interface DotFieldProps {
  /** Brings the dots up: larger, stronger and faster. They settle again after. */
  active: boolean;
  className?: string;
}

/** Between dots, in pixels. */
const SPACING = 14;
/** The largest dot, in pixels. */
const MAX_RADIUS = 4.5;
/** How much of their size and strength the dots keep at rest. */
const REST_SIZE = 0.4;
const REST_ALPHA = 0.14;
const ACTIVE_ALPHA = 0.2;
/** How fast the pattern drifts, at rest and in full. */
const REST_SPEED = 0.25;
const ACTIVE_SPEED = 1.8;
/** Seconds to reach the new intensity, starting and ending gently: quicker up than down. */
const RISE = 1;
const SETTLE = 1.8;
/** Milliseconds between frames at rest, where the slow drift needs fewer. Otherwise every frame. */
const REST_FRAME = 30;
/** A field shown this soon after another, in milliseconds, carries on from it. */
const CARRY_ON = 500;

/**
 * Where the last field left off. Starting a chat or opening another one replaces the canvas, and the
 * dots should go on as if it hadn't.
 */
const left = { at: -Infinity, level: 0, velocity: 0, phase: 0 };

/** The drifting light and dark patches, 0 to 1: a few waves of different lengths over each other. */
const tone = (x: number, y: number, phase: number) =>
  0.5 +
  0.22 * Math.sin(x / 110 + phase) +
  0.16 * Math.sin(y / 46 - phase * 1.4 + x / 190) +
  0.12 * Math.sin((x + y) / 64 + phase * 0.8);

/**
 * A field of halftone dots, as a background. Decorative only: it takes no pointer and says nothing to
 * screen readers. With reduced motion it stays still, and only its strength changes.
 *
 * After Kokonut UI's Dot Field (MIT, https://kokonutui.com/docs/backgrounds/dot-field), without its
 * pointer physics and with an intensity.
 */
export function DotField({ active, className }: DotFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const target = useRef(0);
  /** Draws again where nothing is animated, as with reduced motion. */
  const refresh = useRef<(() => void) | null>(null);
  const { dark } = useTheme();

  // active = true;

  // Before the drawing below, so it starts from the right intensity.
  useLayoutEffect(() => {
    target.current = active ? 1 : 0;
    refresh.current?.();
  }, [active]);

  // Runs again on a theme change, to read the dots' color. Before the browser paints, so a replaced
  // canvas is never seen empty.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const color = getComputedStyle(canvas).color;
    let width = 0;
    let height = 0;
    const carriesOn = performance.now() - left.at < CARRY_ON;
    let level = carriesOn ? left.level : 0;
    let velocity = carriesOn ? left.velocity : 0;
    let phase = left.phase;
    if (still) level = target.current;
    let last = 0;
    let frame = 0;

    const draw = () => {
      const size = MAX_RADIUS * (REST_SIZE + (1 - REST_SIZE) * level);
      context.clearRect(0, 0, width, height);
      context.globalAlpha = REST_ALPHA + (ACTIVE_ALPHA - REST_ALPHA) * level;
      context.fillStyle = color;
      context.beginPath();
      for (let y = SPACING / 2; y < height; y += SPACING)
        for (let x = SPACING / 2; x < width; x += SPACING) {
          const radius = size * tone(x, y, phase);
          // Too small to see, so leaving it out never shows as a dot popping in.
          if (radius < 0.1) continue;
          context.moveTo(x + radius, y);
          context.arc(x, y, radius, 0, Math.PI * 2);
        }
      context.fill();
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw();
    };

    // The browser pauses this itself while the tab is in the background.
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const isResting = target.current === 0 && level < 0.005;
      if (isResting && now - last < REST_FRAME) return;
      // Coming back to the tab is not one huge step.
      const seconds = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      // A critically damped spring: no kick at the start, no overshoot at the end, and turning back
      // halfway keeps its speed. 4.7 over its stiffness is when it is within 5% of the target.
      const stiffness = 4.7 / (target.current === 1 ? RISE : SETTLE);
      velocity += ((target.current - level) * stiffness - 2 * velocity) * stiffness * seconds;
      level = Math.min(1, Math.max(0, level + velocity * seconds));
      phase += seconds * (REST_SPEED + (ACTIVE_SPEED - REST_SPEED) * level);
      draw();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (still)
      refresh.current = () => {
        level = target.current;
        draw();
      };
    else frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      refresh.current = null;
      Object.assign(left, { at: performance.now(), level, velocity, phase });
    };
  }, [dark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn('pointer-events-none text-primary', className)}
    />
  );
}
