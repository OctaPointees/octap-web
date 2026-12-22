import { STAT_TONES, type StatTone } from '@octap/shared/components';
import { ArrowDownRight, ArrowUpRight, Warning, type Icon } from 'phosphor-react';
import type { ReactNode, CSSProperties } from 'react';
import { Link } from 'react-router';
import { cn } from '../../utils/cn';
import { fmtPercent, toTitle } from '../../utils/format';
import { Sparkline } from '../charts/Sparkline';
import { Button } from '@octap/shared/components';
import UseAnimations from 'react-useanimations';
import { useCurrentPageAnimation } from '@/app/workspace/pages';
import { t } from '@octap/shared/i18n';

/* --------------------------------------------------------------- PageHeader */

/**
 * The open page's icon, the same animated one as in the side panel. It plays once as the page
 * opens, and stays still under reduced motion.
 */
function PageIcon() {
  const animation = useCurrentPageAnimation();
  if (!animation) return null;
  return (
    <UseAnimations
      animation={animation}
      loop={false}
      autoplay={!window.matchMedia('(prefers-reduced-motion: reduce)').matches}
      size="3rem"
      aria-hidden
      className="shrink-0 text-primary"
    />
  );
}

export function PageHeader({
  title,
  description,
  actions,
  icon,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-4 mt-8">
      <div className="flex min-w-0 items-center">
        <div className="pr-4">{icon ?? <PageIcon />}</div>
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {description && <p className="mt-1 max-w-4xl text-sm opacity-65">{description}</p>}
        </div>
      </div>
      {actions && (
        // Never wider than the page, so wide actions wrap or scroll on a phone.
        <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

/* --------------------------------------------------------------------- Card */

export function Card({
  title,
  actions,
  children,
  className,
  bodyClassName,
  dense,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Tighter padding and a smaller title, for a dashboard part that should be read at a glance. */
  dense?: boolean;
}) {
  return (
    <section className={cn('rounded-box border border-base-300 bg-base-100 part-wash', className)}>
      {(title || actions) && (
        <header
          className={cn(
            'flex flex-wrap items-center justify-between gap-x-4 gap-y-2',
            dense ? 'px-4 pt-3' : 'px-5 pt-4',
          )}
        >
          <h2 className={cn('font-semibold', dense && 'text-sm')}>{title}</h2>
          {actions}
        </header>
      )}
      <div className={cn(dense ? 'px-4 pt-3 pb-4' : 'p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

/* ----------------------------------------------------------------- StatCard */

/** What a figure counts, in a line under it: the same on a stat card as on an Insights figure. */
export function FigureExplanation({
  children,
  as: Tag = 'p',
}: {
  children: ReactNode;
  as?: 'p' | 'dd';
}) {
  return <Tag className="mt-1 text-xs leading-relaxed opacity-55">{children}</Tag>;
}

type StatCardProps = {
  label: string;
  /** Its colour, by what the figure is about. Without one it takes the brand's, or its part's. */
  tone?: StatTone;
  value: ReactNode;
  delta?: number;
  icon?: Icon;
  spark?: number[];
  hint?: ReactNode;
  invertDelta?: boolean;
  /** What the number counts, in a plain line under it. */
  explanation?: ReactNode;
  /**
   * A number and one line, for a dashboard: the icon shrinks to the corner by the label, and the
   * explanation shows on hover (and to screen readers) instead of as a line.
   */
  compact?: boolean;
  /**
   * The list behind the number. The whole card becomes the link, so nothing inside it (the value,
   * the hint) may be a link of its own.
   */
  to?: string;
};

export function StatCard({
  label,
  tone,
  value,
  delta,
  icon: IconCmp,
  spark,
  hint,
  invertDelta,
  explanation,
  to,
  compact,
}: StatCardProps) {
  const good = delta === undefined ? undefined : invertDelta ? delta <= 0 : delta >= 0;
  // Its icon sits large and faint in the bottom-right corner, over a soft brand-tinted wash from
  // that corner; inside a dashboard part the part's own tone and strength take over.
  const className = cn(
    'relative flex flex-col overflow-hidden rounded-box border border-base-300 bg-base-100 part-wash [--wash-strength:8%] [--wash-tone:var(--color-primary)]',
    compact ? 'gap-1 px-4 py-3' : 'gap-2 p-4',
    // Clear of the icon: its 4rem and the 1rem beside it.
    { 'pr-24': IconCmp && !compact },
    to &&
      'group transition-[border-color,box-shadow] hover:border-primary/60 hover:shadow-md focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
  );
  const style = tone ? ({ '--card-tone': STAT_TONES[tone] } as CSSProperties) : undefined;
  // In compact mode the explanation is the card's tooltip, and its description for screen readers.
  const hover = compact && typeof explanation === 'string' ? { title: explanation } : {};
  const labelLine = (
    <div
      className={cn('text-sm opacity-70', {
        'underline-offset-4 group-hover:underline group-focus-visible:underline': to,
      })}
    >
      {label}
    </div>
  );
  const content = (
    <>
      {compact ? (
        <div className="flex items-center justify-between gap-2">
          {labelLine}
          {IconCmp && (
            <IconCmp
              size={18}
              className={cn('shrink-0', tone ? 'text-(--card-tone)' : 'opacity-50')}
              aria-hidden
            />
          )}
        </div>
      ) : (
        labelLine
      )}
      {IconCmp && !compact && (
        <IconCmp
          size="4rem"
          className={cn('pointer-events-none absolute right-4 bottom-4', {
            'opacity-25': !tone,
            'text-(--card-tone) opacity-45': tone,
          })}
          aria-hidden
        />
      )}
      <div className="flex items-end justify-between gap-2">
        <div className="text-2xl font-bold tracking-tight">{value}</div>
        {spark && spark.length > 1 && <Sparkline values={spark} className="h-8 w-24" />}
      </div>
      <div className="flex items-center gap-2 text-xs">
        {delta !== undefined && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 font-semibold',
              good ? 'text-success' : 'text-error',
            )}
          >
            {delta >= 0 ? <ArrowUpRight weight="bold" /> : <ArrowDownRight weight="bold" />}
            {fmtPercent(Math.abs(delta))}
          </span>
        )}
        {hint && <span className="opacity-60">{hint}</span>}
      </div>
      {explanation && !compact && <FigureExplanation>{explanation}</FigureExplanation>}
    </>
  );
  return to ? (
    <Link to={to} className={className} style={style} {...hover}>
      {content}
    </Link>
  ) : (
    <div className={className} style={style} {...hover}>
      {content}
    </div>
  );
}

/* -------------------------------------------------------------- StatusBadge */

const STATUS_TONE: Record<string, string> = {
  active: 'badge-success',
  operational: 'badge-success',
  confirmed: 'badge-success',
  issued: 'badge-success',
  earn: 'badge-success',
  approve: 'badge-success',
  scheduled: 'badge-info',
  provisioning: 'badge-info',
  pending: 'badge-warning',
  pending_review: 'badge-warning',
  awaiting_budget: 'badge-warning',
  invited: 'badge-warning',
  paused: 'badge-warning',
  degraded: 'badge-warning',
  warning: 'badge-warning',
  adjust: 'badge-warning',
  redeem: 'badge-primary',
  info: 'badge-info',
  draft: 'badge-ghost',
  ended: 'badge-ghost',
  used: 'badge-ghost',
  expired: 'badge-ghost',
  expire: 'badge-ghost',
  revoked: 'badge-ghost',
  disabled: 'badge-ghost',
  suspended: 'badge-error',
  rejected: 'badge-error',
  failed: 'badge-error',
  critical: 'badge-error',
  down: 'badge-error',
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        'badge badge-soft badge-sm whitespace-nowrap',
        STATUS_TONE[status] ?? 'badge-neutral',
        className,
      )}
    >
      {t(`components.status.${status}`, { defaultValue: toTitle(status) })}
    </span>
  );
}

/* ------------------------------------------------------------------- States */

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="alert alert-error alert-soft">
      <Warning size={20} />
      <div>
        <div className="font-semibold">{t('components.display.couldntLoadThisData')}</div>
        <div className="text-sm">
          {error instanceof Error ? error.message : t('components.display.unknownError')}
        </div>
      </div>
      {onRetry && (
        <Button className="btn-sm" onClick={onRetry}>
          {t('components.display.retry')}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon: IconCmp,
  title,
  description,
  action,
}: {
  icon?: Icon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center">
      {IconCmp && (
        <div className="mb-2 rounded-full bg-base-200 p-4">
          <IconCmp size={28} className="opacity-60" />
        </div>
      )}
      <div className="font-semibold">{title}</div>
      {description && <p className="max-w-sm text-sm opacity-60">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Horizontal usage bar, e.g. budget used / mint cap. */
export function UsageBar({
  value,
  max,
  className,
}: {
  value: number;
  max: number;
  className?: string;
}) {
  const pct = max ? Math.min(1, value / max) : 0;
  const tone = pct > 0.9 ? 'progress-error' : pct > 0.7 ? 'progress-warning' : 'progress-primary';
  return <progress className={cn('progress h-1.5', tone, className)} value={pct * 100} max={100} />;
}
