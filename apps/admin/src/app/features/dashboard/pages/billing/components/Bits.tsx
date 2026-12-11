import { useState, type ReactNode } from 'react';
import type { LicenseLimitUsage, PlatformLicenseState } from '@octap/internal-sdk';
import { Button, Modal } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { CreditCard } from 'phosphor-react';
import { TabSwitch } from '@/components/shared/TabSwitch';
import { fmtNumber, MIN_REASON, STATE_LABELS, STATE_TONES, usageTone } from '../domain';
import { useUnmatchedCount } from '../hooks';
import { t } from '@octap/shared/i18n';

export function LicenseStateBadge({ state }: { state: PlatformLicenseState }) {
  return (
    <span
      className={cn(
        'badge badge-soft whitespace-nowrap',
        STATE_TONES[state],
        // Grace needs a look before it lapses: outlined to stand apart from the other states.
        state === 'GRACE' && 'border-warning/40',
      )}
    >
      {STATE_LABELS[state]}
    </span>
  );
}

/** The gauge's half circle: centre (60, 60), radius 50. */
const GAUGE_ARC = 'M 10 60 A 50 50 0 0 1 110 60';

/** A point on the gauge's circle, `share` of the way round the half circle from the left. */
const gaugePoint = (share: number, radius: number) => ({
  x: 60 - radius * Math.cos(Math.PI * share),
  y: 60 - radius * Math.sin(Math.PI * share),
});

/**
 * One limit as a half-circle gauge: used of allowed, toned at 80% and 100%, with the 100% mark
 * where the limit runs on past it.
 */
export function UsageGauge({
  label,
  usage,
  cap = 100,
}: {
  label: string;
  usage: LicenseLimitUsage;
  /** Where the gauge ends, in percent of the limit: 110 for transactions. */
  cap?: number;
}) {
  const { used, allowed, percent } = usage;
  const tone = usageTone(percent);
  const fill = percent === null ? 0 : Math.min(100, (percent / cap) * 100);
  const tickFrom = gaugePoint(100 / cap, 41);
  const tickTo = gaugePoint(100 / cap, 59);
  return (
    <div className="flex flex-col items-center gap-1 rounded-field bg-base-200/50 px-3 pt-4 pb-3">
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={allowed ?? undefined}
        aria-valuenow={used}
        aria-valuetext={
          allowed === null
            ? t('billing.bits.usedUnlimited', { used: fmtNumber(used) })
            : t('billing.bits.usedOf', { used: fmtNumber(used), allowed: fmtNumber(allowed) })
        }
        className="relative w-full max-w-36"
      >
        <svg viewBox="0 0 120 66" className="block w-full" aria-hidden>
          <path
            d={GAUGE_ARC}
            pathLength={100}
            fill="none"
            strokeWidth={10}
            strokeLinecap="round"
            className="stroke-base-300"
          />
          {allowed !== null && fill > 0 && (
            <path
              d={GAUGE_ARC}
              pathLength={100}
              fill="none"
              strokeWidth={10}
              strokeLinecap="round"
              strokeDasharray={`${fill} 100`}
              className={cn({
                'stroke-primary': tone === 'neutral',
                'stroke-warning': tone === 'warning',
                'stroke-error': tone === 'error',
              })}
            />
          )}
          {allowed !== null && cap > 100 && (
            <line
              x1={tickFrom.x}
              y1={tickFrom.y}
              x2={tickTo.x}
              y2={tickTo.y}
              strokeWidth={2}
              className="stroke-base-content/50"
            />
          )}
        </svg>
        <span
          className={cn(
            'absolute inset-x-0 bottom-0 text-center text-xl leading-none font-bold tabular-nums',
            {
              'text-warning': tone === 'warning',
              'text-error': tone === 'error',
              'opacity-60': allowed === null,
            },
          )}
        >
          {allowed === null ? '∞' : `${percent ?? 0}%`}
        </span>
      </div>
      <span className="mt-1 text-sm font-medium">{label}</span>
      <span className="text-xs tabular-nums opacity-60">
        {allowed === null
          ? t('billing.bits.usedUnlimitedShort', { used: fmtNumber(used) })
          : `${fmtNumber(used)} / ${fmtNumber(allowed)}`}
      </span>
    </div>
  );
}

