import { useParams } from 'react-router';
import { VoucherTicket } from '@octap/shared/evidence';
import { Card, MemberShell } from '@/app/layout/MemberShell';
import { useVoucherReceipt } from '@/queries/receipts';
import type { VoucherReceipt } from '@/services/receipts.service';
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
import { benefitOf, formatDay, points, VOUCHER_STATUS } from '../receipt-words';

/** `/r/:serial`: one customer's voucher, opened from a shared link with no sign-in. */
export default function VoucherReceiptPage() {
  const { serial = '' } = useParams();
  const receipt = useVoucherReceipt(serial);
  return (
    <MemberShell width="receipt">
      {receipt.isPending ? (
        <ReceiptSkeleton />
      ) : receipt.isError ? (
        <ReceiptProblemView error={receipt.error} onRetry={() => void receipt.refetch()} />
      ) : (
        <VoucherReceiptView receipt={receipt.data} serial={serial} />
      )}
    </MemberShell>
  );
}

/** `SANG20-…9F2A`: enough to read out to staff, without spelling the whole link. */
function shortSerial(serial: string): string {
  const cut = serial.lastIndexOf('-');
  return cut < 0 ? serial : `${serial.slice(0, cut)}-…${serial.slice(-4)}`;
}

/**
 * One voucher's receipt. Opened by a Sui digest (`/verify/:digest`) there is no serial: the
 * ticket then shows no number, and a report names the digest instead.
 */
export function VoucherReceiptView({
  receipt,
  serial,
  digest,
}: {
  receipt: VoucherReceipt;
  serial?: string;
  digest?: string;
}) {
  const shop = receipt.issuer.name;
  const { voucher } = receipt;
  const status = VOUCHER_STATUS[voucher.status];
  const claimed = receipt.steps.find((step) => step.kind === 'VOUCHER_CLAIMED');
  return (
    <>
      <IssuerHeader issuer={receipt.issuer} />
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <div className="flex flex-col gap-6 lg:col-span-3">
          <VoucherTicket
            voucher={{
              title: voucher.title,
              benefit: benefitOf(receipt) ?? voucher.description ?? undefined,
              price: claimed?.points ? points(claimed.points) : 'Gift',
              validity: voucher.expiresAt
                ? `Use by ${formatDay(voucher.expiresAt)}`
                : 'No end date',
              serial: serial ? shortSerial(serial.toUpperCase()) : undefined,
              stamp: status.stamp,
            }}
          />
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-lg font-semibold">{status.label}</p>
              <RecordBadge receipt={receipt} />
            </div>
            <PromiseText receipt={receipt} shop={shop} />
            <h2 className="text-sm font-semibold text-base-content/70">What happened</h2>
            <StepsList receipt={receipt} shop={shop} />
            <p className="text-xs text-base-content/60">No cash value</p>
          </Card>
        </div>
        <div className="flex flex-col gap-4 lg:col-span-2">
          <DoubleCheck receipt={receipt} />
          <SomethingWrong
            shop={shop}
            summary={`${voucher.title} from ${shop}, ${
              serial ? `voucher no. ${serial.toUpperCase()}` : `public record ${digest ?? ''}`
            }`}
          />
          <TechnicalDetails receipt={receipt} />
        </div>
      </div>
      <ReceiptFooter />
    </>
  );
}
