import { useState, type ReactNode } from 'react';
import { ArrowSquareOut, CaretDown, Check, Copy, Scales } from 'phosphor-react';
import { Button } from '../components/Button';
import { SidePanel } from '../components/Modal';
import { cn } from '../utils';
import { useLedgerNetwork } from './context';
import { EvidenceStateBadge, STATE_ICONS } from './EvidenceMarker';
import { LedgerExplainer } from './LedgerExplainer';
import {
  EVIDENCE_STATES,
  explorerUrl,
  formatWhen,
  shortId,
  type Evidence,
  type EvidenceStep,
  type LedgerId,
} from './model';

/** One of the view's four sections, always in the same order; titled like the member panel's. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b border-base-300 py-5 last:border-b-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function CopyId({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      className="btn-ghost btn-xs btn-square min-w-0"
      aria-label={`Copy ${label}`}
      title={`Copy ${label}`}
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
    >
      {copied ? <Check className="text-success" aria-hidden /> : <Copy aria-hidden />}
    </Button>
  );
}

/** Leaving OctaP is said out loud, and opens a new tab. */
function ExplorerLink({ id, className }: { id: LedgerId; className?: string }) {
  const href = explorerUrl(useLedgerNetwork(), id);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className={className}>
      <span>
        View on Suiscan<span className="font-normal opacity-70">, opens a public site</span>
      </span>
      <ArrowSquareOut size={16} aria-hidden />
    </a>
  );
}

function Timeline({ steps }: { steps: EvidenceStep[] }) {
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((step, index) => {
        const StepIcon = STATE_ICONS[step.state];
        return (
          <li key={index} className="flex items-start gap-3 text-sm">
            <StepIcon
              size={18}
              weight="bold"
              className={cn('mt-0.5 shrink-0', {
                'text-success': EVIDENCE_STATES[step.state].tone === 'success',
                'text-info': step.state === 'pending',
                'text-error': EVIDENCE_STATES[step.state].tone === 'error',
              })}
              aria-hidden
            />
            <div className="min-w-0">
              <p className="font-medium">
                {step.label}
                <span className="sr-only">: {EVIDENCE_STATES[step.state].label}</span>
              </p>
              <p className="text-xs opacity-60">
                {step.state === 'pending'
                  ? 'Waiting for the ledger'
                  : step.state === 'failed'
                    ? 'Not on the ledger'
                    : step.at
                      ? formatWhen(step.at)
                      : null}
              </p>
              {step.note && <p className="text-xs opacity-70">{step.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** "Details": the ledger identifiers, short and copyable, each with its own explorer link. */
function Details({ ids }: { ids: LedgerId[] }) {
  const network = useLedgerNetwork();
  if (!ids.length) return null;
  return (
    <details className="group rounded-box border border-base-300 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-medium">
        Details
        <span className="text-xs font-normal opacity-60">for developers and auditors</span>
        <CaretDown
          size={14}
          className="ml-auto transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <dl className="flex flex-col divide-y divide-base-300 border-t border-base-300">
        {ids.map((id) => {
          const href = explorerUrl(network, id);
          return (
            <div key={`${id.label}-${id.id}`} className="flex flex-col gap-1 px-3 py-2">
              <dt className="text-xs opacity-60">
                {id.label}
                <span className="ml-1 opacity-70">
                  ({id.kind === 'transaction' ? 'transaction digest' : 'object ID'})
                </span>
              </dt>
              <dd className="flex items-center gap-1">
                <span className="font-mono text-xs" title={id.id}>
                  {shortId(id.id)}
                </span>
                <CopyId value={id.id} label={id.label} />
                {href && (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="btn btn-ghost btn-xs btn-square min-w-0"
                    aria-label={`${id.label} on Suiscan, opens a public site`}
                    title="On Suiscan, opens a public site"
                  >
                    <ArrowSquareOut aria-hidden />
                  </a>
                )}
              </dd>
              <dd className="font-mono text-[0.6875rem] break-all opacity-50">{id.id}</dd>
            </div>
          );
        })}
        <div className="px-3 py-2 text-xs opacity-60">
          {network
            ? `Sui ${network}. Suiscan is a public explorer run by a third party.`
            : 'The network of this deployment is not set, so no explorer link is offered.'}
        </div>
      </dl>
    </details>
  );
}

function Body({ evidence, actions }: { evidence: Evidence; actions?: ReactNode }) {
  return (
    <>
      <Section title="What happened">
        <p className="text-lg font-semibold">{evidence.happened}</p>
        {evidence.context && <p className="text-sm opacity-70">{evidence.context}</p>}
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </Section>

      <Section title="What this proves">
        <p className="text-sm">{evidence.proves}</p>
        <LedgerExplainer />
      </Section>

      {/* Read out when it changes, such as a pending record the ledger just accepted. */}
      <Section title="Status">
        <div aria-live="polite" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <EvidenceStateBadge state={evidence.state} />
            <p className="text-sm opacity-80">{evidence.status}</p>
          </div>
          {evidence.steps.length > 0 && <Timeline steps={evidence.steps} />}
        </div>
      </Section>

      <Section title="Check it yourself">
        {evidence.receipt.length > 0 && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
            {evidence.receipt.map((fact, index) => (
              <div key={index} className="contents">
                <dt className="opacity-60">{fact.label}</dt>
                <dd className="min-w-0 break-words">{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {evidence.explorer && <ExplorerLink id={evidence.explorer} className="btn btn-sm w-fit" />}
        <Details ids={evidence.ids} />
      </Section>
    </>
  );
}

/**
 * The one evidence view: the same four sections, in the same order, on every screen and in both
 * portals. A side panel, so it can open over the panel a marker sits in.
 */
export function EvidencePanel({
  open,
  onOpenChange,
  evidence,
  loading = false,
  error,
  onRetry,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Null when nothing about the thing goes to the ledger. */
  evidence: Evidence | null | undefined;
  loading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  /** Links to the related record (the voucher, the member, the program). */
  actions?: ReactNode;
}) {
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      className="md:max-w-xl"
      title={
        <span className="flex items-center gap-3">
          <Scales size={24} aria-hidden />
          {evidence?.subject ?? 'Ledger evidence'}
        </span>
      }
      description="Evidence from the public ledger"
    >
      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 py-5 text-sm">
          <p className="text-error">Couldn&apos;t read the ledger record. {error.message}</p>
          {onRetry && (
            <Button className="btn-sm" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      ) : loading || evidence === undefined ? (
        <div
          role="status"
          className="flex min-h-64 flex-col items-center justify-center gap-2 text-sm"
        >
          <span className="loading loading-spinner loading-lg text-primary" aria-hidden />
          <span className="opacity-70">Reading the ledger record</span>
        </div>
      ) : evidence === null ? (
        <p className="py-5 text-sm opacity-70">
          Nothing about this goes to the public ledger, so there is no evidence to show.
        </p>
      ) : (
        <Body evidence={evidence} actions={actions} />
      )}
    </SidePanel>
  );
}
