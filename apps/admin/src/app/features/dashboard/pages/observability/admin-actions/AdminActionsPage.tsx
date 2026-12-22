import { useCallback, useMemo, useState } from 'react';
import { ClockCounterClockwise, Info, User, X } from 'phosphor-react';
import type { AuditLogEntry } from '@octap/internal-sdk';
import { useAuth } from '@octap/shared/authentication';
import { Button, createColumnHelper } from '@octap/shared/components';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';

import { Select } from '@/components/shared/Select';
import { TableCard } from '@/components/shared/TableCard';
import { AUDIT_PERIODS, actorLabel, fmtMoment, initialPeriod, targetLabel } from '../domain';
import {
  ADMIN_ACTIONS,
  adminActionLabel,
  adminChangeLines,
  entryOrganizationId,
} from '../adminActions';
import { useOrganizations, usePlatformAuditLog } from '../hooks';
import {
  EmptyState,
  ErrorState,
  Loading,
  ObservabilityLayout,
  PageTitle,
  PeriodPicker,
} from '../components/Bits';

const column = createColumnHelper<AuditLogEntry>();

/** The changes as "label: value" lines, or a dash. */
function Changes({ entry }: { entry: AuditLogEntry }) {
  const lines = adminChangeLines(entry.action, entry.changes);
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
 * What System Admins did to the platform itself (`/observability/admin-actions`): license plans
 * created or changed, API keys blocked or unblocked, newest first. Filtered by admin and action in
 * the URL. Reads of an organization's data are in that organization's audit log, not here.
 */
export function AdminActionsPage() {
  // Rebuilds the memoized columns when the language changes.
  const { t } = useTranslation();
  const { identity } = useAuth();
  const organizations = useOrganizations();
  const [params, setParams] = useSearchParams();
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
  const [choice, setChoice] = useState(() =>
    initialPeriod(AUDIT_PERIODS.presets, AUDIT_PERIODS.initial),
  );
  const me = identity?.user.id ?? null;
  /** One admin: picked from a row, or "Only me". */
  const actorId = params.get('actor');
  const actor = actorId ? { id: actorId, label: params.get('actorLabel') ?? actorId } : null;
  const setActor = useCallback(
    (next: { id: string; label: string } | null) =>
      update({ actor: next?.id ?? null, actorLabel: next?.label ?? null }),
    [update],
  );
  const actionParam = params.get('action') ?? '';
  const action = (ADMIN_ACTIONS as readonly string[]).includes(actionParam) ? actionParam : '';
  const log = usePlatformAuditLog(choice.period, {
    ...(actor ? { actorId: actor.id } : {}),
    ...(action ? { action } : {}),
  });
  const rows = useMemo(() => log.data?.pages.flatMap((page) => page.items) ?? [], [log.data]);
  const orgName = useCallback(
    (id: string) => organizations.data?.find((org) => org.id === id)?.name ?? id.slice(0, 8),
    [organizations.data],
  );

  const columns = useMemo(
    () => [
      column.accessor('occurredAt', {
        header: t('observability.adminActions.when'),
        size: 160,
        cell: ({ getValue }) => (
          <time dateTime={getValue()} className="text-sm whitespace-nowrap tabular-nums">
            {fmtMoment(getValue())}
          </time>
        ),
      }),
      column.accessor((entry) => actorLabel(entry.actor), {
        id: 'actor',
        header: t('observability.adminActions.admin'),
        size: 220,
        cell: ({ row }) => (
          <span className="flex min-w-0 items-center gap-2">
            <User size={16} className="shrink-0 opacity-60" aria-hidden />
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
          </span>
        ),
      }),
      column.accessor('action', {
        header: t('observability.adminActions.action.label'),
        size: 200,
        cell: ({ getValue }) => (
          <span className="flex flex-col items-start gap-0.5">
            <span className="font-medium">{adminActionLabel(getValue())}</span>
            <span className="font-mono text-xs opacity-50">{getValue()}</span>
          </span>
        ),
      }),
      column.accessor((entry) => entryOrganizationId(entry.changes) ?? '', {
        id: 'organization',
        header: t('observability.adminActions.organization'),
        size: 180,
        cell: ({ getValue }) =>
          getValue() ? (
            <Link className="link link-hover truncate" to={`/partners/${getValue()}/api-keys`}>
              {orgName(getValue())}
            </Link>
          ) : (
            <span className="opacity-40">—</span>
          ),
      }),
      column.accessor((entry) => targetLabel(entry.target), {
        id: 'target',
        header: t('observability.adminActions.target'),
        size: 170,
        cell: ({ row }) => (
          <span className="font-mono text-xs">{targetLabel(row.original.target)}</span>
        ),
      }),
      column.display({
        id: 'changes',
        header: t('observability.adminActions.details'),
        size: 300,
        cell: ({ row }) => <Changes entry={row.original} />,
      }),
    ],
    [orgName, setActor, t],
  );

  return (
    <ObservabilityLayout
      controls={
        <>
          <PeriodPicker
            presets={AUDIT_PERIODS.presets}
            maxDays={AUDIT_PERIODS.maxDays}
            value={choice}
            onChange={setChoice}
          />
          <Select
            label={t('observability.adminActions.admin')}
            filterDefault=""
            value={actor ? (actor.id === me ? 'me' : 'one') : ''}
            options={[
              { value: '', label: t('observability.adminActions.everyAdmin') },
              ...(me ? [{ value: 'me', label: t('observability.adminActions.onlyMe') }] : []),
              ...(actor && actor.id !== me ? [{ value: 'one', label: actor.label }] : []),
            ]}
            onChange={(next) =>
              next === 'me' && me
                ? setActor({ id: me, label: t('observability.adminActions.onlyMe') })
                : next === ''
                  ? setActor(null)
                  : undefined
            }
          />
          {actor && actor.id !== me && (
            <span className="badge badge-primary badge-soft h-auto w-full justify-between gap-1 py-1">
              <span className="truncate">
                {t('observability.adminActions.onlyLabel', { label: actor.label })}
              </span>
              <Button
                aria-label={t('observability.adminActions.showEveryAdmin')}
                className="btn-ghost btn-xs btn-circle"
                onClick={() => setActor(null)}
              >
                <X size={12} aria-hidden />
              </Button>
            </span>
          )}
          <Select
            label={t('observability.adminActions.action.label')}
            filterDefault=""
            value={action}
            options={[
              { value: '', label: t('observability.adminActions.everyAction') },
              ...ADMIN_ACTIONS.map((value) => ({ value, label: adminActionLabel(value) })),
            ]}
            onChange={(next) => update({ action: next || null })}
          />
        </>
      }
    >
      <PageTitle
        title={t('observability.adminActions.title')}
        description={t('observability.adminActions.description')}
      />
      <p className="flex items-center gap-2 text-sm opacity-70">
        <Info size={16} aria-hidden className="shrink-0" />
        {t('observability.adminActions.readsElsewhere')}
      </p>

      {log.error ? (
        <ErrorState
          error={log.error}
          what={t('observability.adminActions.what')}
          onRetry={() => void log.refetch()}
        />
      ) : !log.data ? (
        <Loading label={t('observability.adminActions.loading')} />
      ) : rows.length === 0 ? (
        <EmptyState icon={ClockCounterClockwise} title={t('observability.adminActions.empty')}>
          {t('observability.adminActions.emptyHint')}
        </EmptyState>
      ) : (
        <TableCard
          data={rows}
          columns={columns}
          emptyMessage={t('observability.adminActions.empty')}
          footer={
            <div className="flex items-center justify-between text-sm">
              <span className="opacity-60">
                {t('observability.adminActions.shown', { count: rows.length })}
              </span>
              {log.hasNextPage && (
                <Button
                  className="btn-sm"
                  loading={log.isFetchingNextPage}
                  onClick={() => void log.fetchNextPage()}
                >
                  {t('observability.adminActions.loadOlder')}
                </Button>
              )}
            </div>
          }
        />
      )}
    </ObservabilityLayout>
  );
}
