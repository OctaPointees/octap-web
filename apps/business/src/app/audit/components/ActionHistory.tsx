import { useMemo } from 'react';
import { Link } from 'react-router';
import { Archive, ClockCounterClockwise, X } from 'phosphor-react';
import type { AuditLogEntry } from '@octap/internal-sdk';
import { Button, createColumnHelper, DateField, Table } from '@octap/shared/components';
import {
  actionLabel,
  actionTone,
  actorLabel,
  changeLines,
  TARGET_TYPE_LABELS,
  targetName,
} from '@octap/shared/audit-log';
import { apiCallSearch } from '@octap/shared/request-log';
import { Card, EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { EntityLink } from '@/components/shared/EntityLink';
import { useApiKeys } from '@/app/api-keys/hooks/useApiKeys';
import { useCampaigns } from '@/app/campaigns/hooks/useCampaigns';
import { useRewards } from '@/app/rewards/hooks/useRewards';
import { useMemberNames } from '@/app/transactions/hooks/useTransactions';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath, sealedDayPath } from '@/app/organization/utils';
import { useTeam } from '@/app/team/hooks/useTeam';
import { cn } from '@/utils/cn';
import { fmtDateTime } from '@/utils/format';
import {
  actionFiltersFor,
  foldMcpCalls,
  mcpCallsSearch,
  NO_HISTORY_FILTERS,
  readsHistoryOf,
  traceKeyOfAudit,
  type HistoryFilters,
  type McpVia,
} from '../domain/audit';
import { TraceButton } from '@/app/trace/components/TraceButton';
import { useActionHistory } from '../hooks/useAudit';
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

/** A history row, with the AI app that made it when an MCP tool call did. */
type HistoryRow = AuditLogEntry & { via?: McpVia };

const column = createColumnHelper<HistoryRow>();

/** Opens the API call behind an entry an API key made, in the request log. */
function ApiCallLink({ entry }: { entry: AuditLogEntry }) {
  const { slug } = useOrganization();
  const search = apiCallSearch(entry);
  if (!search) return null;
  return (
    <Link className="btn btn-ghost btn-xs" to={`${organizationPath(slug, 'request-log')}${search}`}>
      {t('audit.actionHistory.viewApiCall')}
    </Link>
  );
}

/**
 * "Through Claude Code": opens the person's tool calls of that day in MCP → Activity, where the call
 * that made this change is. Only the Owner reads both, and only the Owner sees such rows.
 */
function ViaBadge({ row, via }: { row: HistoryRow; via: McpVia }) {
  const { slug } = useOrganization();
  const search = mcpCallsSearch({ ...row, via });
  const title = t('audit.actionHistory.viaAppTool', { app: via.client, tool: via.tool });
  const label = t('audit.actionHistory.viaApp', { app: via.client });
  return search ? (
    <Link
      to={`${organizationPath(slug, 'mcp-apps')}${search}`}
      className="badge badge-ghost badge-sm hover:underline"
      title={title}
    >
      {label}
    </Link>
  ) : (
    <span className="badge badge-ghost badge-sm" title={title}>
      {label}
    </span>
  );
}

/** The sealed day that keeps an entry: the Owner's, as the sealed records are. */
function SealedDayLink({ at }: { at: string }) {
  const { slug, owner } = useOrganization();
  if (!owner) return null;
  const text = t('audit.actionHistory.openItsSealedDay');
  return (
    <Link
      to={sealedDayPath(slug, at)}
      className="btn btn-ghost btn-xs btn-square min-w-0"
      aria-label={text}
      title={text}
    >
      <Archive size={14} aria-hidden />
    </Link>
  );
}

/** The item's name when the console knows it: a member, a voucher, a campaign or an API key. */
function useItemName({ type, id }: AuditLogEntry['target']): string | null | undefined {
  const members = useMemberNames(type === 'member' && id ? [id] : []);
  const vouchers = useRewards();
  const campaigns = useCampaigns(true, type === 'campaign');
  const keys = useApiKeys();
  if (!id) return undefined;
  switch (type) {
    case 'member':
      return members.get(id);
    case 'voucher':
      return vouchers.data?.find((voucher) => voucher.id === id)?.title;
    case 'campaign':
      return campaigns.data?.find((campaign) => campaign.id === id)?.name;
    case 'api_key':
      return keys.data?.find((key) => key.id === id)?.name;
    default:
      return undefined;
  }
}

