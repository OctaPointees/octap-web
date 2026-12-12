import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@octap/shared/utils';

/**
 * A page's filter row, kept in view under the toolbar while the window scrolls. It publishes its
 * height as `--size-filter-bar`, so a table's sticky header can sit right under it.
 */
export function StickyBar({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--size-filter-bar', `${bar.offsetHeight}px`);
    });
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--size-filter-bar');
    };
  }, []);

  return (
    <div ref={ref} className={cn('sticky-bar', className)}>
      {children}
    </div>
  );
}
