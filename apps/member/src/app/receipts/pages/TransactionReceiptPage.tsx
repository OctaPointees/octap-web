import { useParams } from 'react-router';
import { Card, MemberShell } from '@/app/layout/MemberShell';
import { useTransactionReceipt } from '@/queries/receipts';
import type { TransactionReceipt } from '@/services/receipts.service';
import {
  DoubleCheck,
  IssuerHeader,
  PromiseText,
  RecordBadge,
  SomethingWrong,
  StepsList,
  TechnicalDetails,
} from '../components/ReceiptParts';
import { ReceiptFooter } from '../components/ReceiptFooter';
import { ReceiptProblemView, ReceiptSkeleton } from '../components/ReceiptStates';
import { formatWhen, octapStepNote, transactionHeadline } from '../receipt-words';
import { t } from '@octap/shared/i18n';

/** `/r/t/:token`: one points change, opened from a signed link with no sign-in. */
export default function TransactionReceiptPage() {
  const { token = '' } = useParams();
  const receipt = useTransactionReceipt(token);
  return (
    <MemberShell width="receipt">
      {receipt.isPending ? (
        <ReceiptSkeleton />
      ) : receipt.isError ? (
        <ReceiptProblemView error={receipt.error} onRetry={() => void receipt.refetch()} />
      ) : (
        <TransactionReceiptView receipt={receipt.data} />
      )}
    </MemberShell>
  );
}

function TransactionReceiptView({ receipt }: { receipt: TransactionReceipt }) {
  const shop = receipt.issuer.name;
  const headline = transactionHeadline(receipt.step, shop);
  return (
    <>
      <IssuerHeader issuer={receipt.issuer} />
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <div className="flex flex-col gap-6 lg:col-span-3">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-2xl font-semibold tabular-nums">{headline}</p>
                <p className="text-sm text-base-content/70">{formatWhen(receipt.step.at)}</p>
              </div>
              <RecordBadge receipt={receipt} />
            </div>
            <PromiseText receipt={receipt} shop={shop} />
            <StepsList receipt={receipt} shop={shop} />
            <p className="text-xs text-base-content/60">
              {t('receipts.transactionReceiptPage.pointsHaveNoCashValue')}
            </p>
          </Card>
        </div>
        <div className="flex flex-col gap-4 lg:col-span-2">
          <DoubleCheck receipt={receipt} />
          <SomethingWrong
            shop={shop}
            summary={`${headline}, ${formatWhen(receipt.step.at)}`}
            note={octapStepNote(receipt.step)}
          />
          <TechnicalDetails receipt={receipt} />
        </div>
      </div>
      <ReceiptFooter />
    </>
  );
}