/** What the action was done to: its name where known, opening it where the console can. */
function AuditItem({ target }: { target: AuditLogEntry['target'] }) {
  const name = useItemName(target);
  const label = TARGET_TYPE_LABELS[target.type] ?? target.type;
  // The organization is the one this log belongs to: its ID says nothing more.
  if (target.type === 'organization')
    return (
      <EntityLink entity={target} className="block truncate text-xs">
        {t('audit.actionHistory.organizationSettings')}
      </EntityLink>
    );
  return (
    <EntityLink entity={target} className="block truncate text-xs">
      {name ? (
        <>
          <span className="opacity-60">{label}</span> {name}
        </>
      ) : (
        <span className="font-mono">{targetName(target)}</span>
      )}
    </EntityLink>
  );
}

/**
 * Built per language: tanstack copies each column when it is made, so a header read once at load
 * would stay in the language (or the empty text) of that moment.
 */
const buildColumns = () => [
  column.accessor('occurredAt', {
    get header() {
      return t('audit.actionHistory.when');
    },
    size: 160,
    cell: ({ getValue }) => (
      <time dateTime={getValue()} className="whitespace-nowrap tabular-nums">
        {fmtDateTime(getValue())}
      </time>
    ),
  }),
  column.accessor((row) => actorLabel(row.actor), {
    id: 'who',
    get header() {
      return t('audit.actionHistory.who');
    },
    size: 170,
    cell: ({ getValue }) => <span className="truncate">{getValue()}</span>,
  }),
  column.accessor('action', {
    get header() {
      return t('audit.actionHistory.action');
    },
    size: 200,
    cell: ({ row, getValue }) => (
      <span className="flex flex-wrap items-center gap-1">
        <span
          className={cn('badge badge-soft badge-sm', actionTone(getValue()))}
          title={getValue()}
        >
          {actionLabel(getValue())}
        </span>
        {row.original.via && <ViaBadge row={row.original} via={row.original.via} />}
      </span>
    ),
  }),
  column.accessor((row) => targetName(row.target), {
    id: 'item',
    get header() {
      return t('audit.actionHistory.item');
    },
    size: 200,
    cell: ({ row }) => <AuditItem target={row.original.target} />,
  }),
  column.accessor('changes', {
    get header() {
      return t('audit.actionHistory.changed');
    },
    size: 270,
    cell: ({ getValue }) => {
      const lines = changeLines(getValue());
      return lines.length ? (
        <span className="block truncate text-xs" title={lines.map((l) => l.join(': ')).join('\n')}>
          {lines.map(([field, value]) => `${field}: ${value}`).join(' · ')}
        </span>
      ) : (
        <span className="opacity-40">—</span>
      );
    },
  }),
  column.display({
    id: 'call',
    size: 190,
    enableSorting: false,
    cell: ({ row }) => {
      const traceKey = traceKeyOfAudit(row.original);
      return (
        <span className="flex items-center justify-end">
          <ApiCallLink entry={row.original} />
          {traceKey && <TraceButton traceKey={traceKey} />}
          <SealedDayLink at={row.original.occurredAt} />
        </span>
      );
    },
  }),
];

/** The columns in the page's language, rebuilt when it changes. */
function useColumns() {
  const { i18n } = useTranslation();
  // The language is the only input: `buildColumns` reads it through `t`.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => buildColumns(), [i18n.language]);
}

/** Who: anyone, OctaP itself, one person on the team, or one API key, as `type:id`. */
function useWhoOptions() {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const { staff } = useTeam();
  const keys = useApiKeys();
  return useMemo(
    () => [
      { value: '', label: t('audit.actionHistory.anyone') },
      { value: 'SYSTEM:', label: t('audit.actionHistory.octapSystem') },
      ...(staff.data ?? []).map((person) => ({
        value: `USER:${person.id}`,
        label: person.fullName || person.email,
      })),
      ...(keys.data ?? []).map((key) => ({
        value: `CREDENTIAL:${key.id}`,
        label: t('audit.actionHistory.apiKeyNameKeyprefix', {
          name: key.name,
          keyPrefix: key.keyPrefix,
        }),
      })),
    ],
    [staff.data, keys.data, t],
  );
}

