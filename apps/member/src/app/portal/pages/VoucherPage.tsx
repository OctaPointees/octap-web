import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { CaretRight, CheckCircle, Copy, HourglassMedium, XCircle } from 'phosphor-react';
import type { MemberPortalProgram, MemberPortalVoucher } from '@octap/internal-sdk';
import { Card } from '@/app/layout/MemberShell';
import { benefitOf, formatWhen, points, recordState } from '@/app/receipts/receipt-words';
import { usePrograms, useVouchers } from '@/queries/portal';
import { useVoucherReceipt } from '@/queries/receipts';
import type { VoucherReceipt } from '@/services/receipts.service';
import { PortalShell } from '../components/PortalShell';
import { PortalProblem, PortalSkeleton } from '../components/PortalStates';
import { GoToShop, VerifiedBusiness } from '../components/ShopParts';
import { formatShortDay, lastUseDay } from '../portal-words';
import { NotFound } from './NotFound';

/** M3: one voucher, with how to use it and the number to read out to the shop's staff. */
export default function VoucherPage() {
  const { serial = '' } = useParams();
  const vouchers = useVouchers();
  const programs = usePrograms();
  if (vouchers.isError || programs.isError)
    return (
      <PortalShell>
        <PortalProblem
          onRetry={() => {
            void vouchers.refetch();
            void programs.refetch();
          }}
        />
      </PortalShell>
    );
  if (!vouchers.data || !programs.data)
    return (
      <PortalShell>
        <PortalSkeleton label="Loading the voucher" />
      </PortalShell>
    );
  const voucher = vouchers.data.vouchers.find((item) => item.serialCode === serial);
  const program = programs.data.programs.find(
    (item) => item.membershipId === voucher?.membershipId,
  );
  if (!voucher || !program) return <NotFound what="voucher" />;
  return <Voucher voucher={voucher} program={program} />;
}

