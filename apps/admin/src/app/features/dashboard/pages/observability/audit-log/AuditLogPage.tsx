import { useMemo, useState } from 'react';
import { Buildings, ClockCounterClockwise, Cpu, Key, User, UserCircle, X } from 'phosphor-react';
import type { AuditActorType, AuditLogEntry } from '@octap/internal-sdk';
import { Button, createColumnHelper } from '@octap/shared/components';
import { apiCallSearch } from '@octap/shared/request-log';
import { cn } from '@octap/shared/utils';
import { Link } from 'react-router';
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

/**
 * An organization's audit log (OCT-345 part 2): who did what to what, and when, newest first,
 * with the platform's own decisions on it. Core keeps the log per organization, so one must be
 * chosen; every page read is recorded in that log.
 */
export function AuditLogPage() {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const [organizationId, setOrganizationId] = useOrganizationScope();
  const organizations = useOrganizations();
  const [choice, setChoice] = useState(() =>
    initialPeriod(AUDIT_PERIODS.presets, AUDIT_PERIODS.initial),
  );
  const [actorType, setActorType] = useState<AuditActorType | ''>('');
  /** One actor, picked from a row. */
  const [actor, setActor] = useState<{ id: string; label: string } | null>(null);
  const [actionChoice, setActionChoice] = useState('');
  const [actionText, setActionText] = useState('');
  const [appliedText, setAppliedText] = useState('');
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
        size: 130,
        enableSorting: false,
        cell: ({ row }) => {
          const search = apiCallSearch(row.original);
          if (!search) return null;
          const scope = new URLSearchParams(search);
          if (organizationId) scope.set('organization', organizationId);
          return (
            <Link className="btn btn-ghost btn-xs" to={`/observability/requests?${scope}`}>
              {t('observability.auditLogPage.viewApiCall')}
            </Link>
          );
        },
      }),
    ],
    [organizationId, t],
  );

  return (
    <ObservabilityLayout
      controls={
        <>
          <OrganizationPicker
            value={organizationId}
            onChange={(id) => {
              // An actor belongs to one organization.
              setActor(null);
              setOrganizationId(id);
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
            value={actionChoice}
            options={ACTION_FILTERS}
            onChange={(next) => {
              setActionChoice(next);
              setActionText('');
              setAppliedText('');
            }}
          />
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedText(actionText);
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
