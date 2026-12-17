import { useState, type ReactNode } from 'react';
import { PageHeading } from '@octap/shared/frame';
import { Link, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import {
  ArrowClockwise,
  ArrowRight,
  Bank,
  CheckCircle,
  ClipboardText,
  Heartbeat,
  IdentificationCard,
  ListChecks,
  Megaphone,
  Ticket,
  WarningOctagon,
  PaperPlaneTilt,
  type Icon,
  Buildings,
  Coins,
  Gift,
  UsersThree,
  Hourglass,
  Clock,
  Lightning,
  Gauge,
} from 'phosphor-react';
import type { OpenItemCountsByKind } from '@octap/internal-sdk';
import { Button, FigureCard, type StatTone } from '@octap/shared/components';
import { TableCard } from '@/components/shared/TableCard';
import { FlowChart, SeriesChart } from '@octap/shared/components/charts';
import { NO_REQUEST_FILTERS } from '@octap/shared/request-log';
import { cn } from '@octap/shared/utils';

import type { ChangeRequest } from '../../requests/types';
import { useChangeRequests } from '../../requests/hooks';
import { requestTypeLabel } from '../../requests/labels';
import { requestsPath } from '../../requests/queue';
import { usePlatformNotificationSummary } from '../../notifications/hooks';
import { ErrorState, Panel } from '../../observability/components/Bits';
import {
  ANALYTICS_PERIODS,
  ERROR_RATE_WATCH,
  fmtBucket,
  fmtDay,
  fmtFullDay,
  fmtLatency,
  fmtNumber,
  fmtRate,
  lastPeriod,
  REQUEST_LOG_PERIODS,
} from '../../observability/domain';
import {
  usePlatformSummary,
  useRequestLogSummary,
  useRequestLogTimeseries,
  type RequestLogScope,
} from '../../observability/hooks';
import { useLicenseCount, usePlatformHealth } from '../hooks';
import { dateFnsLocale, dateFormat, t } from '@octap/shared/i18n';

type Tone = 'error' | 'warning' | 'info';

interface Attention {
  key: string;
  icon: Icon;
  label: string;
  count: number;
  /** Where it is dealt with; without one, the item shows but opens nothing. */
  to?: string;
  tone: Tone;
}

const TONE_TEXT: Record<Tone, string> = {
  error: 'text-error',
  warning: 'text-warning',
  info: 'text-info',
};
const TONE_TILE: Record<Tone, string> = {
  error: 'bg-error/10 text-error',
  warning: 'bg-warning/10 text-warning',
  info: 'bg-info/10 text-info',
};

/** Core's open-item kinds, worded for a System Admin, with where each is dealt with. */
const OPEN_ITEMS: Array<{
  kind: keyof OpenItemCountsByKind;
  icon: Icon;
  label: string;
  to: string;
  tone: Tone;
}> = [
  {
    kind: 'organizationApplication',
    icon: ClipboardText,
    get label() {
      return t('overview.dashboardOverview.organizationApplicationsToReview');
    },

    to: requestsPath(),
    tone: 'warning',
  },
  {
    kind: 'changeRequest',
    icon: ListChecks,
    get label() {
      return t('overview.dashboardOverview.changeRequestsToReview');
    },

    to: requestsPath(),
    tone: 'warning',
  },
  {
    kind: 'paymentTransfer',
    icon: Bank,
    get label() {
      return t('overview.dashboardOverview.bankTransfersToMatch');
    },

    to: '/billing/transfers',
    tone: 'warning',
  },
  {
    kind: 'paymentUnderpaid',
    icon: Bank,
    get label() {
      return t('overview.dashboardOverview.licenceOrdersUnderpaid');
    },

    to: '/billing/transfers',
    tone: 'warning',
  },
  {
    kind: 'licenseRenewal',
    icon: IdentificationCard,
    get label() {
      return t('overview.dashboardOverview.licenceRenewalsDue');
    },

    to: '/billing/licenses',
    tone: 'info',
  },
  {
    kind: 'voucherPublishFailed',
    icon: Ticket,
    get label() {
      return t('overview.dashboardOverview.vouchersThatFailedToPublish');
    },

    to: '/notifications',
    tone: 'error',
  },
  {
    kind: 'voucherApproval',
    icon: Ticket,
    get label() {
      return t('overview.dashboardOverview.vouchersWaitingForApproval');
    },

    to: '/notifications',
    tone: 'info',
  },
  {
    kind: 'campaignApproval',
    icon: Megaphone,
    get label() {
      return t('overview.dashboardOverview.campaignsWaitingForApproval');
    },

    to: '/notifications',
    tone: 'info',
  },
];

/** Background work owed for longer than this counts as running behind. */
const WORKER_BEHIND_SECONDS = 300;

const DAY_MS = 86_400_000;

export function DashboardOverview() {
  const queryClient = useQueryClient();
  const [loadedAt, setLoadedAt] = useState(() => new Date());
  // Fixed when the page opens, so the reads keep one key; Reload moves them on.
  const [analyticsPeriod, setAnalyticsPeriod] = useState(() => lastPeriod(30 * DAY_MS));
  const [trafficPeriod, setTrafficPeriod] = useState(() => lastPeriod(DAY_MS));
  const [reloading, setReloading] = useState(false);

  const reload = async () => {
    setReloading(true);
    setAnalyticsPeriod(lastPeriod(30 * DAY_MS));
    setTrafficPeriod(lastPeriod(DAY_MS));
    await queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[0] !== 'session',
    });
    setLoadedAt(new Date());
    setReloading(false);
  };

  const trafficScope: RequestLogScope = {
    organizationId: null,
    period: trafficPeriod,
    filters: NO_REQUEST_FILTERS,
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-end gap-3">
        <PageHeading
          title={t('overview.dashboardOverview.dashboard')}
          description={t('overview.dashboardOverview.whatNeedsYouNowThenHow')}
        />
        <div className="flex items-center gap-3">
          <span className="text-xs text-base-content/60">
            {t('overview.dashboardOverview.updatedLoadedat', {
              loadedAt: formatDistanceToNow(loadedAt, { addSuffix: true, locale: dateFnsLocale() }),
            })}
          </span>
          <Button icon={ArrowClockwise} loading={reloading} onClick={() => void reload()}>
            {t('overview.dashboardOverview.reload')}
          </Button>
        </div>
      </header>

      <NeedsYou trafficScope={trafficScope} />

      <section className="grid gap-3 xl:grid-cols-3">
        <PlatformActivity period={analyticsPeriod} className="xl:col-span-2" />
        <Health />
      </section>

      <section className="grid gap-3 xl:grid-cols-2">
        <Traffic scope={trafficScope} />
        <PendingRequests />
      </section>
    </div>
  );
}

