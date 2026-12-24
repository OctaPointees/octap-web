'use no memo';

import { useEffect, useRef, useState } from 'react';
import { reduced } from './motion-hooks';

/** Counts from the last value to the new one, the way a balance updates. */
export function NumberTicker({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const duration = reduced() ? 0 : 900;
    const start = performance.now();
    const origin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(origin + (value - origin) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span className="tabular-nums">{format(Math.round(shown))}</span>;
}

const LIQUID_FRAGMENT = `
precision mediump float;
uniform vec2 r;
uniform float t;
void main() {
  vec2 uv = gl_FragCoord.xy / r;
  vec2 q = uv * vec2(r.x / r.y, 1.0) * 1.6;
  for (int i = 1; i < 6; i++) {
    float f = float(i);
    q += vec2(0.55 / f * sin(f * q.y + t * 0.22 + 0.3 * f), 0.45 / f * sin(f * q.x + t * 0.18 + 0.7 * f));
  }
  float v = 0.5 + 0.5 * sin(q.x * 1.1 + q.y * 0.9);
  float w = 0.5 + 0.5 * cos(q.y * 1.3 - q.x * 0.7);
  vec3 deep = vec3(0.09, 0.02, 0.08);
  vec3 brand = vec3(0.62, 0.01, 0.38);
  vec3 hot = vec3(0.86, 0.10, 0.52);
  vec3 bloom = vec3(1.0, 0.56, 0.72);
  vec3 violet = vec3(0.24, 0.04, 0.36);
  vec3 col = mix(deep, brand, smoothstep(0.15, 0.95, v));
  col = mix(col, violet, smoothstep(0.5, 1.0, w) * 0.55);
  col = mix(col, hot, smoothstep(0.7, 1.0, v * w) * 0.75);
  col = mix(col, bloom, smoothstep(0.88, 1.0, v * w) * 0.45);
  col *= mix(0.42, 1.0, smoothstep(0.05, 0.95, uv.x * 0.85 + uv.y * 0.25));
  gl_FragColor = vec4(col, 1.0);
}`;

/**
 * A slow, liquid field in the brand's magentas, drawn by a small WebGL shader at half resolution.
 * Paused off screen; one still frame with reduced motion; the CSS background shows if WebGL is off.
 */
export function LiquidField({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext('webgl', { antialias: false, premultipliedAlpha: false });
    if (!canvas || !gl) return;
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(
      program,
      compile(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'),
    );
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, LIQUID_FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(program, 'r');
    const uT = gl.getUniformLocation(program, 't');

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * 0.5));
      canvas.height = Math.max(1, Math.round(height * 0.5));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uR, canvas.width, canvas.height);
    };
    const draw = (time: number) => {
      gl.uniform1f(uT, time / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    let frame = 0;
    let visible = true;
    let last = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (!visible || now - last < 33) return;
      last = now;
      draw(now + 40_000);
    };
    resize();
    draw(40_000);
    canvas.dataset.ready = '';
    window.addEventListener('resize', resize);
    const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    io.observe(canvas);
    if (!reduced()) frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      io.disconnect();
    };
  }, []);
  return (
    <canvas ref={ref} aria-hidden="true" className={`liquid pointer-events-none ${className}`} />
  );
}

/** Grid pitch in CSS px, and how much slower than the page it scrolls. */
const CELL = 48;
const PARALLAX = 0.45;
/** How strongly the moving points and their rings show: faint, so they stay behind the text. */
const TRAVELLER_ALPHA = 0.35;

interface Traveller {
  /** Last grid node, in grid units (page space). */
  x: number;
  y: number;
  /** Direction along the grid: one of the four unit steps. */
  dx: number;
  dy: number;
  /** 0..1 along the current edge. */
  p: number;
  speed: number;
  trail: { x: number; y: number }[];
}
interface Ring {
  x: number;
  y: number;
  born: number;
}
interface Dark {
  top: number;
  bottom: number;
  left: number;
  right: number;
  radius: number;
  fade: number;
}

const octagon = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    const px = x + r * Math.cos(a);
    const py = y + r * Math.sin(a);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
};

/** How dark the ground is at a point: 1 inside a dark block, fading out over its `data-fade` edge. */
function darkness(areas: Dark[], x: number, y: number) {
  let d = 0;
  for (const a of areas) {
    if (x < a.left || x > a.right || y < a.top || y > a.bottom) continue;
    let v = 1;
    if (a.fade) v = Math.min(1, Math.max(0, (a.bottom - y) / a.fade));
    if (a.radius) {
      const cx = Math.max(a.left + a.radius - x, 0, x - (a.right - a.radius));
      const cy = Math.max(a.top + a.radius - y, 0, y - (a.bottom - a.radius));
      if (cx * cx + cy * cy > a.radius * a.radius) v = 0;
    }
    d = Math.max(d, v);
  }
  return d;
}

/**
 * The page's one background: a fine grid, scrolling a little slower than the page, with points
 * (small octagons) running along its lines and turning at the nodes, now and then ringing as if
 * earned. Nodes near the pointer light up. Over dark blocks (`[data-dark]`) the grid turns white.
 * With reduced motion it is a still grid.
 */
