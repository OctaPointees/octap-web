import { useState } from 'react';
import { WarningCircle } from 'phosphor-react';
import { ConfirmDialog, useExitValue } from '@octap/shared/components';
import { fmtNumber } from '@/utils/format';
import type { Reward } from '../domain/draft';
import { endCopyLines, endDoneMessage } from '../domain/end';
import { useEndPreview, useEndVoucher } from '../hooks/useEndVoucher';
import type { RewardReport } from '../hooks/useRewards';
import { t } from '@octap/shared/i18n';

/**
 * "End now": asks before the Owner ends a published voucher for good. It counts the copies members
 * hold first, so the Owner sees what stays usable, and offers to refund the unused ones bought with
 * points. Stays mounted, so it animates in and out; `reward` opens it.
 */
export function EndDialog({
  reward,
  onDone,
  onClose,
}: {
  reward: Reward | null;
  onDone: RewardReport;
  onClose: () => void;
}) {
  const shown = useExitValue(reward);
  const [refund, setRefund] = useState(false);
  const [session, setSession] = useState(reward);
  if (reward !== session) {
    setSession(reward);
    setRefund(false);
  }
  const preview = useEndPreview(reward?.id ?? null);
  const end = useEndVoucher();
  const copies = preview.data;

  return (
    <ConfirmDialog
      open={!!reward}
      onOpenChange={(open) => !open && onClose()}
      title={t('rewards.end.title')}
      description={t('rewards.end.description', { value: shown?.title ?? '' })}
      confirmLabel={t('rewards.end.confirm')}
      tone="error"
      loading={end.isPending}
      confirmDisabled={!copies}
      onConfirm={() => {
        if (!reward || !copies) return;
        end.mutate(
          { voucherId: reward.id, refundUnused: refund && copies.paidUnused > 0 },
          {
            onSuccess: (result) => {
              onDone(result.voucher, endDoneMessage(result, fmtNumber));
              onClose();
            },
          },
        );
      }}
    >
      {preview.isPending && !!reward && (
        <p className="text-sm opacity-60">{t('rewards.end.counting')}</p>
      )}
      {preview.isError && (
        <p role="alert" className="alert alert-error alert-soft text-sm">
          <WarningCircle size={18} aria-hidden />
          <span>{preview.error.message}</span>
        </p>
      )}
      {copies && (
        <div className="flex flex-col gap-3 text-sm">
          {copies.paidUnused > 0 && (
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                className="checkbox checkbox-sm mt-0.5"
                checked={refund}
                disabled={end.isPending}
                onChange={(event) => setRefund(event.target.checked)}
              />
              <span>{t('rewards.end.refundOption')}</span>
            </label>
          )}
          <ul className="list-disc space-y-1 pl-5">
            {endCopyLines(copies, refund, fmtNumber).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </ConfirmDialog>
  );
}
