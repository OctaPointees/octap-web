import { useMemo } from 'react';
import { Link } from 'react-router';
import { Eye, LockSimple, PencilSimple, PencilSimpleLine } from 'phosphor-react';
import type { ConsoleCredential } from '@octap/services';
import { Button, createColumnHelper, Table } from '@octap/shared/components';
import { HistoryLink } from '@/app/audit/components/HistoryLink';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { requestLogPath, transactionsPath } from '@/app/organization/utils';
import { fmtDate, fmtRelative } from '@/utils/format';
import {
  accessLabel,
  canManageKey,
  hasWriteAccess,
  isActiveKey,
  isSandboxKey,
  isStaleKey,
  STALE_KEY_DAYS,
} from '../domain/keys';
import { SandboxBadge } from './SandboxBadge';
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

const column = createColumnHelper<ConsoleCredential>();

const timeOf = (iso: string | null) => (iso ? Date.parse(iso) : 0);

/** Opens the calls a key made, revoked keys included: their calls stay in the log. */
function ViewCalls({ keyId, name }: { keyId: string; name: string }) {
  const { slug } = useOrganization();
  return (
    <Link
      className="btn btn-ghost btn-xs min-w-0"
      to={requestLogPath(slug, { credentialId: keyId })}
      aria-label={t('api-keys.keyTable.viewCallsMadeWithName', {
        name: name,
      })}
    >
      {t('api-keys.keyTable.viewCalls')}
    </Link>
  );
}

/**
 * What a key changed, kept for good: its earns, redemptions, voucher claims and reversals. Calls
 * says how often it knocked (30 days); Transactions says what it did.
 */
function KeyTransactions({ keyId, name }: { keyId: string; name: string }) {
  const { slug } = useOrganization();
  return (
    <Link
      className="btn btn-ghost btn-xs min-w-0"
      to={transactionsPath(slug, { key: keyId })}
      aria-label={t('api-keys.keyTable.transactionsWrittenWithName', { name })}
    >
      {t('api-keys.keyTable.transactions')}
    </Link>
  );
}

/** The keys in one tab, most recently used first. Revoked keys are a record, with no actions. */
export function KeyTable({
  keys,
  owner,
  emptyMessage,
  isHighlighted,
  onRename,
  onRevoke,
}: {
  keys: ConsoleCredential[];
  owner: boolean;
  emptyMessage: string;
  isHighlighted: (id: string) => boolean;
  onRename: (key: ConsoleCredential) => void;
  onRevoke: (key: ConsoleCredential) => void;
}) {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const columns = useMemo(
    () => [
      column.accessor('name', {
        header: t('api-keys.keyTable.key'),
        size: 340,
        cell: ({ row }) => (
          <span className="block min-w-0">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate font-medium">{row.original.name}</span>
              {isSandboxKey(row.original) && <SandboxBadge />}
            </span>
            <span className="block truncate font-mono text-xs opacity-60">
              {row.original.keyPrefix}••••
            </span>
          </span>
        ),
      }),
      column.accessor(accessLabel, {
        id: 'access',
        header: t('api-keys.keyTable.access'),
        size: 180,
        enableColumnFilter: true,
        cell: ({ row, getValue }) => {
          const AccessIcon = hasWriteAccess(row.original) ? PencilSimpleLine : Eye;
          return (
            <span className="flex items-center gap-2 text-sm">
              <AccessIcon size={16} className="shrink-0 opacity-60" aria-hidden />
              {getValue()}
            </span>
          );
        },
      }),
      column.accessor((key) => timeOf(key.lastUsedAt), {
        id: 'lastUsed',
        header: t('api-keys.keyTable.lastUsed'),
        size: 180,
        cell: ({ row }) => {
          const key = row.original;
          return (
            <span className="flex items-center gap-2 text-sm">
              {key.lastUsedAt ? fmtRelative(key.lastUsedAt) : t('api-keys.keyTable.never')}
              {key.lastUsedAt && isActiveKey(key) && isStaleKey(key) && (
                <span
                  className="badge badge-soft badge-warning badge-sm"
                  title={t('api-keys.keyTable.notUsedInTheLastStale', {
                    STALE_KEY_DAYS: STALE_KEY_DAYS,
                  })}
                >
                  {t('api-keys.keyTable.idle')}
                </span>
              )}
            </span>
          );
        },
      }),
      column.accessor((key) => timeOf(key.createdAt), {
        id: 'created',
        header: t('api-keys.keyTable.created'),
        size: 130,
        cell: ({ row }) => (
          <span className="text-sm">
            {row.original.createdAt
              ? fmtDate(row.original.createdAt)
              : t('api-keys.keyTable.unknown')}
          </span>
        ),
      }),
      column.display({
        id: 'actions',
        size: 320,
        enableSorting: false,
        cell: ({ row }) => {
          const key = row.original;
          // A sandbox key's writes stay in the sandbox: only a live key has transactions here.
          const calls = (
            <>
              <ViewCalls keyId={key.id} name={key.name} />
              {!key.keyPrefix.startsWith('octap_test_') && (
                <KeyTransactions keyId={key.id} name={key.name} />
              )}
            </>
          );
          // A revoked key's history stays readable.
          const history = (
            <HistoryLink targetType="api_key" targetId={key.id} compact={{ label: key.name }} />
          );
          if (!isActiveKey(key))
            return (
              <span className="flex items-center justify-end gap-1">
                {calls}
                {history}
              </span>
            );
          if (!canManageKey(key, owner))
            return (
              <span className="flex items-center justify-end gap-1">
                {calls}
                <span
                  className="flex pr-2 opacity-50"
                  title={t('api-keys.keyTable.onlyTheOwnerCanManageA')}
                >
                  <LockSimple
                    size={16}
                    aria-label={t('api-keys.keyTable.onlyTheOwnerCanManageThis')}
                  />
                </span>
              </span>
            );
          return (
            <span className="flex items-center justify-end gap-1">
              {calls}
              {history}
              <Button
                className="btn-ghost btn-xs btn-square min-w-0"
                aria-label={t('api-keys.keyTable.renameName', {
                  name: key.name,
                })}
                title={t('api-keys.keyTable.rename')}
                onClick={() => onRename(key)}
              >
                <PencilSimple size={14} />
              </Button>
              <Button
                className="btn-ghost btn-xs min-w-0 text-error"
                aria-label={t('api-keys.keyTable.revokeName', {
                  name: key.name,
                })}
                onClick={() => onRevoke(key)}
              >
                {t('api-keys.keyTable.revoke')}
              </Button>
            </span>
          );
        },
      }),
    ],
    [owner, onRename, onRevoke, t],
  );

  return (
    <Table
      data={keys}
      columns={columns}
      emptyMessage={emptyMessage}
      highlightRow={(key) => isHighlighted(key.id)}
      initialState={{ sorting: [{ id: 'lastUsed', desc: true }] }}
    />
  );
}
