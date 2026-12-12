import type { Icon } from 'phosphor-react';
import { cn } from '@octap/shared/utils';
import { t } from '@octap/shared/i18n';

const STAT_TONES = {
  primary: { text: 'text-primary', active: 'bg-primary/10' },
  success: { text: 'text-success', active: 'bg-success/10' },
  warning: { text: 'text-warning', active: 'bg-warning/10' },
} as const;

/**
 * One count in the stats at the foot of a left column (Requests, Partners), laid out like
 * Observability's figures:
 * a heading, the number large, what it counts beside it. Clicking it filters the table.
 */
export function StatFilter({
  icon: StatIcon,
  title,
  value,
  note,
  tone,
  active,
  onClick,
}: {
  icon: Icon;
  title: string;
  value: string;
  note: string;
  tone: keyof typeof STAT_TONES;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex w-full cursor-pointer flex-col gap-1.5 px-3 py-3 text-left transition-colors',
        active ? STAT_TONES[tone].active : 'hover:bg-base-200/60',
      )}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-base-content/80">
          <StatIcon size={16} weight="fill" className={STAT_TONES[tone].text} aria-hidden />
          {title}
        </span>
        {active && (
          <span className="text-xs text-base-content/60">{t('components.statFilter.showing')}</span>
        )}
      </span>
      <span className="flex items-end justify-between gap-3">
        <span className={cn('text-2xl leading-none font-bold tabular-nums', STAT_TONES[tone].text)}>
          {value}
        </span>
        {/* The note is hidden for now; pages still pass it so it can come back. */}
        <span className="sr-only">{note}</span>
      </span>
    </button>
  );
}
