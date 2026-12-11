import { useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { ChartLineUp, Eye, LockKey, WarningCircle, type Icon } from 'phosphor-react';
import { Button, DateField } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import {
  customPeriod,
  fmtNumber,
  isForbidden,
  isoDay,
  isNotFound,
  lastPeriod,
  type PeriodChoice,
  type PeriodPreset,
} from '../domain';
import { useOrganizations } from '../hooks';
import { Select, type SelectOption } from '@/components/shared/Select';
import { TabSwitch } from '@/components/shared/TabSwitch';
import { t } from '@octap/shared/i18n';

const CUSTOM = 'custom';

const TABS = [
  {
    to: '/observability/analytics',
    get label() {
      return t('observability.bits.analytics');
    },
  },
  {
    to: '/observability/audit-log',
    get label() {
      return t('observability.bits.auditLog');
    },
  },
  {
    to: '/observability/requests',
    get label() {
      return t('observability.bits.requestLog');
    },
  },
];

/**
 * The Partners layout: a column on the left with the tabs, the page's controls and, at its foot,
 * the page's figures; the content on the right, scrolling on its own. Stacked at phone width.
 */
export function ObservabilityLayout({
  controls,
  figures,
  children,
}: {
  controls: ReactNode;
  figures?: ReactNode;
  children: ReactNode;
}) {
  const { search } = useLocation();
  return (
    <div className="flex flex-col gap-4 lg:h-full lg:flex-row">
      <aside className="flex w-full shrink-0 flex-col gap-3 p-1 lg:w-80 lg:overflow-y-auto">
        {/* The chosen organization (`?organization=`) carries from tab to tab. */}
        <TabSwitch
          title={t('observability.bits.observability')}
          icon={ChartLineUp}
          tabs={TABS}
          search={search}
        />
        <div className="flex flex-col gap-3">{controls}</div>
        {figures && (
          <div className="mt-auto flex flex-col divide-y divide-base-300 border-t border-base-300">
            {figures}
          </div>
        )}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-1 lg:overflow-y-auto">{children}</div>
    </div>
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
      <div className="min-w-0">
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="text-sm text-base-content/60">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/** The organization a page looks at, from the admin organizations list, or the whole platform. */
export function OrganizationPicker({
  value,
  onChange,
  allowPlatform = true,
  className,
}: {
  value: string | null;
  onChange: (organizationId: string | null) => void;
  /** Offer "Whole platform". The audit log is kept per organization, so it doesn't. */
  allowPlatform?: boolean;
  className?: string;
}) {
  const organizations = useOrganizations();
  const known = organizations.data?.some((org) => org.id === value);
  const options: SelectOption<string>[] = [
    ...(allowPlatform ? [{ value: '', label: t('observability.bits.wholePlatform') }] : []),
    // A link may name an organization the list hasn't loaded yet.
    ...(value && !known ? [{ value, label: organizations.isPending ? '…' : value }] : []),
    ...(organizations.data ?? []).map((org) => ({
      value: org.id,
      label: `${org.name}${org.status === 'ACTIVE' ? '' : ` (${org.status.toLowerCase().replace('_', ' ')})`}`,
    })),
  ];
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <Select
        label={t('observability.bits.organization')}
        value={value ?? (allowPlatform ? '' : null)}
        options={options}
        onChange={(id) => onChange(id || null)}
        placeholder={
          organizations.isPending
            ? t('observability.bits.loadingOrganizations')
            : t('observability.bits.chooseAnOrganization')
        }
        disabled={organizations.isPending}
      />
      {organizations.isError && (
        <span className="text-xs text-error">
          {t('observability.bits.couldntLoadTheOrganizations')}{' '}
          <button type="button" className="link" onClick={() => void organizations.refetch()}>
            {t('observability.bits.retry')}
          </button>
        </span>
      )}
    </div>
  );
}
/** Quick choices, or two dates checked against Core's longest window for this read. */
export function PeriodPicker({
  presets,
  maxDays,
  value,
  onChange,
}: {
  presets: readonly PeriodPreset[];
  maxDays: number;
  value: PeriodChoice;
  onChange: (choice: PeriodChoice) => void;
}) {
  // Read once when the picker mounts, not on every render.
  const [today] = useState(() => isoDay(Date.now()));
  const [custom, setCustom] = useState(value.preset === 'custom');
  const [first, setFirst] = useState(() => isoDay(Date.parse(value.period.from)));
  const [last, setLast] = useState(today);
  const checked = customPeriod(first, last, maxDays);

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Select
        label={t('observability.bits.period')}
        value={custom ? CUSTOM : value.preset}
        options={[
          ...presets.map((preset) => ({
            value: preset.value,
            label: t('observability.bits.lastValue', {
              value: preset.label.replace(/^1 /, ''),
            }),
          })),
          { value: CUSTOM, label: t('observability.bits.customDates') },
        ]}
        onChange={(next) => {
          if (next === CUSTOM) return setCustom(true);
          const preset = presets.find((option) => option.value === next);
          if (!preset) return;
          setCustom(false);
          onChange({ preset: preset.value, period: lastPeriod(preset.ms) });
        }}
      />
      <div className="flex max-w-full flex-wrap items-center gap-2">
        {custom && (
          <form
            className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (checked.period) onChange({ preset: 'custom', period: checked.period });
            }}
          >
            <DateField
              label={t('observability.bits.from')}
              labelClassName="sr-only"
              size="sm"
              className="w-full"
              value={first}
              max={last}
              onValueChange={setFirst}
            />
            <span className="text-sm opacity-60">{t('observability.bits.to')}</span>
            <DateField
              label={t('observability.bits.to2')}
              labelClassName="sr-only"
              size="sm"
              className="w-full"
              value={last}
              min={first}
              max={today}
              onValueChange={setLast}
            />
            <Button
              type="submit"
              className="btn-primary btn-sm col-span-3"
              disabled={!checked.period}
            >
              {t('observability.bits.apply')}
            </Button>
            {checked.error && (
              <p role="alert" className="col-span-3 text-xs text-error">
                {checked.error}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

/** Tells the System Admin, before they read, that the organization will see the read. */
export function RecordedNotice({ children }: { children: ReactNode }) {
  return (
    <p role="note" className="alert alert-info alert-soft py-2 text-sm">
      <Eye size={18} aria-hidden className="shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function Loading({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn('flex min-h-48 items-center justify-center', className)}>
      <span className="loading loading-spinner loading-lg" role="status" aria-label={label} />
    </div>
  );
}

export function EmptyState({
  icon: StateIcon,
  title,
  children,
}: {
  icon: Icon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-box border border-dashed border-base-300 p-6 text-center">
      <StateIcon size={40} className="opacity-40" aria-hidden />
      <p className="font-semibold">{title}</p>
      {children && <p className="max-w-md text-sm opacity-60">{children}</p>}
    </div>
  );
}

/**
 * Why a read failed: Core refused it (the account is no longer a System Admin), the thing is
 * gone, or something else, with a retry.
 */
export function ErrorState({
  error,
  what,
  onRetry,
}: {
  error: unknown;
  /** What couldn't be loaded, such as "the audit log". */
  what: string;
  onRetry: () => void;
}) {
  if (isForbidden(error)) {
    return (
      <div
        role="alert"
        className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-box border border-error/30 bg-error/5 p-6 text-center"
      >
        <LockKey size={40} className="text-error" aria-hidden />
        <p className="font-semibold">
          {t('observability.bits.youDontHaveAccessToWhat', {
            what: what,
          })}
        </p>
        <p className="max-w-md text-sm opacity-70">
          {t('observability.bits.onlyASystemAdminCanRead')}
        </p>
      </div>
    );
  }
  return (
    <div role="alert" className="alert alert-error alert-soft">
      <WarningCircle size={20} aria-hidden />
      <span>
        {isNotFound(error)
          ? t('observability.bits.couldntFindWhatItMayHave', {
              what: what,
            })
          : t('observability.bits.couldntLoadWhat', {
              what: what,
            })}
      </span>
      <Button className="btn-sm" onClick={onRetry}>
        {t('observability.bits.retry')}
      </Button>
    </div>
  );
}

type Tone = 'good' | 'warning' | 'error';

const toneClass = (tone?: Tone) => ({
  'text-success': tone === 'good',
  'text-warning': tone === 'warning',
  'text-error': tone === 'error',
});

/** One figure: its label, its value, and a short note under it. */
export function Figure({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: Tone;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-sm text-base-content/70">{label}</dt>
      <dd className={cn('text-lg leading-tight font-bold tabular-nums', toneClass(tone))}>
        {value}
      </dd>
      {note && <dd className="text-sm text-base-content/60 tabular-nums">{note}</dd>}
    </div>
  );
}

/** A figure on one line, label left and value right, closing a group: "Expired unused 0". */
export function FigureLine({ label, value, tone }: { label: string; value: string; tone?: Tone }) {
  return (
    <div className="col-span-2 flex items-baseline justify-between gap-3 border-t border-base-300 pt-3">
      <dt className="text-sm text-base-content/70">{label}</dt>
      <dd className={cn('font-bold tabular-nums', toneClass(tone))}>{value}</dd>
    </div>
  );
}

function GroupTitle({ icon: GroupIcon, title }: { icon: Icon; title: string }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-semibold text-base-content/80">
      <GroupIcon size={16} weight="fill" className="text-primary" aria-hidden />
      {title}
    </h2>
  );
}

/** A section of the figures card: a heading over two columns of figures. */
export function FigureGroup({
  icon,
  title,
  children,
}: {
  icon: Icon;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 py-4">
      <GroupTitle icon={icon} title={title} />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4">{children}</dl>
    </section>
  );
}

/** A section of the figures card with a single figure: the number large, what it counts beside it. */
export function FigureHeadline({
  icon,
  title,
  label,
  value,
  note,
}: {
  icon: Icon;
  title: string;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <section className="flex flex-col gap-2 py-4">
      <div className="flex items-center justify-between gap-3">
        <GroupTitle icon={icon} title={title} />
        <span className="text-sm text-base-content/70">{label}</span>
      </div>
      <div className="flex items-end justify-between gap-3">
        <span className="text-3xl leading-none font-bold tabular-nums">{value}</span>
        <span className="text-right text-sm text-base-content/60">{note}</span>
      </div>
    </section>
  );
}

/** A card with a heading, for a chart or a list. */
export function Panel({
  title,
  description,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn('min-w-0 rounded-box border border-base-300 bg-base-100 p-4', className)}
    >
      <h2 className="font-semibold">{title}</h2>
      {description && <p className="mb-3 text-xs opacity-60">{description}</p>}
      {children}
    </section>
  );
}

/** A heading over a table, without a card: the table's own border is enough. */
export function Section({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('flex min-w-0 flex-col gap-3', className)}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold">{title}</h2>
          {description && <p className="text-xs opacity-60">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-end gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

/** "1–50 of 312", with Previous and Next, for Core's page-numbered lists (pages from 1). */
export function Pager({
  page,
  pageSize,
  shown,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  shown: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const first = (page - 1) * pageSize;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="opacity-60">
        {total
          ? t('common.range', { from: first + 1, to: first + shown, total: fmtNumber(total) })
          : t('observability.bits.none')}
      </span>
      <div className="join">
        <Button className="btn-sm join-item" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {t('observability.bits.previous')}
        </Button>
        <Button
          className="btn-sm join-item"
          disabled={first + shown >= total}
          onClick={() => onPage(page + 1)}
        >
          {t('observability.bits.next')}
        </Button>
      </div>
    </div>
  );
}
