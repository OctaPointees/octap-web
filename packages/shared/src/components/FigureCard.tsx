import type { CSSProperties, ReactNode } from 'react';
import type { Icon } from 'phosphor-react';
import { cn } from '../utils';
import { STAT_TONES, type StatTone } from './statTones';

/**
 * One figure in its own box: the label, the number and a note under it, with its icon large and
 * faint in the bottom-right corner over a soft wash of its tone from that corner.
 */
export function FigureCard({
  label,
  value,
  note,
  icon: IconCmp,
  tone,
  valueClassName,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  note?: ReactNode;
  icon?: Icon;
  /** Its colour, by what the figure is about. Without one it takes the brand's. */
  tone?: StatTone;
  /** Extra classes on the number, such as a warning colour. */
  valueClassName?: string;
  className?: string;
}) {
  const color = tone ? STAT_TONES[tone] : 'var(--color-primary)';
  return (
    <div
      className={cn(
        'relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-box border border-base-300 bg-base-100 p-3',
        { 'pr-12': IconCmp },
        className,
      )}
      style={
        {
          '--figure-tone': color,
          backgroundImage:
            'radial-gradient(circle at 100% 100%, color-mix(in oklab, var(--figure-tone) 8%, var(--color-base-100)), var(--color-base-100) 60%)',
        } as CSSProperties
      }
    >
      <dt className="text-xs text-base-content/70">{label}</dt>
      <dd className={cn('text-xl leading-tight font-bold tabular-nums', valueClassName)}>
        {value}
      </dd>
      {note && <dd className="text-xs text-base-content/60">{note}</dd>}
      {IconCmp && (
        <IconCmp
          size={34}
          className={cn('pointer-events-none absolute right-3 bottom-3', {
            'text-(--figure-tone) opacity-45': tone,
            'opacity-25': !tone,
          })}
          aria-hidden
        />
      )}
    </div>
  );
}
