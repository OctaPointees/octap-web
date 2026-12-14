import { useState } from 'react';
import { WarningCircle } from 'phosphor-react';
import { Button, ConfirmDialog, useExitValue } from '@octap/shared/components';
import { fmtNumber } from '@/utils/format';
import type { Reward } from '../domain/draft';
import { endCopyLines } from '../domain/end';
import { coreMessage } from '../domain/errors';
import { useEndPreview, useEndVoucher } from '../hooks/useEndVoucher';
import type { RewardReport } from '../hooks/useRewards';
import { t } from '@octap/shared/i18n';

/**
 * "End now": asks before the Owner ends a published voucher for good. It counts the copies members
 * hold first, so the Owner sees what stays usable, and offers to refund the unused ones bought with
 * points. A voucher already ended early opens it to refund the rest: the copies a first try left,
 * or claims that settled after it ended. Stays mounted, so it animates in and out; `reward` opens it.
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
  const preview = useEndPreview(shown?.id, !!reward);
  const end = useEndVoucher(onDone);
  // Only a fresh count: a re-opened dialog waits for its own.
  const copies = preview.isFetching ? undefined : preview.data;
  const retry = !!shown?.endedEarly;
  const refunds = retry || refund;

  return (
    <ConfirmDialog
      open={!!reward}
      onOpenChange={(open) => !open && onClose()}
      title={retry ? t('rewards.end.refundTitle') : t('rewards.end.title')}
      description={
        retry
          ? t('rewards.end.refundDescription')
          : t('rewards.end.description', { value: shown?.title ?? '' })
      }
      confirmLabel={retry ? t('rewards.end.refund') : t('rewards.end.confirm')}
      tone={retry ? 'primary' : 'error'}
      loading={end.isPending}
      confirmDisabled={!copies || (retry && copies.paidUnused === 0)}
      onConfirm={() => {
        if (!reward || !copies) return;
        end.mutate(
          { voucherId: reward.id, refundUnused: refunds && copies.paidUnused > 0, retry },
          { onSuccess: onClose },
        );
      }}
    >
      {preview.isFetching && <p className="text-sm opacity-60">{t('rewards.end.counting')}</p>}
      {preview.isError && !preview.isFetching && (
        <p role="alert" className="alert alert-error alert-soft text-sm">
          <WarningCircle size={18} aria-hidden />
          <span>{coreMessage(preview.error)}</span>
          <Button className="btn-sm" onClick={() => void preview.refetch()}>
            {t('components.display.retry')}
          </Button>
        </p>
      )}
      {copies && (
        <div className="flex flex-col gap-3 text-sm">
          {!retry && copies.paidUnused > 0 && (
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
          {retry && copies.paidUnused === 0 && (
            <p className="opacity-70">{t('rewards.end.nothingLeftToRefund')}</p>
          )}
          <ul className="list-disc space-y-1 pl-5">
            {endCopyLines(copies, refunds, fmtNumber).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </ConfirmDialog>
  );
}
