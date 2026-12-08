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
import { formatWhen, transactionHeadline } from '../receipt-words';

/** `/r/t/:token`: one points change, opened from a signed link with no sign-in. */
export default function TransactionReceiptPage() {
  const { token = '' } = useParams();
  const receipt = useTransactionReceipt(token);
  return (
    <MemberShell>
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
        <p className="text-xs text-base-content/60">Points have no cash value</p>
      </Card>
      <DoubleCheck receipt={receipt} />
      <SomethingWrong shop={shop} summary={`${headline}, ${formatWhen(receipt.step.at)}`} />
      <TechnicalDetails receipt={receipt} />
      <ReceiptFooter />
    </>
  );
}
