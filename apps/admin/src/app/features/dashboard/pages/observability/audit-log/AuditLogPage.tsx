import { useCallback, useMemo, useState } from 'react';
import { Buildings, ClockCounterClockwise, Cpu, Key, User, UserCircle, X } from 'phosphor-react';
import type { AuditActorType, AuditLogEntry } from '@octap/internal-sdk';
import { Button, createColumnHelper } from '@octap/shared/components';
import { apiCallSearch } from '@octap/shared/request-log';
import { cn } from '@octap/shared/utils';
import { Link, useSearchParams } from 'react-router';
import { Select } from '@/components/shared/Select';
import {
  ACTION_FILTERS,
  actionParam,
  actionTone,
  actorLabel,
  ACTOR_TYPE_LABELS,
  AUDIT_PERIODS,
  changeLines,
  fmtMoment,
  isPlatformAction,
  targetLabel,
  initialPeriod,
  type PeriodChoice,
} from '../domain';
import { useAuditLog, useOrganizations, useOrganizationScope } from '../hooks';
import {
  EmptyState,
  ErrorState,
  Loading,
  ObservabilityLayout,
  OrganizationPicker,
  PageTitle,
  PeriodPicker,
  RecordedNotice,
} from '../components/Bits';
import { TableCard } from '@/components/shared/TableCard';
import { useTranslation } from 'react-i18next';
import { partnerTracePath } from '../../partners/trace';

/** A row about a points transaction or a voucher copy traces by its ID. */
const traceKeyOfTarget = (target: { type: string; id: string | null }) =>
  target.id && (target.type === 'loyalty_transaction' || target.type === 'voucher_ownership')
    ? target.id
    : null;

const ACTOR_ICONS = { USER: User, CREDENTIAL: Key, MEMBER: UserCircle, SYSTEM: Cpu } as const;

const column = createColumnHelper<AuditLogEntry>();

