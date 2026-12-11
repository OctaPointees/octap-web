import { Warning } from 'phosphor-react';
import type { ConsoleCredential } from '@octap/services';
import { ConfirmDialog, useExitValue } from '@octap/shared/components';
import { fmtRelative } from '@/utils/format';
import { isStaleKey } from '../domain/keys';
import { useRevokeApiKey } from '../hooks/useApiKeys';
import { t } from '@octap/shared/i18n';

/** Confirms revoking a key, and warns when something is probably still using it. */
export function RevokeKeyDialog({
  apiKey,
  onClose,
}: {
  apiKey: ConsoleCredential | null;
  onClose: () => void;
}) {
  const revoke = useRevokeApiKey();
  const shown = useExitValue(apiKey);
  const lastUsedAt = shown && !isStaleKey(shown) ? shown.lastUsedAt : null;

  return (
    <ConfirmDialog
      open={!!apiKey}
      title={t('api-keys.revokeKeyDialog.revokeValue', {
        value: shown?.name ?? t('api-keys.revokeKeyDialog.thisKey'),
      })}
      description={t('api-keys.revokeKeyDialog.anythingUsingThisKeyStopsWorking')}
      confirmLabel={t('api-keys.revokeKeyDialog.revokeKey')}
      tone="error"
      loading={revoke.isPending}
      onOpenChange={(next) => !next && onClose()}
      onConfirm={() => apiKey && revoke.mutate(apiKey.id, { onSuccess: onClose })}
    >
      {lastUsedAt && (
        <p className="alert alert-warning alert-soft text-sm">
          <Warning size={16} aria-hidden />
          {t('api-keys.revokeKeyDialog.thisKeyWasUsedLastusedatSo', {
            lastUsedAt: fmtRelative(lastUsedAt),
          })}
        </p>
      )}
    </ConfirmDialog>
  );
}
