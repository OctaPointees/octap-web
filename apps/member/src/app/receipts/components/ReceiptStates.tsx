import { CloudSlash, MagnifyingGlass, Timer } from 'phosphor-react';
import { ReceiptError, type ReceiptProblem } from '@/services/receipts.service';
import { Card } from '@/app/layout/MemberShell';
import { t } from '@octap/shared/i18n';
import { Button } from '@octap/shared/components';

const PROBLEMS: Record<
  ReceiptProblem,
  { icon: typeof CloudSlash; title: string; detail: string; retry: boolean }
> = {
  'not-found': {
    icon: MagnifyingGlass,
    get title() {
      return t('receipts.receiptStates.weCouldntFindThisReceipt');
    },
    get detail() {
      return t('receipts.receiptStates.checkThatTheLinkIsComplete');
    },

    retry: false,
  },
  'too-many': {
    icon: Timer,
    get title() {
      return t('receipts.receiptStates.tooManyTriesFromThisConnection');
    },
    get detail() {
      return t('receipts.receiptStates.pleaseWaitAFewMinutesThen');
    },

    retry: false,
  },
  unavailable: {
    icon: CloudSlash,
    get title() {
      return t('receipts.receiptStates.weCantLoadThisReceiptRight');
    },
    get detail() {
      return t('receipts.receiptStates.pleaseTryAgainInAMoment');
    },

    retry: true,
  },
};

/** Why the receipt isn't shown, in plain words. */
export function ReceiptProblemView({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const problem = error instanceof ReceiptError ? error.problem : 'unavailable';
  const info = PROBLEMS[problem];
  const Icon = info.icon;
  return (
    <Card>
      <div className="flex flex-col items-center gap-3 py-6 text-center" role="alert">
        <Icon size={36} className="text-base-content/50" aria-hidden />
        <p className="text-lg font-semibold">{info.title}</p>
        <p className="text-sm text-base-content/70">{info.detail}</p>
        {info.retry && (
          <Button type="button" className="btn-primary min-h-11" onClick={onRetry}>
            {t('receipts.receiptStates.tryAgain')}
          </Button>
        )}
      </div>
    </Card>
  );
}

/** The receipt's shape while it loads. */
export function ReceiptSkeleton() {
  return (
    <div
      className="flex flex-col gap-5"
      aria-busy="true"
      aria-label={t('receipts.receiptStates.loadingTheReceipt')}
    >
      <div className="flex items-center gap-3">
        <div className="skeleton size-11 rounded-full" />
        <div className="flex flex-col gap-2">
          <div className="skeleton h-3 w-16" />
          <div className="skeleton h-4 w-40" />
        </div>
      </div>
      <div className="skeleton h-36 w-full rounded-box" />
      <div className="skeleton h-40 w-full rounded-box" />
    </div>
  );
}