function Filters({
  value,
  onChange,
}: {
  value: HistoryFilters;
  onChange: (filters: HistoryFilters) => void;
}) {
  const { owner } = useOrganization();
  const actions = actionFiltersFor(owner);
  const who = useWhoOptions();
  const whoValue = value.actorType ? `${value.actorType}:${value.actorId}` : '';
  return (
    <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-4">
      <DateField
        label={t('audit.actionHistory.from')}
        size="sm"
        clearable
        value={value.from}
        max={value.to || undefined}
        onValueChange={(from) => onChange({ ...value, from })}
      />
      <DateField
        label={t('audit.actionHistory.to')}
        size="sm"
        clearable
        value={value.to}
        min={value.from || undefined}
        onValueChange={(to) => onChange({ ...value, to })}
      />
      <label className="flex min-w-0 flex-col gap-1 text-xs font-medium opacity-80">
        {t('audit.actionHistory.who')}
        <select
          className="select select-sm w-full font-normal"
          value={whoValue}
          onChange={(event) => {
            const [actorType = '', actorId = ''] = event.target.value.split(':');
            onChange({ ...value, actorType: actorType as HistoryFilters['actorType'], actorId });
          }}
        >
          {who.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-w-0 flex-col gap-1 text-xs font-medium opacity-80">
        {t('audit.actionHistory.action')}
        <select
          className="select select-sm w-full font-normal"
          value={value.action}
          onChange={(event) => onChange({ ...value, action: event.target.value })}
        >
          {/* A link can ask for one exact action (Trace's "Who gave it"): show it, not "Any". */}
          {value.action && !actions.some((option) => option.value === value.action) && (
            <option value={value.action}>{actionLabel(value.action)}</option>
          )}
          {actions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/** Tab 1: who did what in the organization, newest first. */
export function ActionHistory({
  filters,
  onChange,
}: {
  filters: HistoryFilters;
  onChange: (filters: HistoryFilters) => void;
}) {
  const { owner } = useOrganization();
  const columns = useColumns();
  const history = useActionHistory(filters);
  // An MCP tool call's own row reads as a "via …" badge on the changes it made.
  const rows = useMemo(
    () =>
      history.data ? foldMcpCalls(history.data.pages.flatMap((page) => page.items)) : undefined,
    [history.data],
  );
  const filtered = Object.values(filters).some(Boolean);
  // The item's name where the console knows it, like the rows: an ID says little to the Owner.
  const itemName = useItemName({ type: filters.targetType, id: filters.targetId || null });
  const item =
    !filters.targetType || !readsHistoryOf(owner, filters.targetType)
      ? null
      : itemName
        ? `${TARGET_TYPE_LABELS[filters.targetType] ?? filters.targetType} “${itemName}”`
        : targetName({ type: filters.targetType, id: filters.targetId || null });

  return (
    <div className="flex flex-col gap-4">
      <Filters value={filters} onChange={onChange} />
      {(item || filtered) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {item && (
            <span className="badge badge-soft badge-primary gap-1">
              {t('audit.actionHistory.historyOfItem', {
                item: item,
              })}
              <button
                type="button"
                aria-label={t('audit.actionHistory.showEveryItem')}
                className="ml-1 cursor-pointer"
                onClick={() => onChange({ ...filters, targetType: '', targetId: '' })}
              >
                <X size={12} aria-hidden />
              </button>
            </span>
          )}
          {filtered && (
            <Button className="btn-ghost btn-xs" onClick={() => onChange(NO_HISTORY_FILTERS)}>
              {t('audit.actionHistory.clearFilters')}
            </Button>
          )}
        </div>
      )}
      {history.error ? (
        <ErrorState error={history.error} onRetry={() => void history.refetch()} />
      ) : !rows ? (
        <Loader variant="loading2" size="lg" block className="min-h-48" />
      ) : !rows.length ? (
        <Card>
          <EmptyState
            icon={ClockCounterClockwise}
            title={
              filtered
                ? t('audit.actionHistory.noActionsMatch')
                : t('audit.actionHistory.noActionsYet')
            }
            description={
              filtered
                ? t('audit.actionHistory.nothingMatchesTheseFiltersWidenThe')
                : owner
                  ? t('audit.actionHistory.actionsShowHereAsYourTeam')
                  : t('audit.actionHistory.integrationChangesShowHere')
            }
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <Table data={rows} columns={columns} emptyMessage={t('audit.actionHistory.noActions')} />
          {history.hasNextPage && (
            <Button
              className="btn-sm self-center"
              loading={history.isFetchingNextPage}
              onClick={() => void history.fetchNextPage()}
            >
              {t('audit.actionHistory.showOlderActions')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