/**
 * The Observability layout: a column on the left with the switch and the page's filters, the page
 * on the right, scrolling on its own. Stacked at phone width.
 */
export function BillingLayout({
  controls,
  children,
}: {
  controls?: ReactNode;
  children: ReactNode;
}) {
  const unmatched = useUnmatchedCount();
  const count = unmatched.count ? `${unmatched.count}${unmatched.more ? '+' : ''}` : null;
  const tabs = [
    { to: '/billing/licenses', label: t('billing.bits.licenses') },
    {
      to: '/billing/transfers',
      label: t('billing.bits.transfers'),
      badge: count && (
        <span className="badge badge-warning badge-sm" aria-label={`${count} unmatched`}>
          {count}
        </span>
      ),
    },
    { to: '/billing/plans', label: t('billing.bits.plans') },
  ];
  return (
    <div className="flex flex-col gap-4 lg:h-full lg:flex-row">
      <aside className="flex w-full shrink-0 flex-col gap-4 p-1 lg:w-80 lg:overflow-y-auto">
        <TabSwitch title={t('billing.bits.billing')} icon={CreditCard} tabs={tabs} />
        {controls && <div className="flex flex-col gap-4">{controls}</div>}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col gap-5 p-1 lg:overflow-y-auto">{children}</div>
    </div>
  );
}

/** A labelled group of filters in the left column. */
export function ControlGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium opacity-70">{label}</legend>
      {children}
    </fieldset>
  );
}

/** One filter in a list of them, as in the left column: the chosen one filled in. */
export function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'flex w-full cursor-pointer items-center justify-between gap-2 rounded-field px-3 py-2.5 text-left text-sm transition-colors',
        active
          ? 'bg-primary font-semibold text-primary-content'
          : 'text-base-content/70 hover:bg-base-200 hover:text-base-content',
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** A page title with its explanation, the way the other admin pages open. */
export function PageTitle({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-sm text-base-content/60">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/**
 * A dialog for an action that must say why: the reason goes into Core's audit trail with the
 * System Admin's name. `children` holds the action's other fields.
 */
export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  tone = 'primary',
  loading,
  canConfirm = true,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  tone?: 'primary' | 'warning' | 'error';
  loading?: boolean;
  /** The other fields are valid. */
  canConfirm?: boolean;
  onConfirm: (reason: string) => void;
  children?: ReactNode;
}) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const short = reason.trim().length < MIN_REASON;
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      onExited={() => {
        setReason('');
        setTouched(false);
      }}
      title={title}
      description={description}
      footer={
        <>
          <Button className="btn-ghost" onClick={() => onOpenChange(false)}>
            {t('billing.bits.cancel')}
          </Button>
          <Button
            className={cn({
              'btn-primary': tone === 'primary',
              'btn-warning': tone === 'warning',
              'btn-error': tone === 'error',
            })}
            loading={loading}
            disabled={!canConfirm}
            onClick={() => {
              setTouched(true);
              if (!short) onConfirm(reason.trim());
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {children}
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">{t('billing.bits.reason')}</span>
          <textarea
            className={cn('textarea block min-h-20 w-full', touched && short && 'textarea-error')}
            value={reason}
            placeholder={t('billing.bits.whatHappenedAndHowYouChecked')}
            onChange={(event) => setReason(event.target.value)}
          />
          <span className={cn('text-xs', touched && short ? 'text-error' : 'opacity-60')}>
            {t('billing.bits.requiredAtLeastMinReasonCharacters', {
              MIN_REASON: MIN_REASON,
            })}
          </span>
        </label>
      </div>
    </Modal>
  );
}
