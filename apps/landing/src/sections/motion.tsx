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
