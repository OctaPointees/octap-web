import { useMemo, useState, type KeyboardEvent } from 'react';
import { Broadcast, ListBullets } from 'phosphor-react';
import type { RequestLogEntry } from '@octap/internal-sdk';
import { Button, createColumnHelper, Table } from '@octap/shared/components';
import {
  fmtLatency,
  hasRequestFilters,
  REQUEST_LOG_PAGE_SIZE,
  statusTone,
  useRequestLogs,
  useRequestLogTail,
  type RequestLogScope,
  type RequestLogSource,
} from '@octap/shared/request-log';
import { Segmented } from '@/components/shared/Controls';
import { Card, EmptyState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import { fmtMoment } from '../domain/requestLog';
import { LogError } from './LogError';
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

const column = createColumnHelper<RequestLogEntry>();

/**
 * Built per language: tanstack copies each column when it is made, so a header read once at load
 * would stay in the language (or the empty text) of that moment.
 */
const buildColumns = () => [
  column.accessor('createdAt', {
    get header() {
      return t('request-log.calls.when');
    },
    size: 150,
    cell: ({ getValue }) => (
      <time dateTime={getValue()} className="whitespace-nowrap tabular-nums">
        {fmtMoment(getValue())}
      </time>
    ),
  }),
  column.accessor('route', {
    get header() {
      return t('request-log.calls.call');
    },
    size: 300,
    cell: ({ row }) => (
      <span className="font-mono text-xs">
        <span className="font-semibold">{row.original.method}</span> {row.original.route}
      </span>
    ),
  }),
  column.accessor('statusCode', {
    get header() {
      return t('request-log.calls.status');
    },
    size: 80,
    cell: ({ getValue }) => (
      <span className={cn('badge badge-soft badge-sm', statusTone(getValue()))}>{getValue()}</span>
    ),
  }),
  column.accessor('latencyMs', {
    get header() {
      return t('request-log.calls.latency');
    },
    size: 90,
    cell: ({ getValue }) => <span className="tabular-nums">{fmtLatency(getValue())}</span>,
  }),
  column.accessor((row) => row.credential.name, {
    id: 'key',
    get header() {
      return t('request-log.calls.apiKey');
    },

    size: 200,

    cell: ({ row }) => (
      <span className="truncate">
        {row.original.credential.name}{' '}
        <code className="font-mono text-xs opacity-60">{row.original.credential.keyPrefix}…</code>
      </span>
    ),
  }),
  column.accessor((row) => row.errorCode ?? '', {
    id: 'error',
    get header() {
      return t('request-log.calls.error');
    },
    size: 190,
    cell: ({ row }) =>
      row.original.errorCode ? (
        <code className="font-mono text-xs text-error">{row.original.errorCode}</code>
      ) : (
        <span className="opacity-40">—</span>
      ),
  }),
];

/** The columns in the page's language, rebuilt when it changes. */
function useColumns() {
  const { i18n } = useTranslation();
  // The language is the only input: `buildColumns` reads it through `t`.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => buildColumns(), [i18n.language]);
}

const rowOpen = (open: () => void) => ({
  tabIndex: 0,
  className: 'cursor-pointer hover:bg-primary/5 focus-visible:outline-primary',
  onClick: open,
  onKeyDown: (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  },
});

function CallList({
  source,
  scope,
  onOpen,
}: {
  source: RequestLogSource;
  scope: RequestLogScope;
  onOpen: (requestId: string) => void;
}) {
  const columns = useColumns();
  // A new window or filter starts again from the first page.
  const key = JSON.stringify(scope);
  const [paged, setPaged] = useState({ key, page: 1 });
  const page = paged.key === key ? paged.page : 1;
  const calls = useRequestLogs(source, scope, page);

  if (calls.error)
    return (
      <LogError
        error={calls.error}
        what={t('request-log.logError.theCalls')}
        onRetry={() => void calls.refetch()}
      />
    );
  if (!calls.data) return <Loader variant="loading2" size="md" block className="min-h-40" />;
  if (!calls.data.items.length)
    return (
      <EmptyState
        icon={ListBullets}
        title={t('request-log.calls.noCalls')}
        description={
          hasRequestFilters(scope.filters)
            ? t('request-log.calls.noApiCallMatchesTheseFilters')
            : t('request-log.calls.noApiCallInThisPeriod')
        }
      />
    );
  const first = (page - 1) * REQUEST_LOG_PAGE_SIZE;
  const shown = calls.data.items.length;
  const total = calls.data.total;
  return (
    <div className="flex flex-col gap-3">
      <Table
        data={calls.data.items}
        columns={columns}
        emptyMessage={t('request-log.calls.noCalls2')}
        rowProps={(row) => rowOpen(() => onOpen(row.requestId))}
      />
      <nav
        aria-label={t('request-log.calls.callPages')}
        className="flex items-center justify-between gap-3"
      >
        <span className="text-sm opacity-60">
          {t('request-log.calls.valueValue2OfTotal', {
            value: first + 1,
            value2: first + shown,
            total: fmtNumber(total),
          })}
        </span>
        <div className="flex gap-2">
          <Button
            className="btn-sm"
            disabled={page <= 1 || calls.isFetching}
            onClick={() => setPaged({ key, page: page - 1 })}
          >
            {t('request-log.calls.previous')}
          </Button>
          <Button
            className="btn-sm"
            disabled={first + shown >= total || calls.isFetching}
            onClick={() => setPaged({ key, page: page + 1 })}
          >
            {t('request-log.calls.next')}
          </Button>
        </div>
      </nav>
    </div>
  );
}

function LiveTail({
  source,
  scope,
  onOpen,
}: {
  source: RequestLogSource;
  scope: RequestLogScope;
  onOpen: (requestId: string) => void;
}) {
  const columns = useColumns();
  const tail = useRequestLogTail(source, scope.filters);
  return (
    <div className="flex flex-col gap-3">
      {tail.error ? (
        <LogError
          error={tail.error}
          what={t('request-log.logError.newCalls')}
          onRetry={tail.retry}
        />
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm opacity-70">
          <span className="status status-success animate-pulse" aria-hidden />
          {t('request-log.calls.listeningForNewCallsNewestOn')}
          {tail.rows.length ? t('request-log.calls.soFar', { n: tail.rows.length }) : ''}
          {t('request-log.calls.pausedWhileThisTabIsHidden')}
        </p>
      )}
      {tail.rows.length ? (
        <Table
          data={tail.rows}
          columns={columns}
          emptyMessage={t('request-log.calls.waitingForCalls')}
          rowProps={(row) => rowOpen(() => onOpen(row.requestId))}
        />
      ) : (
        <EmptyState
          icon={Broadcast}
          title={t('request-log.calls.waitingForCalls2')}
          description={t('request-log.calls.newCallsShowHereAsThey')}
        />
      )}
    </div>
  );
}

type View = 'period' | 'live';

/** The calls themselves: a page at a time in the window, or live as they arrive. */
export function Calls({
  source,
  scope,
  onOpen,
}: {
  source: RequestLogSource;
  scope: RequestLogScope;
  onOpen: (requestId: string) => void;
}) {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const [view, setView] = useState<View>('period');
  const options = useMemo(
    () => [
      { value: 'period' as const, label: t('request-log.calls.inThisPeriod') },
      { value: 'live' as const, label: t('request-log.calls.live') },
    ],
    [t],
  );
  return (
    <Card actions={<Segmented value={view} onValueChange={setView} options={options} />}>
      <p className="-mt-3 mb-3 text-xs opacity-60">
        {t('request-log.calls.newestFirstOpenACallFor')}
      </p>
      {view === 'live' ? (
        <LiveTail source={source} scope={scope} onOpen={onOpen} />
      ) : (
        <CallList source={source} scope={scope} onOpen={onOpen} />
      )}
    </Card>
  );
}