/** The changes as "field: value" lines, or a dash. */
function Changes({ changes }: { changes: AuditLogEntry['changes'] }) {
  const lines = changeLines(changes);
  if (!lines.length) return <span className="opacity-40">—</span>;
  return (
    <dl className="flex flex-col gap-0.5 text-xs whitespace-normal">
      {lines.map(([key, value]) => (
        <div key={key} className="flex min-w-0 gap-1">
          <dt className="shrink-0 opacity-60">{key}:</dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The period a link asks for (`?period=`, or `?from=&to=` for custom dates), else the default. */
function periodFromSearch(params: URLSearchParams): PeriodChoice {
  const from = params.get('from');
  const to = params.get('to');
  if (params.get('period') === 'custom' && from && to && !Number.isNaN(Date.parse(from)))
    return { preset: 'custom', period: { from, to } };
  return initialPeriod(AUDIT_PERIODS.presets, params.get('period') ?? AUDIT_PERIODS.initial);
}

/**
 * An organization's audit log: who did what to what, and when, newest first, with the platform's
 * own decisions on it. Core keeps the log per organization, so one must be chosen; every page read
 * is recorded in that log. The filters live in the URL, so Back from an API call finds them.
 */
export function AuditLogPage() {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const [organizationId] = useOrganizationScope();
  const organizations = useOrganizations();
  const [params, setParams] = useSearchParams();
  /** Changes part of the URL, keeping the rest (the organization among it). */
  const update = useCallback(
    (patch: Record<string, string | null>) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(patch)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  // Read from the URL once: a preset runs up to now when the page opens, not on every render.
  const [choice, keepChoice] = useState(() => periodFromSearch(params));
  const setChoice = (next: PeriodChoice) => {
    keepChoice(next);
    const custom = next.preset === 'custom';
    update({
      period: next.preset,
      from: custom ? next.period.from : null,
      to: custom ? next.period.to : null,
    });
  };
  const actorTypeParam = params.get('actorType') ?? '';
  const actorType = (actorTypeParam in ACTOR_TYPE_LABELS ? actorTypeParam : '') as
    AuditActorType | '';
  const setActorType = (next: AuditActorType | '') => update({ actorType: next || null });
  /** One actor, picked from a row. */
  const actorId = params.get('actor');
  const actor = actorId ? { id: actorId, label: params.get('actorLabel') ?? actorId } : null;
  const setActor = useCallback(
    (next: { id: string; label: string } | null) =>
      update({ actor: next?.id ?? null, actorLabel: next?.label ?? null }),
    [update],
  );
  const actionChoice = params.get('action') ?? '';
  const appliedText = params.get('actionText') ?? '';
  const [actionText, setActionText] = useState(appliedText);
  const action = actionParam(appliedText || actionChoice);
  const log = useAuditLog(organizationId, choice.period, {
    ...(actor ? { actorId: actor.id } : actorType ? { actorType } : {}),
    ...(action ? { action } : {}),
  });
  const name = organizations.data?.find((org) => org.id === organizationId)?.name;
  const rows = useMemo(() => log.data?.pages.flatMap((page) => page.items) ?? [], [log.data]);

  const columns = useMemo(
    () => [
      column.accessor('occurredAt', {
        header: t('observability.auditLogPage.when'),
        size: 160,
        cell: ({ getValue }) => (
          <time dateTime={getValue()} className="text-sm whitespace-nowrap tabular-nums">
            {fmtMoment(getValue())}
          </time>
        ),
      }),
      column.accessor((entry) => actorLabel(entry.actor), {
        id: 'actor',
        header: t('observability.auditLogPage.who'),
        size: 210,
        cell: ({ row }) => {
          const ActorIcon = ACTOR_ICONS[row.original.actor.type];
          return (
            <span className="flex min-w-0 items-center gap-2">
              <ActorIcon size={16} className="shrink-0 opacity-60" aria-hidden />
              <span className="flex min-w-0 flex-col items-start">
                {row.original.actor.id ? (
                  <button
                    type="button"
                    className="link link-hover max-w-full truncate text-left"
                    onClick={() =>
                      setActor({
                        id: row.original.actor.id ?? '',
                        label: actorLabel(row.original.actor),
                      })
                    }
                  >
                    {actorLabel(row.original.actor)}
                  </button>
                ) : (
                  <span className="truncate">{actorLabel(row.original.actor)}</span>
                )}
                <span className="text-xs opacity-60">
                  {ACTOR_TYPE_LABELS[row.original.actor.type]}
                </span>
              </span>
            </span>
          );
        },
      }),
      column.accessor('action', {
        header: t('observability.auditLogPage.action'),
        size: 230,
        cell: ({ getValue }) => (
          <span className="flex items-center gap-1">
            <span className={cn('badge badge-soft badge-sm font-mono', actionTone(getValue()))}>
              {getValue()}
            </span>
            {isPlatformAction(getValue()) && (
              <span
                className="badge badge-outline badge-xs"
                aria-label={t('observability.auditLogPage.byOctap')}
              >
                OctaP
              </span>
            )}
          </span>
        ),
      }),
      column.accessor((entry) => targetLabel(entry.target), {
        id: 'target',
        header: t('observability.auditLogPage.target'),
        size: 190,
        cell: ({ row }) => (
          <span className="font-mono text-xs">{targetLabel(row.original.target)}</span>
        ),
      }),
      column.accessor('changes', {
        header: t('observability.auditLogPage.changes'),
        size: 300,
        enableSorting: false,
        cell: ({ getValue }) => <Changes changes={getValue()} />,
      }),
      column.display({
        id: 'call',
        size: 200,
        enableSorting: false,
        cell: ({ row }) => {
          const search = apiCallSearch(row.original);
          const scope = search ? new URLSearchParams(search) : null;
          if (scope && organizationId) scope.set('organization', organizationId);
          const traceKey = traceKeyOfTarget(row.original.target);
          if (!scope && !(traceKey && organizationId)) return null;
          return (
            <span className="flex flex-wrap gap-1">
              {scope && (
                <Link className="btn btn-ghost btn-xs" to={`/observability/requests?${scope}`}>
                  {t('observability.auditLogPage.viewApiCall')}
                </Link>
              )}
              {traceKey && organizationId && (
                <Link
                  className="btn btn-ghost btn-xs"
                  to={partnerTracePath(organizationId, traceKey)}
                >
                  {t('observability.auditLogPage.openInTrace')}
                </Link>
              )}
            </span>
          );
        },
      }),
    ],
    [organizationId, setActor, t],
  );

  return (
    <ObservabilityLayout
      controls={
        <>
          <OrganizationPicker
            value={organizationId}
            onChange={(id) => {
              // An actor belongs to one organization.
              update({ actor: null, actorLabel: null, organization: id });
            }}
            allowPlatform={false}
          />
          <PeriodPicker
            presets={AUDIT_PERIODS.presets}
            maxDays={AUDIT_PERIODS.maxDays}
            value={choice}
            onChange={setChoice}
          />
          <Select<AuditActorType | ''>
            label={t('observability.auditLogPage.who')}
            filterDefault=""
            value={actorType}
            disabled={!!actor}
            options={[
              { value: '', label: t('observability.auditLogPage.anyone') },
              ...(Object.keys(ACTOR_TYPE_LABELS) as AuditActorType[]).map((type) => ({
                value: type,
                label: ACTOR_TYPE_LABELS[type],
              })),
            ]}
            onChange={setActorType}
          />
          {actor && (
            <span className="badge badge-primary badge-soft h-auto w-full justify-between gap-1 py-1">
              <span className="truncate">
                {t('observability.auditLogPage.onlyLabel', {
                  label: actor.label,
                })}
              </span>
              <Button
                aria-label={t('observability.auditLogPage.showEveryoneNotOnlyLabel', {
                  label: actor.label,
                })}
                className="btn-ghost btn-xs btn-circle"
                onClick={() => setActor(null)}
              >
                <X size={12} aria-hidden />
              </Button>
            </span>
          )}
          <Select
            label={t('observability.auditLogPage.action')}
            filterDefault=""
            value={actionChoice}
            options={ACTION_FILTERS}
            onChange={(next) => {
              setActionText('');
              update({ action: next || null, actionText: null });
            }}
          />
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              update({ actionText: actionText.trim() || null });
            }}
          >
            <label className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-xs font-medium opacity-70">
                {t('observability.auditLogPage.exactActionOrPrefix')}
              </span>
              <input
                className="input input-sm w-full font-mono"
                placeholder={t('observability.auditLogPage.budgetToppedUp')}
                value={actionText}
                onChange={(event) => setActionText(event.target.value)}
              />
            </label>
            <Button type="submit" className="btn-sm btn-soft">
              {t('observability.auditLogPage.filter')}
            </Button>
          </form>
        </>
      }
    >
      <PageTitle
        title={
          name
            ? t('observability.auditLogPage.auditLogName', {
                name: name,
              })
            : t('observability.auditLogPage.auditLog')
        }
        description={t('observability.auditLogPage.whoChangedWhatInAnOrganization')}
      />

      {organizationId && (
        <RecordedNotice>
          {t('observability.auditLogPage.readingThisLogIsRecordedIn')}{' '}
          <code>{t('observability.auditLogPage.platformAuditLogRead')}</code>
          {t('observability.auditLogPage.so')}{' '}
          {name ?? t('observability.auditLogPage.theOrganization')}{' '}
          {t('observability.auditLogPage.seesThatOctapLookedDecisionsMade')}
        </RecordedNotice>
      )}

      {!organizationId ? (
        <EmptyState icon={Buildings} title={t('observability.auditLogPage.chooseAnOrganization')}>
          {t('observability.auditLogPage.coreKeepsAnAuditLogFor')}
        </EmptyState>
      ) : log.error ? (
        <ErrorState
          error={log.error}
          what={t('observability.errorState.theAuditLog')}
          onRetry={() => void log.refetch()}
        />
      ) : !log.data ? (
        <Loading label={t('observability.auditLogPage.loadingTheAuditLog')} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={ClockCounterClockwise}
          title={t('observability.auditLogPage.nothingRecorded')}
        >
          {t('observability.auditLogPage.noActionMatchesTheseFiltersIn')}
        </EmptyState>
      ) : (
        <TableCard
          data={rows}
          columns={columns}
          emptyMessage={t('observability.auditLogPage.nothingRecorded2')}
          footer={
            <div className="flex items-center justify-between text-sm">
              <span className="opacity-60">
                {t('observability.auditLogPage.lengthShownNewestFirst', {
                  length: rows.length,
                })}
              </span>
              {log.hasNextPage && (
                <Button
                  className="btn-sm"
                  loading={log.isFetchingNextPage}
                  onClick={() => void log.fetchNextPage()}
                >
                  {t('observability.auditLogPage.loadOlder')}
                </Button>
              )}
            </div>
          }
        />
      )}
    </ObservabilityLayout>
  );
}
