import { useEffect, useRef, useState, type PointerEvent } from 'react';

export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Marks every `[data-reveal]` element with `data-in` once it scrolls into view, so CSS can fade it
 * in. An attribute, not a class: React never touches it, so a language switch keeps it.
 */
export function useReveal() {
  useEffect(() => {
    const items = document.querySelectorAll<HTMLElement>('[data-reveal]');
    if (reduced() || !('IntersectionObserver' in window)) {
      items.forEach((el) => (el.dataset.in = ''));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.in = '';
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    items.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
}

/** Moves a soft light under the pointer (`.spotlight` draws it). */
export function trackSpotlight(event: PointerEvent<HTMLElement>) {
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
  el.style.setProperty('--my', `${event.clientY - rect.top}px`);
}

/** 0 while the element's top is at the bottom of the viewport, 1 once it reaches `end` of it. */
export function useScrollProgress<T extends HTMLElement>(end = 0.25) {
  const ref = useRef<T>(null);
  const [progress, setProgress] = useState(reduced() ? 1 : 0);
  useEffect(() => {
    if (reduced()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      const h = window.innerHeight;
      setProgress(Math.min(1, Math.max(0, (h - top) / (h * (1 - end)))));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [end]);
  return [ref, progress] as const;
}
