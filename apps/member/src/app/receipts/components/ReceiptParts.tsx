import { useState } from 'react';
import {
  CaretDown,
  CheckCircle,
  CloudSlash,
  HourglassMedium,
  ShieldCheck,
  ShareNetwork,
  WarningOctagon,
  XCircle,
} from 'phosphor-react';
import { SealCheck } from '@octap/shared/evidence';
import type { ReceiptIssuer, ReceiptStep } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
import { explorerUrl, LedgerExplainer, shortId, type LedgerId } from '@octap/shared/evidence';
import { useChainCheck } from '@/queries/chain-check';
import type { Receipt } from '@/services/receipts.service';
import {
  atSentenceEnd,
  formatWhen,
  recordState,
  signerSentence,
  stepSentence,
  stepsOf,
} from '../receipt-words';
import { t } from '@octap/shared/i18n';
import { Button } from '@octap/shared/components';

/** Who issued the points or voucher: the shop's promise, not OctaP's. */
export function IssuerHeader({ issuer }: { issuer: ReceiptIssuer }) {
  const [logoFailed, setLogoFailed] = useState(false);
  return (
    <header className="flex items-center gap-3">
      {issuer.logoUrl && !logoFailed ? (
        <img
          src={issuer.logoUrl}
          alt=""
          className="size-11 shrink-0 rounded-full bg-base-100 object-cover ring-1 ring-base-300"
          onError={() => setLogoFailed(true)}
        />
      ) : (
        <span
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/15 text-lg font-semibold text-primary"
          aria-hidden
        >
          {issuer.name.trim().charAt(0).toUpperCase()}
        </span>
      )}
      <div className="min-w-0">
        <p className="text-xs text-base-content/60">{t('receipts.receiptParts.issuedBy')}</p>
        <p className="line-clamp-2 leading-tight font-semibold">{issuer.name}</p>
        {issuer.verifiedBusiness && (
          <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-success">
            <ShieldCheck size={14} weight="fill" aria-hidden />
            {t('receipts.receiptParts.verifiedBusiness')}
          </p>
        )}
      </div>
    </header>
  );
}

/** The whole receipt's state. Always words and an icon, never colour alone. */
export function RecordBadge({ receipt }: { receipt: Receipt }) {
  const state = recordState(receipt);
  if (state === 'none') return null;
  const look = {
    recorded: {
      icon: CheckCircle,
      text: t('receipts.receiptParts.verified'),
      tone: 'badge-success',
    },
    recording: {
      icon: HourglassMedium,
      text: t('receipts.receiptParts.verifying'),
      tone: 'badge-info',
    },
    failed: {
      icon: XCircle,
      text: t('receipts.receiptParts.didntGoThrough'),
      tone: 'badge-error',
    },
  }[state];
  const Icon = look.icon;
  return (
    <span className={cn('badge badge-soft gap-1 font-medium', look.tone)}>
      <Icon size={14} weight="bold" aria-hidden />
      {look.text}
    </span>
  );
}

/** The one sentence that says why this receipt can be trusted, or why it can't be yet. */
export function PromiseText({ receipt, shop }: { receipt: Receipt; shop: string }) {
  const state = recordState(receipt);
  if (state === 'recording')
    return (
      <p className="text-sm text-base-content/80">
        {t('receipts.receiptParts.thisIsBeingVerifiedItUsually')}
      </p>
    );
  if (state === 'failed')
    return (
      <p className="text-sm text-base-content/80">
        {t('receipts.receiptParts.thisDidntGoThroughSoNothing', { shop: atSentenceEnd(shop) })}
      </p>
    );
  if (state === 'none') return null;
  return (
    <p className="text-sm text-base-content/80">
      {t('receipts.receiptParts.thisIsInAPublicRecord', { shop: atSentenceEnd(shop) })}
    </p>
  );
}

