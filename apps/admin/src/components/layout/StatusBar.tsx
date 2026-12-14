import { useSyncExternalStore } from 'react';
import { Popover } from '@base-ui/react/popover';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import {
  ArrowClockwise,
  CheckCircle,
  Question,
  Warning,
  WarningCircle,
  WifiSlash,
  type Icon,
} from 'phosphor-react';
import type {
  DependencyCheck,
  HealthChecks,
  PlatformHealthReportResponse,
  WorkerLag,
} from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { dateFnsLocale, t } from '@octap/shared/i18n';

type SystemState = 'checking' | 'ok' | 'degraded' | 'down' | 'offline' | 'unknown';
type Health = UseQueryResult<PlatformHealthReportResponse, Error>;

/**
 * Core's dependency checks, in the order they're shown, with their names. A Record, so adding a
 * check to `HealthChecks` without naming it here is a compile error.
 */
const SERVICE_LABELS: Record<keyof HealthChecks, string> = {
  get database() {
    return t('components.statusBar.database');
  },
  get redis() {
    return t('components.statusBar.redis');
  },
  get sui() {
    return t('components.statusBar.verification');
  },
};
const SERVICES = Object.keys(SERVICE_LABELS) as (keyof HealthChecks)[];

const barWarning = 'bg-[color-mix(in_oklab,var(--color-warning)_12%,var(--color-base-100))]';
const barError = 'bg-[color-mix(in_oklab,var(--color-error)_10%,var(--color-base-100))]';
const triggerClass =
  'flex items-center gap-2 px-4 outline-none hover:bg-base-300 focus-visible:bg-base-300';
const popupClass =
  'w-140 max-w-[calc(100vw-2rem)] origin-(--transform-origin) ml-4 rounded-box border border-base-300 bg-base-100 p-3 text-sm shadow-lg outline-none transition-[scale,opacity] duration-(--motion-fast) ease-enter data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0';

/** Each state's icon, icon color and the tint of the bar behind it. */
const TONES: Record<SystemState, { icon?: Icon; iconClass: string; bar: string }> = {
  checking: { iconClass: '', bar: 'bg-base-200' },
  ok: { icon: CheckCircle, iconClass: 'text-success', bar: 'bg-base-200' },
  degraded: { icon: Warning, iconClass: 'text-warning', bar: barWarning },
  down: { icon: WarningCircle, iconClass: 'text-error', bar: barError },
  offline: { icon: WifiSlash, iconClass: 'text-warning', bar: barWarning },
  unknown: { icon: Question, iconClass: 'opacity-60', bar: 'bg-base-200' },
};

const STATES: Record<SystemState, { title: string; detail: string }> = {
  checking: {
    get title() {
      return t('components.statusBar.checkingStatus');
    },
    get detail() {
      return t('components.statusBar.askingOctapHowItIsDoing');
    },
  },
  ok: {
    get title() {
      return t('components.statusBar.allSystemsNormal');
    },
    get detail() {
      return t('components.statusBar.everyServiceOctapDependsOnIs');
    },
  },
  // Core reports degraded for a slow dependency or workers falling behind, not only the chain.
  degraded: {
    get title() {
      return t('components.statusBar.someServicesAreSlow');
    },
    get detail() {
      return t('components.statusBar.everythingWorksButSomeActionsMay');
    },
  },
  down: {
    get title() {
      return t('components.statusBar.octapIsPartlyUnavailable');
    },
    get detail() {
      return t('components.statusBar.someActionsWontWorkUntilIts');
    },
  },
  offline: {
    get title() {
      return t('components.statusBar.youreOffline');
    },
    get detail() {
      return t('components.statusBar.changesWontSaveUntilYouReconnect');
    },
  },
  unknown: {
    get title() {
      return t('components.statusBar.statusUnavailable');
    },
    get detail() {
      return t('components.statusBar.theHealthCheckDidntAnswerEverything');
    },
  },
};

/** Whether the browser is online, kept up to date. */
function subscribeOnline(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}
function useOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

/** A duration in seconds as a short text, such as "45 s", "12 min" or "3 h". */
function age(seconds: number | null) {
  if (seconds == null) return t('components.statusBar.none');
  if (seconds < 60) return t('components.statusBar.nSeconds', { n: Math.round(seconds) });
  if (seconds < 3600) return t('components.statusBar.nMinutes', { n: Math.round(seconds / 60) });
  return t('components.statusBar.nHours', { n: Math.round(seconds / 3600) });
}

/** What the bar shows: offline first, then the report, then whether it could be read. */
function stateOf(health: Health, online: boolean): SystemState {
  if (!online) return 'offline';
  if (health.isPending) return 'checking';
  if (health.isError || !health.data) return 'unknown';
  return health.data.status;
}

function StateIcon({ state, size }: { state: SystemState; size: number }) {
  const { icon: ToneIcon, iconClass } = TONES[state];
  return ToneIcon ? (
    <ToneIcon size={size} weight="fill" className={cn('shrink-0', iconClass)} aria-hidden />
  ) : (
    <span className="loading loading-spinner loading-xs shrink-0" aria-hidden />
  );
}

/** One dependency: up with its latency, or down with Core's error. */
function ServiceRow({ label, check }: { label: string; check: DependencyCheck }) {
  const up = check.status === 'up';
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <dt className="flex items-center gap-2 opacity-70">
          <span
            aria-hidden
            className={cn('status', { 'status-success': up, 'status-error': !up })}
          />
          {label}
        </dt>
        <dd className="flex items-center gap-2 font-medium">
          {up && (
            <span className="font-normal tabular-nums opacity-60">
              {t('components.statusBar.latencymsMs', {
                latencyMs: Math.round(check.latencyMs),
              })}
            </span>
          )}
          <span className={cn({ 'text-success': up, 'text-error': !up })}>
            {up ? t('components.statusBar.working') : t('components.statusBar.notResponding')}
          </span>
        </dd>
      </div>
      {check.error && <p className="mt-0.5 text-xs wrap-break-words text-error">{check.error}</p>}
    </div>
  );
}