function Voucher({
  voucher,
  program,
}: {
  voucher: MemberPortalVoucher;
  program: MemberPortalProgram;
}) {
  const shop = program.shop;
  // The receipt holds the steps: how it was got, when it was used, and whether it's verified.
  const receipt = useVoucherReceipt(voucher.serialCode).data;
  const ready = voucher.status === 'AVAILABLE';
  const benefit = receipt ? benefitOf(receipt) : undefined;

  return (
    <PortalShell>
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <div className="flex flex-col gap-6 lg:col-span-3">
          <Card>
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold tracking-tight">{voucher.title}</h1>
              {benefit && <p className="font-medium text-primary">{benefit}</p>}
              {voucher.description && (
                <p className="text-sm text-base-content/80">{voucher.description}</p>
              )}
            </div>
            <p className="flex flex-wrap items-center gap-x-1 text-xs text-base-content/70">
              Issued by {shop.name}
              {shop.verifiedBusiness && <span aria-hidden>·</span>}
              <VerifiedBusiness shop={shop} />
              <span aria-hidden>·</span> No cash value
            </p>
            <Status voucher={voucher} receipt={receipt} />
            {ready && <p className="text-sm">{lastUseDay(voucher)}</p>}
          </Card>

          {ready && shop.status === 'ACTIVE' && (
            <Card>
              <h2 className="font-semibold">How to use</h2>
              <p className="text-sm text-base-content/80">
                Open {shop.name}&apos;s app or website and pick this voucher at checkout.
              </p>
              <GoToShop shop={shop} className="sm:w-auto sm:self-start" />
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <HowYouGotIt receipt={receipt} shop={shop.name} />
            <SerialNumber serial={voucher.serialCode} />
            {receipt && <RecordedLink receipt={receipt} path={voucher.receiptPath} />}
          </Card>

          <Link
            to={`/help?shop=${voucher.membershipId}&voucher=${encodeURIComponent(voucher.serialCode)}`}
            className="link min-h-11 self-start text-sm"
          >
            Something wrong?
          </Link>
        </div>
      </div>
    </PortalShell>
  );
}

const stepOf = (receipt: VoucherReceipt | undefined, kind: string) =>
  receipt?.steps.find((step) => step.kind === kind);

/** The voucher's state in large words. */
function Status({ voucher, receipt }: { voucher: MemberPortalVoucher; receipt?: VoucherReceipt }) {
  const shop = voucher.shopName;
  const arrival = stepOf(receipt, 'VOUCHER_CLAIMED') ?? stepOf(receipt, 'VOUCHER_GRANTED');
  if (
    voucher.status === 'ISSUING' ||
    (voucher.status === 'AVAILABLE' && arrival?.ledger?.status === 'PENDING')
  )
    return (
      <div role="status">
        <p className="text-xl font-semibold">Getting your voucher ready…</p>
        <p className="text-sm text-base-content/70">You can use it in a moment.</p>
      </div>
    );
  const used = stepOf(receipt, 'VOUCHER_USED');
  const cancelled = stepOf(receipt, 'VOUCHER_CANCELLED');
  const text = {
    ISSUING: 'Verifying…',
    AVAILABLE: 'Ready to use',
    IN_USE: 'Verifying…',
    USED: used ? `Used on ${formatWhen(used.at)}` : 'Used',
    EXPIRED: voucher.expiresAt ? `Expired on ${formatShortDay(voucher.expiresAt)}` : 'Expired',
    CANCELLED: `Cancelled by ${shop}${cancelled?.points ? ` · ${points(cancelled.points)} returned` : ''}`,
  }[voucher.status];
  return (
    <p
      className={
        voucher.status === 'AVAILABLE'
          ? 'text-xl font-semibold text-success'
          : 'text-xl font-semibold'
      }
    >
      {text}
    </p>
  );
}

function HowYouGotIt({ receipt, shop }: { receipt?: VoucherReceipt; shop: string }) {
  const claimed = stepOf(receipt, 'VOUCHER_CLAIMED');
  const granted = stepOf(receipt, 'VOUCHER_GRANTED');
  if (claimed?.points)
    return (
      <p className="text-sm">
        You got this for {points(claimed.points)} on {formatShortDay(claimed.at)}
      </p>
    );
  if (granted)
    return (
      <p className="text-sm">
        {shop} gave you this on {formatShortDay(granted.at)}
      </p>
    );
  return null;
}

/** "Voucher no. SANG20-…9F2A": short to read, the whole number copied. */
function SerialNumber({ serial }: { serial: string }) {
  const [copied, setCopied] = useState(false);
  const dash = serial.indexOf('-');
  const short =
    dash > 0 && serial.length - dash > 8
      ? `${serial.slice(0, dash + 1)}…${serial.slice(-4)}`
      : serial;
  async function copy() {
    try {
      await navigator.clipboard.writeText(serial);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The clipboard is blocked: the number stays readable on screen.
    }
  }
  return (
    <div className="flex items-center gap-2 text-xs text-base-content/70">
      <span>
        Voucher no.{' '}
        <span className="font-mono" title={serial}>
          {short}
        </span>
      </span>
      <button
        type="button"
        className="btn btn-ghost btn-xs min-h-11 min-w-11"
        onClick={copy}
        aria-label="Copy the voucher number"
      >
        <Copy size={14} aria-hidden />
      </button>
      {copied && <span role="status">Copied</span>}
    </div>
  );
}

/** "Verified ✓" opens the receipt; on M3 the label shows, as this is the voucher's own page. */
function RecordedLink({ receipt, path }: { receipt: VoucherReceipt; path: string }) {
  const state = recordState(receipt);
  if (state === 'none') return null;
  const look = {
    recorded: { icon: CheckCircle, text: 'Verified', tone: 'text-success' },
    recording: { icon: HourglassMedium, text: 'Verifying…', tone: 'text-info' },
    failed: { icon: XCircle, text: "Didn't go through", tone: 'text-error' },
  }[state];
  const Icon = look.icon;
  return (
    <Link to={path} className="flex min-h-11 items-center gap-2 text-sm font-medium">
      <Icon size={18} weight="fill" className={look.tone} aria-hidden />
      {look.text}
      <CaretRight size={14} className="ml-auto text-base-content/40" aria-hidden />
    </Link>
  );
}
