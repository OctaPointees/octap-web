import { useMemo, useState, type KeyboardEvent } from 'react';
import { Broadcast, ListBullets } from 'phosphor-react';
import type { PlatformRequestLogEntry } from '@octap/internal-sdk';
import { Button, createColumnHelper } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { fmtLatency, fmtMoment, statusTone } from '../domain';
import { PAGE_SIZE, useRequestLogs, useRequestLogTail, type RequestLogScope } from '../hooks';
import { EmptyState, ErrorState, Loading, Pager, Section } from '../components/Bits';
import { Right, TableCard } from '@/components/shared/TableCard';
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

const column = createColumnHelper<PlatformRequestLogEntry>();

function useCallColumns(platform: boolean) {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  return useMemo(
    () => [
      column.accessor('createdAt', {
        header: t('observability.calls.when'),
        size: 150,
        cell: ({ getValue }) => (
          <time dateTime={getValue()} className="text-sm whitespace-nowrap tabular-nums">
            {fmtMoment(getValue())}
          </time>
        ),
      }),
      ...(platform
        ? [
            column.accessor('organizationName', {
              header: t('observability.calls.organization'),
              size: 170,
              cell: ({ getValue }) => <span className="truncate">{getValue()}</span>,
            }),
          ]
        : []),
      column.accessor('route', {
        header: t('observability.calls.call'),
        size: 280,
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            <span className="font-semibold">{row.original.method}</span> {row.original.route}
          </span>
        ),
      }),
      column.accessor('statusCode', {
        header: t('observability.calls.status'),
        size: 90,
        cell: ({ getValue }) => (
          <span className={cn('badge badge-soft badge-sm', statusTone(getValue()))}>
            {getValue()}
          </span>
        ),
      }),
      column.accessor('latencyMs', {
        header: () => <Right>{t('observability.calls.latency')}</Right>,
        size: 90,
        cell: ({ getValue }) => <Right>{fmtLatency(getValue())}</Right>,
      }),
      column.accessor((row) => row.credential.name, {
        id: 'key',
        header: t('observability.calls.apiKey'),
        size: 190,
        cell: ({ row }) => (
          <span className="truncate">
            {row.original.credential.name}{' '}
            <code className="text-xs opacity-60">{row.original.credential.keyPrefix}…</code>
          </span>
        ),
      }),
      column.accessor((row) => row.errorCode ?? '', {
        id: 'error',
        header: t('observability.calls.error'),
        size: 180,
        cell: ({ row }) =>
          row.original.errorCode ? (
            <code className="text-xs text-error">{row.original.errorCode}</code>
          ) : (
            <span className="opacity-40">—</span>
          ),
      }),
    ],
    [platform, t],
  );
}

const rowOpen = (open: () => void) => ({
  className: 'cursor-pointer hover:bg-base-200',
  tabIndex: 0,
  onClick: open,
  onKeyDown: (event: KeyboardEvent) => {
    if (event.key === 'Enter') open();
  },
});

function CallList({
  scope,
  onOpen,
}: {
  scope: RequestLogScope;
  onOpen: (requestId: string) => void;
}) {
  // A new scope starts again from the first page: the key resets the page with it.
  const [paged, setPaged] = useState({ key: JSON.stringify(scope), page: 1 });
  const key = JSON.stringify(scope);
  const page = paged.key === key ? paged.page : 1;
  const calls = useRequestLogs(scope, page);
  const columns = useCallColumns(!scope.organizationId);

  if (calls.error)
    return (
      <ErrorState
        error={calls.error}
        what={t('observability.errorState.theCalls')}
        onRetry={() => void calls.refetch()}
      />
    );
  if (!calls.data) return <Loading label={t('observability.calls.loadingCalls')} />;
  if (!calls.data.items.length)
    return (
      <EmptyState icon={ListBullets} title={t('observability.calls.noCalls')}>
        {t('observability.calls.noApiCallMatchesTheseFilters')}
      </EmptyState>
    );
  return (
    <TableCard
      data={calls.data.items}
      columns={columns}
      emptyMessage={t('observability.calls.noCalls2')}
      rowProps={(row) => rowOpen(() => onOpen(row.requestId))}
      footer={
        <Pager
          page={page}
          pageSize={PAGE_SIZE}
          shown={calls.data.items.length}
          total={calls.data.total}
          onPage={(next) => setPaged({ key, page: next })}
        />
      }
    />
  );
}

function LiveTail({
  scope,
  onOpen,
}: {
  scope: RequestLogScope;
  onOpen: (requestId: string) => void;
}) {
  const tail = useRequestLogTail(scope.organizationId, scope.filters);
  const columns = useCallColumns(!scope.organizationId);
  return (
    <div className="flex flex-col gap-2">
      {tail.error ? (
        <ErrorState
          error={tail.error}
          what={t('observability.errorState.theLiveTail')}
          onRetry={tail.retry}
        />
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm opacity-70">
          <span className="status status-success animate-pulse" aria-hidden />
          {t('observability.calls.listeningForNewCallsNewestOn')}
          {tail.rows.length ? t('observability.calls.soFar', { n: tail.rows.length }) : ''}
          {t('observability.calls.pausedWhileThisTabIsHidden')}
        </p>
      )}
      {tail.rows.length ? (
        <TableCard
          data={tail.rows}
          columns={columns}
          emptyMessage={t('observability.calls.waitingForCalls')}
          rowProps={(row) => rowOpen(() => onOpen(row.requestId))}
        />
      ) : (
        <EmptyState icon={Broadcast} title={t('observability.calls.waitingForCalls2')}>
          {t('observability.calls.newCallsShowHereAsThey')}
        </EmptyState>
      )}
    </div>
  );
}

/** The calls themselves: a page at a time, or live as they arrive. */
export function Calls({
  scope,
  live,
  onLive,
  onOpen,
}: {
  scope: RequestLogScope;
  live: boolean;
  onLive: (live: boolean) => void;
  onOpen: (requestId: string) => void;
}) {
  return (
    <Section
      title={t('observability.calls.calls')}
      description={t('observability.calls.newestFirstOpenACallFor')}
      actions={
        <div role="group" aria-label={t('observability.calls.callsView')} className="join">
          <Button
            aria-pressed={!live}
            className={cn('btn-sm join-item', !live ? 'btn-primary' : 'btn-soft')}
            onClick={() => onLive(false)}
          >
            <ListBullets size={16} aria-hidden className="mr-1" />
            {t('observability.calls.inThisPeriod')}
          </Button>
          <Button
            aria-pressed={live}
            className={cn('btn-sm join-item', live ? 'btn-primary' : 'btn-soft')}
            onClick={() => onLive(true)}
          >
            <Broadcast size={16} aria-hidden className="mr-1" />
            {t('observability.calls.live')}
          </Button>
        </div>
      }
    >
      {live ? (
        <LiveTail scope={scope} onOpen={onOpen} />
      ) : (
        <CallList scope={scope} onOpen={onOpen} />
      )}
    </Section>
  );
}