function LagRow({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="truncate opacity-70">{label}</dt>
      <dd className={cn('shrink-0 tabular-nums', { 'font-medium text-warning': warn })}>{value}</dd>
    </div>
  );
}

/** How far Core's workers are behind: owed operations, webhook deliveries and the indexer. */
function WorkerRows({ lag }: { lag: WorkerLag }) {
  const webhooks = lag.webhookDeliveries;
  return (
    <dl className="mt-3 flex flex-col gap-1.5 border-t border-base-300 pt-3">
      <LagRow
        label={t('components.statusBar.oldestPendingOperation')}
        value={age(lag.operations.oldestWorkerOwedAgeSeconds)}
      />
      <LagRow
        label={t('components.statusBar.webhooksDue')}
        value={t('components.statusBar.dueOfPending', {
          due: webhooks.due,
          pending: webhooks.pending,
        })}
      />
      <LagRow
        label={t('components.statusBar.webhooksFailedForGood')}
        value={String(webhooks.deadLettered)}
        warn={webhooks.deadLettered > 0}
      />
      {lag.indexer.map((stream) => (
        <LagRow
          key={stream.streamName}
          label={t('components.statusBar.indexerStreamname', {
            streamName: stream.streamName,
          })}
          value={
            stream.checkpointsBehind == null
              ? t('components.statusBar.updatedAgo', { age: age(stream.sinceUpdateSeconds) })
              : t('components.statusBar.checkpointsBehind', { n: stream.checkpointsBehind })
          }
        />
      ))}
    </dl>
  );
}

/** The popover's body for the current state. */
function Details({ state, health }: { state: SystemState; health: Health }) {
  const report = health.data;
  const down = report ? SERVICES.filter((key) => report.checks[key].status === 'down') : [];
  const detail =
    state === 'down' && down.length
      ? t('components.statusBar.notRespondingValueDetail', {
          value: down.map((key) => SERVICE_LABELS[key]).join(', '),
          detail: STATES.down.detail,
        })
      : STATES[state].detail;

  return (
    <>
      <Popover.Title className="flex items-center gap-2 font-semibold">
        <StateIcon state={state} size={16} />
        {STATES[state].title}
      </Popover.Title>
      <Popover.Description className="mt-1 opacity-70">{detail}</Popover.Description>

      {state === 'unknown' && health.error && (
        <p className="mt-2 text-xs wrap-break-words text-error">{health.error.message}</p>
      )}

      {report && (
        <>
          <dl className="mt-3 flex flex-col gap-1.5 border-t border-base-300 pt-3">
            {SERVICES.map((key) => (
              <ServiceRow key={key} label={SERVICE_LABELS[key]} check={report.checks[key]} />
            ))}
          </dl>
          {report.workerLag && <WorkerRows lag={report.workerLag} />}
        </>
      )}

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-base-300 pt-3">
        <p className="opacity-55">
          {report
            ? t('components.statusBar.checkedCheckedat', {
                checkedAt: formatDistanceToNow(report.checkedAt, {
                  addSuffix: true,
                  locale: dateFnsLocale(),
                }),
              })
            : t('components.statusBar.notCheckedYet')}
        </p>
        <Button
          className="btn-ghost btn-xs"
          icon={ArrowClockwise}
          loading={health.isFetching}
          onClick={() => void health.refetch()}
        >
          {t('components.statusBar.checkAgain')}
        </Button>
      </div>
    </>
  );
}

/**
 * The bar at the bottom of the admin app: OctaP's health at a glance, from Core's platform
 * report, checked every 30 seconds. The bar tints when something is slow or down; opening it
 * lists each dependency, how far the workers are behind and when it was checked.
 */
export function StatusBar({
  signedOut = false,
}: {
  /** Before sign-in: reads Core's public `/health`, which has the checks but no worker lag. */
  signedOut?: boolean;
}) {
  const { api } = useAuth();
  const online = useOnline();
  const health = useQuery({
    queryKey: signedOut ? ['health'] : ['platform', 'health'],
    queryFn: async (): Promise<PlatformHealthReportResponse> =>
      signedOut
        ? { ...(await unwrap(api.health.check())), workerLag: null }
        : unwrap(api.platform.report()),
    refetchInterval: 30_000,
  });
  const state = stateOf(health, online);

  return (
    <footer
      aria-label={t('components.statusBar.systemStatus')}
      className={cn(
        'sticky bottom-0 z-30 flex h-(--size-status-bar) shrink-0 border-t border-base-300 text-xs font-medium transition-colors',
        TONES[state].bar,
      )}
    >
      {state === 'checking' ? (
        <div className={cn(triggerClass, 'pointer-events-none')} role="status">
          <StateIcon state={state} size={18} />
          {STATES.checking.title}
        </div>
      ) : (
        <Popover.Root>
          <Popover.Trigger className={cn(triggerClass, TONES[state].iconClass)}>
            <StateIcon state={state} size={18} />
            <span className="text-base-content">{STATES[state].title}</span>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner side="top" align="start" sideOffset={6} className="z-40">
              <Popover.Popup className={popupClass}>
                <Details state={state} health={health} />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
    </footer>
  );
}
