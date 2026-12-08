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
import type { ReceiptIssuer, ReceiptStep } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
import { explorerUrl, LedgerExplainer, shortId, type LedgerId } from '@octap/shared/evidence';
import { useChainCheck } from '@/queries/chain-check';
import type { Receipt } from '@/services/receipts.service';
import { formatWhen, recordState, signerSentence, stepSentence, stepsOf } from '../receipt-words';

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
        <p className="text-xs text-base-content/60">Issued by</p>
        <p className="line-clamp-2 leading-tight font-semibold">{issuer.name}</p>
        {issuer.verifiedBusiness && (
          <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-success">
            <ShieldCheck size={14} weight="fill" aria-hidden />
            Verified business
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
    recorded: { icon: CheckCircle, text: 'Recorded', tone: 'badge-success' },
    recording: { icon: HourglassMedium, text: 'Recording…', tone: 'badge-info' },
    failed: { icon: XCircle, text: "Didn't go through", tone: 'badge-error' },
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
        This is being recorded in the public record. It usually takes a few seconds; this page
        updates by itself.
      </p>
    );
  if (state === 'failed')
    return (
      <p className="text-sm text-base-content/80">
        This didn&apos;t go through, so nothing was recorded. If you expected it, contact {shop}.
      </p>
    );
  if (state === 'none') return null;
  return (
    <p className="text-sm text-base-content/80">
      This is in a public record. Nobody can change it afterwards, not even OctaP or {shop}. If
      something needs fixing, it shows up as a new line.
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
            {step.ledger?.status === 'PENDING' && <p className="text-sm text-info">Recording…</p>}
            {step.ledger?.status === 'FAILED' && (
              <p className="text-sm text-error">Didn&apos;t go through</p>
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
        <button type="button" className="btn btn-outline min-h-11" onClick={run}>
          Double-check
        </button>
      )}
      {(check.state === 'checking' || check.state === 'rechecking') && (
        <p className="flex items-center gap-2 text-sm" role="status">
          <span className="loading loading-spinner loading-sm" aria-hidden />
          {check.state === 'checking'
            ? 'Checking the public record…'
            : 'Not matching yet. Checking again…'}
        </p>
      )}
      {check.state === 'matches' && (
        <div className="flex flex-col gap-2" role="status">
          <p className="flex items-center gap-2 font-medium text-success">
            <ShieldCheck size={18} weight="fill" aria-hidden />
            Matches the public record
          </p>
          <CheckLines lines={check.lines} />
          <p className="text-xs text-base-content/60">
            Checked {formatWhen(check.at.toISOString())}
          </p>
        </div>
      )}
      {check.state === 'mismatch' && (
        <div className="flex flex-col gap-2" role="alert">
          <p className="flex items-center gap-2 font-medium text-error">
            <WarningOctagon size={18} weight="fill" aria-hidden />
            This doesn&apos;t match the public record.
          </p>
          <CheckLines lines={check.lines} />
          <p className="text-sm text-base-content/70">
            Share this page with the shop or with OctaP support so they can look into it.
          </p>
        </div>
      )}
      {check.state === 'unavailable' && (
        <p className="flex items-center gap-2 text-sm text-base-content/80" role="status">
          <CloudSlash size={18} aria-hidden />
          We couldn&apos;t reach the public record right now. Try again later.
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
            {!line.ok && <span className="sr-only"> (not confirmed)</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Help when something looks wrong: who to ask, and the page to send them. */
export function SomethingWrong({ shop, summary }: { shop: string; summary: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href;
    const text = `${summary}\nReceipt: ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Receipt from ${shop}`, text: summary, url });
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
        Something wrong?
        <CaretDown
          size={14}
          className="ml-auto transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="flex flex-col gap-3 px-4 pb-4 text-base-content/80">
        <p>Points and vouchers are given and taken back by {shop}, not by OctaP.</p>
        <p>Contact {shop} first, and send them the details of this receipt.</p>
        <button
          type="button"
          className="btn btn-sm btn-primary min-h-11 self-start"
          onClick={share}
        >
          <ShareNetwork size={16} aria-hidden />
          Share details
        </button>
        {copied && <p role="status">Copied. Paste it into your message to {shop}.</p>}
      </div>
    </details>
  );
}

/** Everything a specialist needs to look the receipt up themselves, folded away. */
export function TechnicalDetails({ receipt }: { receipt: Receipt }) {
  const network = receipt.chain.network;
  const ids: LedgerId[] = [];
  if (receipt.chain.creditAccountId)
    ids.push({ label: 'Account', id: receipt.chain.creditAccountId, kind: 'object' });
  if (receipt.kind === 'VOUCHER' && receipt.voucher.termsObjectId)
    ids.push({ label: 'Voucher terms', id: receipt.voucher.termsObjectId, kind: 'object' });
  for (const step of stepsOf(receipt))
    if (step.ledger?.digest)
      ids.push({ label: stepLabel(step), id: step.ledger.digest, kind: 'transaction' });
  return (
    <details className="group rounded-box border border-base-300 bg-base-100 text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 font-medium">
        Technical details
        <CaretDown
          size={14}
          className="ml-auto transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      {/* Labels as wide as the longest one, values take the rest: no spacing token says that. */}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 px-4 pb-4">
        <dt className="text-base-content/60">Network</dt>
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

function stepLabel(step: ReceiptStep): string {
  return step.kind
    .toLowerCase()
    .split('_')
    .map((word, index) => (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(' ');
}
