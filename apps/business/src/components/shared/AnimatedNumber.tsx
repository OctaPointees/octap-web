import { useEffect, useState } from 'react';
import NumberFlow from '@number-flow/react';

/**
 * A whole number whose digits roll to each new value, formatted as `fmtNumber` formats it. It rolls
 * up from 0 when it first shows, so a dashboard's figures count in as the page opens. NumberFlow
 * keeps still for anyone who prefers reduced motion.
 */
export function AnimatedNumber({
  value,
  signed = false,
  className,
}: {
  value: number;
  /** Show "+" on a gain as well as "-" on a loss, such as "+1.200". */
  signed?: boolean;
  className?: string;
}) {
  const [entered, setEntered] = useState(false);
  // On the frame after the first paint, so it has 0 to roll up from.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <NumberFlow
      value={entered ? Math.round(value) : 0}
      // Whole numbers, grouped with dots like every amount (`1.712.400`).
      locales="vi-VN"
      format={{ signDisplay: signed ? 'exceptZero' : 'auto' }}
      className={className}
    />
  );
}
