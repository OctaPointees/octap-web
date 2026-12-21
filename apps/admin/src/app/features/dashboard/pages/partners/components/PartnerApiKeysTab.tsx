import { useMemo, useState } from 'react';
import { ArrowClockwise, Info, Key, LockKey, LockKeyOpen, Warning } from 'phosphor-react';
import type { PlatformApiCredential } from '@octap/internal-sdk';
import { Button, Modal, createColumnHelper } from '@octap/shared/components';
import { fmt, t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

import { TableCard } from '@/components/shared/TableCard';
import { ReasonPicker } from '@/components/shared/ReasonPicker';
import {
  API_KEY_BLOCK_REASONS,
  REASON_NOTE_MAX_LENGTH,
  apiKeyBlockReasonLabel,
  reasonProblem,
  type ApiKeyBlockReason,
} from '@/utils/reasons';
import { useBlockApiKey, usePartnerApiKeys, useUnblockApiKey } from '../usePartnerApiKeys';

const column = createColumnHelper<PlatformApiCredential>();

/** Core's message, or a plain fallback. */
const failureText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/** The key's block: the badge, the reason, the note and since when. */
function BlockedCell({ blocked }: { blocked: PlatformApiCredential['blocked'] }) {
  if (!blocked)
    return (
      <span className="badge badge-success badge-soft badge-sm">
        {t('partners.apiKeys.active')}
      </span>
    );
  return (
    <div className="flex flex-col items-start gap-1 py-1 whitespace-normal">
      <span className="badge badge-error badge-sm gap-1">
        <LockKey size={12} aria-hidden />
        {t('partners.apiKeys.blocked')}
      </span>
      <span className="text-sm font-medium">{apiKeyBlockReasonLabel(blocked.reasonCode)}</span>
      {blocked.note && <span className="text-xs opacity-70">{blocked.note}</span>}
      <span className="text-xs opacity-60">
        {t('partners.apiKeys.since', { date: fmt.dateTime(blocked.at) })}
      </span>
    </div>
  );
}

/**
 * The organization's API keys as OctaP sees them (`/partners/:id/api-keys`): each with its block, if
 * any, and Block or Unblock. A blocked key is refused on every call until it is unblocked; the
 * Owners are emailed each time. Reading the list is recorded in the organization's audit log.
 */
export function PartnerApiKeysTab({ organizationId }: { organizationId: string }) {
  // Rebuilds the memoized columns when the language changes.
  const { t } = useTranslation();
  const keys = usePartnerApiKeys(organizationId);
  const [blocking, setBlocking] = useState<PlatformApiCredential | null>(null);
  const [unblocking, setUnblocking] = useState<PlatformApiCredential | null>(null);

  const columns = useMemo(
    () => [
      column.accessor('name', {
        header: t('partners.apiKeys.name'),
        size: 220,
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col py-1">
            <span className="truncate font-medium">{row.original.name}</span>
            <span className="font-mono text-xs opacity-60">{row.original.keyPrefix}…</span>
          </div>
        ),
      }),
      column.accessor('environment', {
        header: t('partners.apiKeys.environment'),
        size: 120,
        cell: ({ getValue }) => (
          <span
            className={
              getValue() === 'LIVE'
                ? 'badge badge-primary badge-soft badge-sm'
                : 'badge badge-ghost badge-sm'
            }
          >
            {getValue() === 'LIVE' ? t('partners.apiKeys.live') : t('partners.apiKeys.sandbox')}
          </span>
        ),
      }),
      column.accessor('createdAt', {
        header: t('partners.apiKeys.created'),
        size: 130,
        cell: ({ getValue }) => <span className="tabular-nums">{fmt.date(getValue())}</span>,
      }),
      column.accessor('lastUsedAt', {
        header: t('partners.apiKeys.lastUsed'),
        size: 140,
        cell: ({ getValue }) => {
          const value = getValue();
          return value ? (
            <span className="tabular-nums">{fmt.dateTime(value)}</span>
          ) : (
            <span className="opacity-50">{t('partners.apiKeys.never')}</span>
          );
        },
      }),
      column.accessor('blocked', {
        header: t('partners.apiKeys.status'),
        size: 260,
        enableSorting: false,
        cell: ({ getValue }) => <BlockedCell blocked={getValue()} />,
      }),
      column.display({
        id: 'actions',
        size: 120,
        cell: ({ row }) =>
          row.original.blocked ? (
            <Button
              icon={LockKeyOpen}
              className="btn-sm btn-ghost"
              onClick={() => setUnblocking(row.original)}
            >
              {t('partners.apiKeys.unblock')}
            </Button>
          ) : (
            <Button
              icon={LockKey}
              className="btn-sm btn-ghost text-error"
              onClick={() => setBlocking(row.original)}
            >
              {t('partners.apiKeys.block')}
            </Button>
          ),
      }),
    ],
    [t],
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Key size={22} aria-hidden />
        <h2 className="text-base font-semibold">{t('partners.apiKeys.title')}</h2>
        <Button
          icon={ArrowClockwise}
          className="btn-outline btn-sm ml-auto"
          loading={keys.isFetching}
          onClick={() => void keys.refetch()}
        >
          {t('partners.apiKeys.reload')}
        </Button>
      </div>
      <p className="flex items-center gap-2 text-sm opacity-70">
        <Info size={16} aria-hidden className="shrink-0" />
        {t('partners.apiKeys.recorded')}
      </p>

      {keys.isPending ? (
        <div className="flex items-center gap-3 py-6 text-sm opacity-70">
          <span className="loading loading-spinner" />
          {t('partners.apiKeys.loading')}
        </div>
      ) : keys.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <p className="flex items-center gap-2 text-sm text-error">
            <Warning size={18} aria-hidden />
            {failureText(keys.error, t('partners.apiKeys.loadFailed'))}
          </p>
          <Button
            icon={ArrowClockwise}
            className="btn-outline btn-sm"
            onClick={() => void keys.refetch()}
          >
            {t('partners.apiKeys.retry')}
          </Button>
        </div>
      ) : (
        <TableCard data={keys.data} columns={columns} emptyMessage={t('partners.apiKeys.empty')} />
      )}

      <BlockKeyDialog
        organizationId={organizationId}
        apiKey={blocking}
        onClose={() => setBlocking(null)}
      />
      <UnblockKeyDialog
        organizationId={organizationId}
        apiKey={unblocking}
        onClose={() => setUnblocking(null)}
      />
    </section>
  );
}

