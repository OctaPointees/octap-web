import type { SVGProps } from 'react';

/**
 * The verified seal: a scalloped stamp with a tick. It marks a record that was checked and sealed,
 * and nothing else, so it never stands in for a lifecycle state such as Active or Confirmed (those
 * keep green). Sized and weighted like a phosphor icon so it sits in the same places.
 */
export function SealCheck({
  size = 16,
  weight = 'regular',
  ...rest
}: { size?: number; weight?: 'regular' | 'bold' | 'duotone' | 'fill' } & Omit<
  SVGProps<SVGSVGElement>,
  'width' | 'height'
>) {
  const stroke = weight === 'bold' ? 22 : 16;
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} fill="none" {...rest}>
      <path
        d="M128 24l22 18 28-4 10 26 26 10-4 28 18 22-18 22 4 28-26 10-10 26-28-4-22 18-22-18-28 4-10-26-26-10 4-28-18-22 18-22-4-28 26-10 10-26 28 4z"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinejoin="round"
        fill={weight === 'fill' || weight === 'duotone' ? 'currentColor' : 'none'}
        fillOpacity={weight === 'duotone' ? 0.2 : 1}
      />
      <path
        d="M90 130l26 26 52-56"
        stroke={weight === 'fill' ? 'var(--color-base-100, #fff)' : 'currentColor'}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
