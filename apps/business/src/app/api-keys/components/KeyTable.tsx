import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import {
  ArrowsLeftRight,
  ClockCounterClockwise,
  Eye,
  ListBullets,
  LockSimple,
  PencilSimple,
  PencilSimpleLine,
  Prohibit,
} from 'phosphor-react';
import type { ConsoleCredential } from '@octap/services';
import { Button, createColumnHelper, Table, type MenuAction } from '@octap/shared/components';
import { cn } from '@/utils/cn';
import { readsHistoryOf } from '@/app/audit/domain/audit';
import { historyPath, requestLogPath, transactionsPath } from '@/app/organization/utils';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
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
import { useTranslation } from 'react-i18next';

const column = createColumnHelper<ConsoleCredential>();

const timeOf = (iso: string | null) => (iso ? Date.parse(iso) : 0);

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
  const { slug } = useOrganization();
  const navigate = useNavigate();
  /**
   * A key's actions, the same on right-click and as the row's icon buttons: where to read what it did, then
   * renaming and revoking it for whoever may manage it. A revoked key keeps the first part.
   */
  const actionsFor = (key: ConsoleCredential): MenuAction[] => {
    const manage = isActiveKey(key) && canManageKey(key, owner);
    return [
      {
        id: 'calls',
        label: t('api-keys.keyTable.viewCalls'),
        icon: ListBullets,
        group: 'read',
        onSelect: () => void navigate(requestLogPath(slug, { credentialId: key.id })),
      },
      // A sandbox key's writes stay in the sandbox: only a live key has transactions here.
      ...(isSandboxKey(key)
        ? []
        : [
            {
              id: 'transactions',
              label: t('api-keys.keyTable.transactions'),
              icon: ArrowsLeftRight,
              group: 'read',
              onSelect: () => void navigate(transactionsPath(slug, { key: key.id })),
            },
          ]),
      ...(readsHistoryOf(owner, 'api_key')
        ? [
            {
              id: 'history',
              label: t('audit.historyLink.viewHistory'),
              icon: ClockCounterClockwise,
              group: 'read',
              onSelect: () => void navigate(historyPath(slug, 'api_key', key.id)),
            },
          ]
        : []),
      ...(manage
        ? [
            {
              id: 'rename',
              label: t('api-keys.keyTable.rename'),
              icon: PencilSimple,
              group: 'change',
              onSelect: () => onRename(key),
            },
            {
              id: 'revoke',
              label: t('api-keys.keyTable.revoke'),
              icon: Prohibit,
              tone: 'text-error',
              group: 'revoke',
              onSelect: () => onRevoke(key),
            },
          ]
        : []),
    ];
  };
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
        size: 168,
        enableSorting: false,
        // Its actions as icon buttons, shown on hover, the same as its right-click menu. A live key only the Owner
        // may manage keeps its lock, so it's clear why there's no Rename or Revoke.
        cell: ({ row }) => {
          const key = row.original;
          return (
            <span className="flex items-center justify-end gap-1">
              {isActiveKey(key) && !canManageKey(key, owner) && (
                <span
                  className="flex opacity-50"
                  title={t('api-keys.keyTable.onlyTheOwnerCanManageA')}
                >
                  <LockSimple
                    size={16}
                    aria-label={t('api-keys.keyTable.onlyTheOwnerCanManageThis')}
                  />
                </span>
              )}
              {actionsFor(key).map(({ id, label, icon: ActionIcon, tone, onSelect }) => (
                <Button
                  key={id}
                  className={cn(
                    // Shown on the row's hover, or while one has keyboard focus; always on touch.
                    'btn-ghost btn-xs btn-square min-w-0 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100',
                    tone,
                  )}
                  aria-label={t('api-keys.keyTable.actionForName', {
                    action: label,
                    name: key.name,
                  })}
                  title={label}
                  onClick={onSelect}
                >
                  {ActionIcon && <ActionIcon size={14} aria-hidden />}
                </Button>
              ))}
            </span>
          );
        },
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [owner, onRename, onRevoke, slug, t],
  );

  return (
    <Table
      data={keys}
      columns={columns}
      emptyMessage={emptyMessage}
      highlightRow={(key) => isHighlighted(key.id)}
      initialState={{ sorting: [{ id: 'lastUsed', desc: true }] }}
      // Right-click a key for a menu of the same actions as its row buttons.
      rowMenu={actionsFor}
    />
  );
}