export function AmbientGrid() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const still = reduced();
    let w = 0;
    let h = 0;
    let frame = 0;
    let last = performance.now();
    const pointer = { x: -999, y: -999 };
    const travellers: Traveller[] = [];
    const rings: Ring[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const shift = () => window.scrollY * PARALLAX;
    const spawn = (): Traveller => {
      const top = Math.floor(shift() / CELL) - 1;
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      const [dx, dy] = dirs[Math.floor(Math.random() * 4)];
      return {
        x: Math.floor((Math.random() * w) / CELL),
        y: top + Math.floor(Math.random() * (h / CELL + 2)),
        dx,
        dy,
        p: Math.random(),
        speed: 2.2 + Math.random() * 1.6,
        trail: [],
      };
    };
    const target = () => Math.max(6, Math.min(16, Math.round((w * h) / 90000)));

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const off = shift();
      const oy = -(off % CELL);
      const areas: Dark[] = [...document.querySelectorAll<HTMLElement>('[data-dark]')].flatMap(
        (el) => {
          const r = el.getBoundingClientRect();
          if (r.bottom < 0 || r.top > h) return [];
          return [
            {
              top: r.top,
              bottom: r.bottom,
              left: r.left,
              right: r.right,
              radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0,
              fade: el.dataset.fade ? r.height * Number(el.dataset.fade) : 0,
            },
          ];
        },
      );
      ctx.clearRect(0, 0, w, h);

      // Lines, in buckets of darkness so each is one stroke.
      const buckets: Path2D[] = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
      const cols = Math.ceil(w / CELL) + 1;
      const rows = Math.ceil(h / CELL) + 2;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const x = i * CELL;
          const y = oy + j * CELL;
          const bh = buckets[Math.round(darkness(areas, x + CELL / 2, y) * 3)];
          bh.moveTo(x, y + 0.5);
          bh.lineTo(x + CELL, y + 0.5);
          const bv = buckets[Math.round(darkness(areas, x, y + CELL / 2) * 3)];
          bv.moveTo(x + 0.5, y);
          bv.lineTo(x + 0.5, y + CELL);
        }
      }
      const tone = (d: number, a: number) =>
        `rgb(${Math.round(60 + 195 * d)} ${Math.round(20 + 235 * d)} ${Math.round(50 + 205 * d)} / ${a})`;
      ctx.lineWidth = 1;
      buckets.forEach((path, k) => {
        ctx.strokeStyle = tone(k / 3, 0.055 + 0.03 * (k / 3));
        ctx.stroke(path);
      });

      // Nodes near the pointer.
      const reach = 150;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const x = i * CELL;
          const y = oy + j * CELL;
          const dist = Math.hypot(x - pointer.x, y - pointer.y);
          if (dist > reach) continue;
          const k = 1 - dist / reach;
          ctx.fillStyle =
            darkness(areas, x, y) > 0.5 ? `rgb(255 179 209 / ${k})` : `rgb(159 2 97 / ${k * 0.7})`;
          ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
        }
      }

      if (!still) {
        ctx.globalAlpha = TRAVELLER_ALPHA;
        while (travellers.length < target()) travellers.push(spawn());
        const topRow = off / CELL - 2;
        const bottomRow = (off + h) / CELL + 2;
        for (let n = travellers.length - 1; n >= 0; n--) {
          const tr = travellers[n];
          tr.p += tr.speed * dt;
          while (tr.p >= 1) {
            tr.p -= 1;
            tr.x += tr.dx;
            tr.y += tr.dy;
            tr.trail.push({ x: tr.x, y: tr.y });
            if (tr.trail.length > 4) tr.trail.shift();
            if (Math.random() < 0.12) rings.push({ x: tr.x, y: tr.y, born: now });
            if (Math.random() < 0.35) {
              const left = Math.random() < 0.5;
              [tr.dx, tr.dy] = left ? [tr.dy, -tr.dx] : [-tr.dy, tr.dx];
            }
          }
          if (tr.y < topRow || tr.y > bottomRow || tr.x < -2 || tr.x > cols + 2) {
            travellers.splice(n, 1);
            continue;
          }
          const hx = (tr.x + tr.dx * tr.p) * CELL;
          const hy = (tr.y + tr.dy * tr.p) * CELL - off;
          const onDark = darkness(areas, hx, hy) > 0.5;
          // Trail: the nodes it passed, then the head.
          const pts = [...tr.trail.map((q) => [q.x * CELL, q.y * CELL - off]), [hx, hy]];
          for (let s = 1; s < pts.length; s++) {
            const a = s / pts.length;
            ctx.strokeStyle = onDark
              ? `rgb(255 138 181 / ${a * 0.7})`
              : `rgb(159 2 97 / ${a * 0.45})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(pts[s - 1][0], pts[s - 1][1]);
            ctx.lineTo(pts[s][0], pts[s][1]);
            ctx.stroke();
          }
          ctx.shadowColor = onDark ? 'rgb(255 138 181 / 0.9)' : 'rgb(194 24 122 / 0.5)';
          ctx.shadowBlur = 10;
          ctx.fillStyle = onDark ? '#ffd1e3' : '#9f0261';
          octagon(ctx, hx, hy, 5);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        for (let n = rings.length - 1; n >= 0; n--) {
          const ring = rings[n];
          const age = (now - ring.born) / 800;
          if (age >= 1) {
            rings.splice(n, 1);
            continue;
          }
          const x = ring.x * CELL;
          const y = ring.y * CELL - off;
          const onDark = darkness(areas, x, y) > 0.5;
          ctx.strokeStyle = onDark
            ? `rgb(255 179 209 / ${1 - age})`
            : `rgb(159 2 97 / ${(1 - age) * 0.6})`;
          ctx.lineWidth = 1.25;
          octagon(ctx, x, y, 5 + age * 16);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        frame = requestAnimationFrame(draw);
      }
    };

    const redraw = () => {
      if (still) draw(performance.now());
    };
    const move = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      redraw();
    };
    const leave = () => {
      pointer.x = pointer.y = -999;
    };
    const visibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden && !still) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('resize', redraw);
    window.addEventListener('scroll', redraw, { passive: true });
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', visibility);
    if (still) redraw();
    else frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('resize', redraw);
      window.removeEventListener('scroll', redraw);
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-[1] size-full"
    />
  );
}