/* ------------------------------------------------------------ Needs you now */

function NeedsYou({ trafficScope }: { trafficScope: RequestLogScope }) {
  const summary = usePlatformNotificationSummary();
  const grace = useLicenseCount({ state: 'GRACE' });
  const ending = useLicenseCount({ state: 'ACTIVE', expiresWithinDays: 30 });
  const health = usePlatformHealth();
  const traffic = useRequestLogSummary(trafficScope);

  const byKind = summary.data?.openItems.byKind ?? {};
  const lag = health.data?.workerLag;
  const totals = traffic.data?.totals;

  const items: Attention[] = [
    ...(health.data && health.data.status !== 'ok'
      ? [
          {
            key: 'health',
            icon: Heartbeat,
            label:
              health.data.status === 'down'
                ? t('overview.dashboardOverview.coreIsDown')
                : t('overview.dashboardOverview.coreIsDegraded'),
            count: 1,
            to: '/dashboard',
            tone: 'error' as const,
          },
        ]
      : []),
    {
      key: 'server-errors',
      icon: WarningOctagon,
      label: t('overview.dashboardOverview.serverErrorsInTheLast24'),
      count: totals?.serverErrors ?? 0,
      to: '/observability/requests',
      tone: 'error',
    },
    {
      key: 'dead-letters',
      icon: PaperPlaneTilt,
      label: t('overview.dashboardOverview.webhookDeliveriesGivenUpOn'),
      count: lag?.webhookDeliveries.deadLettered ?? 0,
      // The back-office has no page for webhook deliveries yet.
      tone: 'error',
    },
    ...OPEN_ITEMS.map(({ kind, ...item }) => ({ ...item, key: kind, count: byKind[kind] ?? 0 })),
    {
      key: 'grace',
      icon: IdentificationCard,
      label: t('overview.dashboardOverview.licencesInGrace'),
      count: grace.data ?? 0,
      to: '/billing/licenses',
      tone: 'warning',
    },
    {
      key: 'ending',
      icon: IdentificationCard,
      label: t('overview.dashboardOverview.licencesEndingWithin30Days'),
      count: ending.data ?? 0,
      to: '/billing/licenses',
      tone: 'info',
    },
  ];
  const shown = items.filter((item) => item.count > 0);
  const failed = [summary, grace, ending].filter((query) => query.isError);
  const loading = summary.isPending || grace.isPending || ending.isPending;

  return (
    <section aria-labelledby="needs-you" className="flex flex-col gap-3">
      <SectionTitle id="needs-you" title={t('overview.dashboardOverview.needsYouNow')} />
      {failed.length > 0 ? (
        <ErrorState
          error={failed[0].error}
          what={t('overview.dashboardOverview.whatNeedsYou')}
          onRetry={() => failed.forEach((query) => void query.refetch())}
        />
      ) : loading ? (
        <div className="h-24 animate-pulse rounded-box bg-base-200" />
      ) : shown.length === 0 ? (
        <p className="flex items-center gap-2 rounded-box border border-base-300 px-4 py-5 text-sm">
          <CheckCircle size={20} weight="fill" className="text-success" aria-hidden />
          {t('overview.dashboardOverview.nothingNeedsYouRightNow')}
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
          {shown.map((item) => (
            <li key={item.key}>
              {item.to ? (
                <Link to={item.to} className={cn(ITEM_CLASS, ITEM_LINK_CLASS)}>
                  <AttentionBody item={item} />
                </Link>
              ) : (
                <div className={ITEM_CLASS}>
                  <AttentionBody item={item} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const ITEM_CLASS = 'group flex items-center gap-3 rounded-box border border-base-300 px-3 py-2';
const ITEM_LINK_CLASS = 'transition-colors hover:border-primary/40 hover:bg-primary/5';

function AttentionBody({ item }: { item: Attention }) {
  return (
    <>
      <span className={cn('grid size-9 place-items-center rounded-field', TONE_TILE[item.tone])}>
        <item.icon size={20} weight="bold" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 text-sm">{item.label}</span>
      <span className={cn('text-2xl font-bold tabular-nums', TONE_TEXT[item.tone])}>
        {item.key === 'health' ? '' : fmtNumber(item.count)}
      </span>
      {item.to && (
        <ArrowRight
          size={16}
          className="text-base-content/40 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      )}
    </>
  );
}

/* ---------------------------------------------------------- Platform activity */

function PlatformActivity({
  period,
  className,
}: {
  period: { from: string; to: string };
  className?: string;
}) {
  const summary = usePlatformSummary(period, true);
  const data = summary.data;
  return (
    <Panel
      className={className}
      title={
        <TitleLink
          to="/observability/analytics"
          title={t('overview.dashboardOverview.pointsAcrossThePlatform')}
        />
      }
      description={t('overview.dashboardOverview.lastLabelEveryOrganization', {
        label: ANALYTICS_PERIODS.presets[1].label,
      })}
    >
      <dl className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat
          label={t('overview.dashboardOverview.activeOrganizations')}
          hue="violet"
          icon={Buildings}
          value={data?.activeOrganizations}
        />
        <Stat
          label={t('overview.dashboardOverview.pointsEarned')}
          hue="teal"
          icon={Coins}
          value={data?.circulation.earned}
        />
        <Stat
          label={t('overview.dashboardOverview.pointsRedeemed')}
          hue="teal"
          icon={Gift}
          value={data?.circulation.redeemed}
        />
        <Stat
          label={t('overview.dashboardOverview.activeMembers')}
          hue="violet"
          icon={UsersThree}
          value={data?.engagement.activeMembers}
          note={
            data &&
            t('overview.dashboardOverview.ofEnrolled', {
              n: fmtNumber(data.engagement.enrolledMembers),
            })
          }
        />
        <Stat
          label={t('overview.dashboardOverview.vouchersClaimed')}
          hue="blue"
          icon={Ticket}
          value={data?.vouchers.claimed}
          note={
            data &&
            t('overview.dashboardOverview.nRedeemed', { n: fmtNumber(data.vouchers.redeemed) })
          }
        />
      </dl>
      <FlowChart
        data={(data?.dailyTrend ?? []).map((day) => ({
          label: fmtDay(day.start),
          detail: fmtFullDay(day.start),
          inflow: day.earned,
          outflow: day.redeemed,
        }))}
        label={t('overview.dashboardOverview.pointsEarnedAndRedeemedPerDay')}
        inflowLabel={t('overview.dashboardOverview.earned')}
        outflowLabel={t('overview.dashboardOverview.redeemed')}
        netLabel={t('overview.dashboardOverview.net')}
        height={220}
        loading={summary.isPending}
        error={summary.error}
        onRetry={() => void summary.refetch()}
        emptyMessage={t('overview.dashboardOverview.noPointsMovedInThisPeriod')}
      />
    </Panel>
  );
}

/* ------------------------------------------------------------------- Health */

const fmtAge = (seconds: number | null | undefined) => {
  if (seconds == null) return t('overview.dashboardOverview.none');
  if (seconds < 60) return t('overview.dashboardOverview.nSeconds', { n: Math.round(seconds) });
  if (seconds < 3600)
    return t('overview.dashboardOverview.nMinutes', { n: Math.round(seconds / 60) });
  return t('overview.dashboardOverview.nHours', { n: Math.round(seconds / 3600) });
};

/** Core's dependency checks, named as the status bar names them. */
const CHECKS = [
  { name: 'database', label: () => t('components.statusBar.database') },
  { name: 'redis', label: () => t('components.statusBar.redis') },
  { name: 'sui', label: () => t('components.statusBar.verification') },
] as const;

function Health() {
  const health = usePlatformHealth();
  const data = health.data;
  const lag = data?.workerLag;
  const behind = (lag?.operations.oldestWorkerOwedAgeSeconds ?? 0) > WORKER_BEHIND_SECONDS;
  const status = data?.status;

  return (
    <Panel
      title={
        <span className="flex items-center justify-between gap-2">
          {t('overview.dashboardOverview.coreHealth')}
          {status && (
            <span
              className={cn(
                'badge badge-sm gap-1',
                status === 'ok'
                  ? 'badge-success'
                  : status === 'down'
                    ? 'badge-error'
                    : 'badge-warning',
              )}
            >
              <Heartbeat size={12} weight="bold" aria-hidden />
              {status === 'ok'
                ? t('overview.dashboardOverview.allSystemsNormal')
                : status === 'down'
                  ? t('overview.dashboardOverview.down')
                  : t('overview.dashboardOverview.slow')}
            </span>
          )}
        </span>
      }
      description={
        data
          ? t('overview.dashboardOverview.checkedValue', {
              value: dateFormat({
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }).format(new Date(data.checkedAt)),
            })
          : undefined
      }
    >
      {!data && health.isError ? (
        <ErrorState
          error={health.error}
          what={t('overview.dashboardOverview.theSystemHealth')}
          onRetry={() => void health.refetch()}
        />
      ) : !data ? (
        <div className="h-48 animate-pulse rounded-field bg-base-200" />
      ) : (
        <div className="flex flex-col gap-4">
          <dl className="grid grid-cols-3 gap-3">
            {CHECKS.map(({ name, label }) => {
              const check = data.checks[name];
              return (
                <div key={name} className="flex flex-col gap-0.5">
                  <dt className="text-xs text-base-content/70">{label()}</dt>
                  <dd
                    className={cn(
                      'font-semibold tabular-nums',
                      check.status === 'down' && 'text-error',
                    )}
                  >
                    {check.status === 'down'
                      ? t('overview.dashboardOverview.down')
                      : `${check.latencyMs} ms`}
                  </dd>
                </div>
              );
            })}
          </dl>
          <div className="divider my-0" />
          <dl className="grid grid-cols-2 gap-3">
            <Stat
              label={t('overview.dashboardOverview.oldestWorkWaiting')}
              hue="amber"
              icon={Hourglass}
              text={fmtAge(lag?.operations.oldestWorkerOwedAgeSeconds)}
              tone={behind ? 'warning' : undefined}
            />
            <Stat
              label={t('overview.dashboardOverview.webhooksDue')}
              hue="blue"
              icon={PaperPlaneTilt}
              value={lag?.webhookDeliveries.due}
            />
            <Stat
              label={t('overview.dashboardOverview.oldestWebhookDue')}
              hue="amber"
              icon={Clock}
              text={fmtAge(lag?.webhookDeliveries.oldestDueAgeSeconds)}
            />
            <Stat
              label={t('overview.dashboardOverview.givenUpOn')}
              hue="red"
              icon={WarningOctagon}
              value={lag?.webhookDeliveries.deadLettered}
              tone={(lag?.webhookDeliveries.deadLettered ?? 0) > 0 ? 'error' : undefined}
            />
          </dl>
        </div>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ Traffic */

function Traffic({ scope }: { scope: RequestLogScope }) {
  const summary = useRequestLogSummary(scope);
  const series = useRequestLogTimeseries(scope);
  const totals = summary.data?.totals;
  return (
    <Panel
      title={
        <TitleLink
          to="/observability/request-log"
          title={t('overview.dashboardOverview.apiCalls')}
        />
      }
      description={t('overview.dashboardOverview.lastLabelEveryOrganization', {
        label: REQUEST_LOG_PERIODS.presets[1].label,
      })}
    >
      <dl className="mb-3 grid grid-cols-3 gap-3">
        <Stat
          label={t('overview.dashboardOverview.calls')}
          hue="blue"
          icon={Lightning}
          value={totals?.requests}
        />
        <Stat
          label={t('overview.dashboardOverview.errorRate')}
          hue="red"
          icon={WarningOctagon}
          text={totals && fmtRate(totals.errorRate)}
          tone={totals && totals.errorRate >= ERROR_RATE_WATCH ? 'error' : undefined}
        />
        <Stat
          label={t('overview.dashboardOverview.p95Latency')}
          hue="amber"
          icon={Gauge}
          text={totals && fmtLatency(totals.latencyMs.p95)}
        />
      </dl>
      <SeriesChart
        data={
          series.data?.buckets.map((bucket) => ({
            label: fmtBucket(bucket.start, series.data.interval),
            values: [bucket.succeeded, bucket.clientErrors, bucket.serverErrors],
          })) ?? []
        }
        series={[
          { name: t('overview.dashboardOverview.succeeded'), type: 'bar' },
          { name: '4xx', type: 'bar' },
          { name: '5xx', type: 'bar' },
        ]}
        label={t('overview.dashboardOverview.apiCallsOverTime')}
        height={200}
        loading={!series.data}
        error={series.error}
        onRetry={() => void series.refetch()}
        emptyMessage={t('overview.dashboardOverview.noCallsInThisPeriod')}
      />
    </Panel>
  );
}

/* --------------------------------------------------------- Pending requests */

function PendingRequests() {
  const navigate = useNavigate();
  const requests = useChangeRequests();
  const pending = (requests.data ?? [])
    .filter((request) => request.status === 'PENDING')
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const open = (id: string) => navigate(requestsPath({ id }));

  return (
    <Panel
      title={
        <TitleLink
          to={requestsPath()}
          title={t('overview.dashboardOverview.oldestRequestsWaiting')}
        />
      }
      description={
        requests.data
          ? t('overview.dashboardOverview.lengthWaitingForReview', {
              length: fmtNumber(pending.length),
            })
          : requests.isError
            ? undefined
            : t('overview.dashboardOverview.loadingRequests')
      }
    >
      {requests.isError ? (
        <ErrorState
          error={requests.error}
          what={t('overview.dashboardOverview.theRequests')}
          onRetry={() => void requests.refetch()}
        />
      ) : (
        <TableCard<ChangeRequest>
          data={pending.slice(0, 5)}
          rowProps={(request) => ({
            tabIndex: 0,
            className: 'cursor-pointer hover:bg-primary/5',
            onClick: () => open(request.id),
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                open(request.id);
              }
            },
          })}
          emptyMessage={
            requests.isPending
              ? t('overview.dashboardOverview.loadingRequests')
              : t('overview.dashboardOverview.noRequestsAreWaitingForReview')
          }
          columns={[
            {
              accessorKey: 'requestType',
              header: () => t('overview.dashboardOverview.request'),
              cell: ({ row }) => (
                <div className="flex flex-col">
                  <span className="font-semibold">
                    {requestTypeLabel(row.original.requestType)}
                  </span>
                  <span className="text-xs text-base-content/70">
                    {row.original.organizationName ||
                      t('overview.dashboardOverview.newOrganization')}
                  </span>
                </div>
              ),
            },
            {
              accessorKey: 'requesterEmail',
              header: () => t('overview.dashboardOverview.requestedBy'),
              cell: ({ row }) => row.original.initialOwnerName || row.original.requesterEmail,
            },
            {
              accessorKey: 'createdAt',
              header: () => t('overview.dashboardOverview.waiting'),
              cell: ({ getValue }) =>
                formatDistanceToNow(new Date(getValue<string>()), {
                  locale: dateFnsLocale(),
                }),
            },
          ]}
        />
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------- Pieces */

function SectionTitle({ id, title }: { id: string; title: string }) {
  return (
    <h2 id={id} className="text-base font-bold">
      {title}
    </h2>
  );
}

function TitleLink({ to, title }: { to: string; title: string }) {
  return (
    <Link to={to} className="group inline-flex items-center gap-1.5 hover:text-primary">
      {title}
      <ArrowRight
        size={14}
        className="text-base-content/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
        aria-hidden
      />
    </Link>
  );
}

/** One figure in its own card: a label over a number, with an optional note. */
function Stat({
  label,
  value,
  text,
  note,
  tone,
  hue,
  icon,
}: {
  /** The card's colour, by what the figure is about. */
  hue: StatTone;
  icon: Icon;
  label: string;
  value?: number;
  /** Already formatted, in place of `value`. */
  text?: string;
  note?: ReactNode;
  tone?: 'error' | 'warning';
}) {
  const shown = text ?? (value === undefined ? undefined : fmtNumber(value));
  return (
    <FigureCard
      label={label}
      tone={hue}
      icon={icon}
      note={note}
      valueClassName={cn({ 'text-error': tone === 'error', 'text-warning': tone === 'warning' })}
      value={shown ?? <span className="inline-block h-6 w-14 animate-pulse rounded bg-base-200" />}
    />
  );
}