/** Block one key: a reason from the list and a note (Other needs it). */
function BlockKeyDialog({
  organizationId,
  apiKey,
  onClose,
}: {
  organizationId: string;
  apiKey: PlatformApiCredential | null;
  onClose: () => void;
}) {
  const block = useBlockApiKey(organizationId);
  const [reasonCode, setReasonCode] = useState<ApiKeyBlockReason | null>(null);
  const [note, setNote] = useState('');
  // Kept while the dialog closes, so its text doesn't vanish mid-animation.
  const [shown, setShown] = useState<PlatformApiCredential | null>(apiKey);
  if (apiKey && apiKey !== shown) setShown(apiKey);
  const problem = reasonProblem(reasonCode, note);

  return (
    <Modal
      open={apiKey !== null}
      onOpenChange={(next) => !next && !block.isPending && onClose()}
      onExited={() => {
        setReasonCode(null);
        setNote('');
        setShown(null);
        block.reset();
      }}
      size="lg"
      title={t('partners.apiKeys.blockTitle', { name: shown?.name ?? '' })}
      description={t('partners.apiKeys.blockDescription')}
      footer={
        <>
          <Button className="btn-ghost" disabled={block.isPending} onClick={onClose}>
            {t('partners.apiKeys.cancel')}
          </Button>
          <Button
            icon={LockKey}
            className="btn-error"
            loading={block.isPending}
            disabled={!!problem || !shown}
            onClick={() =>
              shown &&
              reasonCode &&
              block.mutate(
                { credentialId: shown.id, reasonCode, note },
                { onSuccess: () => onClose() },
              )
            }
          >
            {t('partners.apiKeys.blockKey')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4" aria-busy={block.isPending}>
        <ReasonPicker
          reasons={API_KEY_BLOCK_REASONS}
          label={apiKeyBlockReasonLabel}
          value={reasonCode}
          onChange={setReasonCode}
          note={note}
          onNoteChange={setNote}
          disabled={block.isPending}
        />
        <div className="alert alert-info alert-soft text-sm" role="note">
          <Info size={18} aria-hidden />
          <span>{t('partners.apiKeys.ownersEmailed')}</span>
        </div>
        {block.isError && (
          <div className="alert alert-error alert-soft" role="alert">
            {failureText(block.error, t('partners.apiKeys.blockFailed'))}
          </div>
        )}
      </div>
    </Modal>
  );
}

/** Unblock one key, after a confirm; an optional internal note. */
function UnblockKeyDialog({
  organizationId,
  apiKey,
  onClose,
}: {
  organizationId: string;
  apiKey: PlatformApiCredential | null;
  onClose: () => void;
}) {
  const unblock = useUnblockApiKey(organizationId);
  const [note, setNote] = useState('');
  const [shown, setShown] = useState<PlatformApiCredential | null>(apiKey);
  if (apiKey && apiKey !== shown) setShown(apiKey);

  return (
    <Modal
      open={apiKey !== null}
      onOpenChange={(next) => !next && !unblock.isPending && onClose()}
      onExited={() => {
        setNote('');
        setShown(null);
        unblock.reset();
      }}
      title={t('partners.apiKeys.unblockTitle', { name: shown?.name ?? '' })}
      description={t('partners.apiKeys.unblockDescription')}
      footer={
        <>
          <Button className="btn-ghost" disabled={unblock.isPending} onClick={onClose}>
            {t('partners.apiKeys.cancel')}
          </Button>
          <Button
            icon={LockKeyOpen}
            className="btn-primary"
            loading={unblock.isPending}
            disabled={!shown}
            onClick={() =>
              shown &&
              unblock.mutate({ credentialId: shown.id, note }, { onSuccess: () => onClose() })
            }
          >
            {t('partners.apiKeys.unblockKey')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4" aria-busy={unblock.isPending}>
        <label className="flex flex-col gap-2">
          <span className="font-medium">{t('partners.apiKeys.unblockNote')}</span>
          <textarea
            className="textarea min-h-20 w-full"
            value={note}
            maxLength={REASON_NOTE_MAX_LENGTH}
            disabled={unblock.isPending}
            onChange={(event) => setNote(event.target.value)}
          />
          <span className="text-xs opacity-70">{t('partners.apiKeys.unblockNoteHint')}</span>
        </label>
        {unblock.isError && (
          <div className="alert alert-error alert-soft" role="alert">
            {failureText(unblock.error, t('partners.apiKeys.unblockFailed'))}
          </div>
        )}
      </div>
    </Modal>
  );
}