/** What happened, oldest first, with who approved each step. */
export function StepsList({ receipt, shop }: { receipt: Receipt; shop: string }) {
  return (
    <ol className="flex flex-col gap-3">
      {stepsOf(receipt).map((step, index) => (
        <li key={`${step.kind}-${index}`} className="flex gap-3">
          <StepIcon step={step} />
          <div className="min-w-0">
            <p className="font-medium">{stepSentence(step, shop)}</p>
            <p className="text-sm text-base-content/70">
              {formatWhen(step.at)} · {signerSentence(step, shop)}
            </p>
            {step.ledger?.status === 'PENDING' && (
              <p className="text-sm text-info">{t('receipts.receiptParts.verifying')}</p>
            )}
            {step.ledger?.status === 'FAILED' && (
              <p className="text-sm text-error">{t('receipts.receiptParts.didntGoThrough')}</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

function StepIcon({ step }: { step: ReceiptStep }) {
  const status = step.ledger?.status;
  if (status === 'PENDING')
    return <HourglassMedium size={20} className="mt-0.5 shrink-0 text-info" aria-hidden />;
  if (status === 'FAILED')
    return <XCircle size={20} className="mt-0.5 shrink-0 text-error" aria-hidden />;
  return <CheckCircle size={20} className="mt-0.5 shrink-0 text-success" aria-hidden />;
}

/** "Double-check": the browser reads the public record itself, not OctaP. */
export function DoubleCheck({ receipt }: { receipt: Receipt }) {
  const { check, run } = useChainCheck(receipt);
  if (recordState(receipt) !== 'recorded') return null;
  return (
    <section className="flex flex-col gap-3">
      {(check.state === 'idle' || check.state === 'unavailable' || check.state === 'mismatch') && (
        <Button type="button" className="btn-outline min-h-11" onClick={run}>
          {t('receipts.receiptParts.doubleCheck')}
        </Button>
      )}
      {(check.state === 'checking' || check.state === 'rechecking') && (
        <p className="flex items-center gap-2 text-sm" role="status">
          <span className="loading loading-spinner loading-sm" aria-hidden />
          {check.state === 'checking'
            ? t('receipts.receiptParts.checkingThePublicRecord')
            : t('receipts.receiptParts.notMatchingYetCheckingAgain')}
        </p>
      )}
      {check.state === 'matches' && (
        <div className="flex flex-col gap-2" role="status">
          <p className="flex items-center gap-2 font-medium text-secondary">
            <SealCheck size={18} weight="fill" aria-hidden />
            {t('receipts.receiptParts.matchesThePublicRecord')}
          </p>
          <CheckLines lines={check.lines} />
          <p className="text-xs text-base-content/60">
            {t('receipts.receiptParts.checkedValue', {
              value: formatWhen(check.at.toISOString()),
            })}
          </p>
        </div>
      )}
      {check.state === 'mismatch' && (
        <div className="flex flex-col gap-2" role="alert">
          <p className="flex items-center gap-2 font-medium text-error">
            <WarningOctagon size={18} weight="fill" aria-hidden />
            {t('receipts.receiptParts.thisDoesntMatchThePublicRecord')}
          </p>
          <CheckLines lines={check.lines} />
          <p className="text-sm text-base-content/70">
            {t('receipts.receiptParts.shareThisPageWithTheShop')}
          </p>
        </div>
      )}
      {check.state === 'unavailable' && (
        <p className="flex items-center gap-2 text-sm text-base-content/80" role="status">
          <CloudSlash size={18} aria-hidden />
          {t('receipts.receiptParts.weCouldntReachThePublicRecord')}
        </p>
      )}
      <LedgerExplainer />
    </section>
  );
}

function CheckLines({ lines }: { lines: { label: string; ok: boolean }[] }) {
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {lines.map((line) => (
        <li key={line.label} className="flex items-center gap-2">
          {line.ok ? (
            <CheckCircle size={16} weight="fill" className="text-success" aria-hidden />
          ) : (
            <XCircle size={16} weight="fill" className="text-error" aria-hidden />
          )}
          <span>
            {line.label}
            {!line.ok && (
              <span className="sr-only"> {t('receipts.receiptParts.notConfirmed')}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Help when something looks wrong: who to ask, and the page to send them. */
export function SomethingWrong({
  shop,
  summary,
  note = null,
}: {
  shop: string;
  summary: string;
  /** Said instead of "given and taken back by the shop", for a step OctaP did itself. */
  note?: string | null;
}) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href;
    const text = `${summary}\n${t('receipts.receiptParts.receiptLine', { url })}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: t('receipts.receiptParts.receiptFromShop', {
            shop: shop,
          }),
          text: summary,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // The customer closed the share sheet, or the clipboard is blocked: nothing to undo.
    }
  }
  return (
    <details className="group rounded-box border border-base-300 bg-base-100 text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 font-medium">
        {t('receipts.receiptParts.somethingWrong')}
        <CaretDown
          size={14}
          className="ml-auto transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="flex flex-col gap-3 px-4 pb-4 text-base-content/80">
        <p>
          {note ??
            t('receipts.receiptParts.pointsAndVouchersAreGivenAnd', {
              shop: shop,
            })}
        </p>
        <p>
          {t('receipts.receiptParts.contactShopFirstAndSendThem', {
            shop: shop,
          })}
        </p>
        <button
          type="button"
          className="btn btn-sm btn-primary min-h-11 self-start"
          onClick={share}
        >
          <ShareNetwork size={16} aria-hidden />
          {t('receipts.receiptParts.shareDetails')}
        </button>
        {copied && (
          <p role="status">
            {t('receipts.receiptParts.copiedPasteItIntoYourMessage', { shop: atSentenceEnd(shop) })}
          </p>
        )}
      </div>
    </details>
  );
}

/** Everything a specialist needs to look the receipt up themselves, folded away. */
export function TechnicalDetails({ receipt }: { receipt: Receipt }) {
  const network = receipt.chain.network;
  const ids: LedgerId[] = [];
  if (receipt.chain.creditAccountId)
    ids.push({
      label: t('receipts.receiptParts.account'),
      id: receipt.chain.creditAccountId,
      kind: 'object',
    });
  if (receipt.kind === 'VOUCHER' && receipt.voucher.termsObjectId)
    ids.push({
      label: t('receipts.receiptParts.voucherTerms'),
      id: receipt.voucher.termsObjectId,
      kind: 'object',
    });
  for (const step of stepsOf(receipt))
    if (step.ledger?.digest)
      ids.push({ label: stepLabel(step), id: step.ledger.digest, kind: 'transaction' });
  return (
    <details className="group rounded-box border border-base-300 bg-base-100 text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 font-medium">
        {t('receipts.receiptParts.technicalDetails')}
        <CaretDown
          size={14}
          className="ml-auto transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      {/* Labels as wide as the longest one, values take the rest: no spacing token says that. */}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 px-4 pb-4">
        <dt className="text-base-content/60">{t('receipts.receiptParts.network')}</dt>
        <dd>Sui {network}</dd>
        {ids.map((id) => {
          const href = explorerUrl(network, id);
          return (
            <div key={`${id.label}-${id.id}`} className="contents">
              <dt className="text-base-content/60">{id.label}</dt>
              <dd className="min-w-0 font-mono">
                {href ? (
                  <a className="link break-all" href={href} target="_blank" rel="noreferrer">
                    {shortId(id.id, 10, 6)}
                  </a>
                ) : (
                  <span className="break-all">{id.id}</span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </details>
  );
}

const STEP_LABEL: Record<ReceiptStep['kind'], () => string> = {
  POINTS_ADJUSTED: () => t('receipts.words.stepPointsAdjusted'),
  POINTS_EARNED: () => t('receipts.words.stepPointsEarned'),
  POINTS_EXPIRED: () => t('receipts.words.stepPointsExpired'),
  POINTS_RETURNED: () => t('receipts.words.stepPointsReturned'),
  POINTS_RETURNED_BY_OCTAP: () => t('receipts.words.stepPointsReturnedByOctap'),
  POINTS_SPENT: () => t('receipts.words.stepPointsSpent'),
  POINTS_SPENT_UNPREPARED: () => t('receipts.words.stepPointsSpentOutside'),
  POINTS_TAKEN_BACK: () => t('receipts.words.stepPointsTakenBack'),
  VOUCHER_CANCELLED: () => t('receipts.words.stepVoucherCancelled'),
  VOUCHER_CLAIMED: () => t('receipts.words.stepVoucherClaimed'),
  VOUCHER_GRANTED: () => t('receipts.words.stepVoucherGiven'),
  VOUCHER_USED: () => t('receipts.words.stepVoucherUsed'),
};

function stepLabel(step: ReceiptStep): string {
  return STEP_LABEL[step.kind]();
}
