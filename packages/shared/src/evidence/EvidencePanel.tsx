import { useState, type ReactNode } from 'react';
import {
  ArrowSquareOut,
  CaretDown,
  Check,
  Copy,
  GlobeHemisphereWest,
  Scales,
} from 'phosphor-react';
import { Button } from '../components/Button';
import { SidePanel } from '../components/Modal';
import { cn } from '../utils';
import { useLedgerNetwork } from './context';
import { EvidenceParties } from './EvidenceParties';
import { EvidenceStateBadge, STATE_ICONS } from './EvidenceMarker';
import { LedgerExplainer } from './LedgerExplainer';
import { VoucherTicket } from './VoucherTicket';
import {
  EVIDENCE_STATES,
  explorerUrl,
  formatWhen,
  shortId,
  type Evidence,
  type EvidenceFact,
  type EvidenceStep,
  type EvidenceTone,
  type LedgerId,
} from './model';
import { t } from '../i18n';

/** Written out in full so Tailwind finds every class. */
const TONE_SURFACE: Record<EvidenceTone, string> = {
  sealed: 'border-secondary/30 bg-secondary/6',
  success: 'border-success/30 bg-success/6',
  info: 'border-info/30 bg-info/6',
  error: 'border-error/30 bg-error/6',
  warning: 'border-warning/40 bg-warning/8',
  neutral: 'border-base-300 bg-base-200/60',
};
const TONE_TEXT: Record<EvidenceTone, string> = {
  sealed: 'text-secondary',
  success: 'text-success',
  info: 'text-info',
  error: 'text-error',
  warning: 'text-warning',
  neutral: 'text-base-content/60',
};

/** One of the view's sections, always in the same order; titled like the member panel's. */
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
      aria-label={t('evidence.evidencePanel.copyLabel', {
        label: label,
      })}
      title={t('evidence.evidencePanel.copyLabel', {
        label: label,
      })}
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

/**
 * The way out to the original record, in plain words: what it is (the original on the Sui
 * blockchain) before where it opens (Suiscan, a public site). Leaving OctaP is said out loud, and
 * opens a new tab.
 */
function ExplorerLink({ id }: { id: LedgerId }) {
  const href = explorerUrl(useLedgerNetwork(), id);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="group flex items-center gap-3 rounded-box border border-primary/25 bg-primary/6 p-3 text-left transition-colors hover:border-primary/45 hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary">
        <GlobeHemisphereWest size={22} weight="duotone" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-primary">
          {t('evidence.evidencePanel.viewOnSuiExplorer')}
        </span>
        <span className="block text-xs opacity-70">
          {t('evidence.evidencePanel.opensSuiscanAPublicExplorer')}
        </span>
      </span>
      <ArrowSquareOut
        size={18}
        className="shrink-0 text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        aria-hidden
      />
    </a>
  );
}

/** The record's steps as a line from first to last, each dot in the colour of its state. */
function Timeline({ steps }: { steps: EvidenceStep[] }) {
  return (
    <ol className="flex flex-col">
      {steps.map((step, index) => {
        const StepIcon = STATE_ICONS[step.state];
        const last = index === steps.length - 1;
        return (
          <li key={index} className="relative flex items-start gap-3 pb-4 text-sm last:pb-0">
            {!last && (
              <span className="absolute top-7 bottom-0 left-[13px] w-0.5 bg-base-300" aria-hidden />
            )}
            <span
              className={cn(
                'relative flex size-7 shrink-0 items-center justify-center rounded-full border',
                TONE_SURFACE[EVIDENCE_STATES[step.state].tone],
                TONE_TEXT[EVIDENCE_STATES[step.state].tone],
              )}
            >
              <StepIcon size={15} weight="bold" aria-hidden />
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="font-medium">
                {step.label}
                <span className="sr-only">: {EVIDENCE_STATES[step.state].label}</span>
              </p>
              <p className="text-xs tabular-nums opacity-60">
                {step.state === 'pending'
                  ? t('evidence.evidencePanel.verifying')
                  : step.state === 'failed'
                    ? t('evidence.evidencePanel.notVerified')
                    : step.at
                      ? formatWhen(step.at)
                      : t('evidence.evidencePanel.atTheStart')}
              </p>
              {step.note && <p className="text-xs opacity-70">{step.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** "Details": the Sui identifiers, short and copyable, each with its own explorer link. */
function Details({ ids }: { ids: LedgerId[] }) {
  const network = useLedgerNetwork();
  if (!ids.length) return null;
  return (
    <details className="group rounded-box border border-base-300 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-medium">
        {t('evidence.evidencePanel.details')}
        <span className="text-xs font-normal opacity-60">
          {t('evidence.evidencePanel.forDevelopersAndAuditors')}
        </span>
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
                  (
                  {id.kind === 'transaction'
                    ? t('evidence.evidencePanel.transactionDigest')
                    : t('evidence.evidencePanel.objectId')}
                  )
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
                    aria-label={t('evidence.evidencePanel.labelViewOnSuiExplorerOpens', {
                      label: id.label,
                    })}
                    title={t('evidence.evidencePanel.viewOnSuiExplorerSuiscan')}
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
            ? t('evidence.evidencePanel.suiNetworkSuiscanIsAPublic', {
                network: network,
              })
            : t('evidence.evidencePanel.theNetworkOfThisDeploymentIs')}
        </div>
      </dl>
    </details>
  );
}

/** The figure the record leads with: green coming in, brand colour going out, struck when it failed. */
function Figure({ evidence }: { evidence: Evidence }) {
  const figure = evidence.figure;
  if (!figure) return null;
  const failed = evidence.state === 'failed';
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span
        className={cn('text-4xl leading-none font-semibold tracking-tight tabular-nums', {
          'text-success': figure.direction === 'in' && !failed,
          'text-primary': figure.direction === 'out' && !failed,
          'line-through opacity-50': failed,
        })}
      >
        {figure.value}
      </span>
      <span className="text-sm opacity-70">{figure.unit}</span>
    </p>
  );
}

/**
 * The head of the view, washed in the colour of its state: the state and when the ledger took
 * it, what happened, and the figure it is about. Read out when it changes, such as a pending
 * record the ledger just accepted.
 */
function Seal({ evidence }: { evidence: Evidence }) {
  const tone = EVIDENCE_STATES[evidence.state].tone;
  return (
    <div
      aria-live="polite"
      className={cn('flex flex-col gap-3 rounded-box border p-4', TONE_SURFACE[tone])}
    >
      <div className="flex flex-wrap items-center gap-2">
        <EvidenceStateBadge state={evidence.state} />
        <p className="text-sm opacity-80">{evidence.status}</p>
      </div>
      <Figure evidence={evidence} />
      <div className="flex flex-col gap-0.5">
        <p className="leading-snug font-semibold text-balance">{evidence.happened}</p>
        {evidence.context && <p className="text-sm opacity-70">{evidence.context}</p>}
      </div>
    </div>
  );
}

/** What the record proves, said in the colour of its state, so a failure never reads as proof. */
function Proves({ evidence }: { evidence: Evidence }) {
  const tone = EVIDENCE_STATES[evidence.state].tone;
  const StateIcon = STATE_ICONS[evidence.state];
  return (
    <div className={cn('flex items-start gap-3 rounded-box border p-3', TONE_SURFACE[tone])}>
      <StateIcon
        size={22}
        weight="duotone"
        className={cn('mt-0.5 shrink-0', TONE_TEXT[tone])}
        aria-hidden
      />
      <p className="text-sm">{evidence.proves}</p>
    </div>
  );
}

function Receipt({ facts }: { facts: EvidenceFact[] }) {
  return (
    <dl className="rounded-box border border-base-300 bg-base-200/40 px-4 py-1 text-sm">
      {facts.map((fact, index) => (
        <div
          key={index}
          className="flex items-baseline justify-between gap-4 border-b border-dashed border-base-300 py-2 last:border-b-0"
        >
          <dt className="shrink-0 opacity-60 min-w-40">{fact.label}</dt>
          <dd className="min-w-0 text-right font-medium break-words tabular-nums">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Body({ evidence, actions }: { evidence: Evidence; actions?: ReactNode }) {
  return (
    <>
      <Section title={t('evidence.evidencePanel.whatHappened')}>
        <Seal evidence={evidence} />
        {evidence.voucher && <VoucherTicket voucher={evidence.voucher} />}
        {evidence.parties && <EvidenceParties parties={evidence.parties} />}
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </Section>

      <Section title={t('evidence.evidencePanel.whatThisMeans')}>
        <Proves evidence={evidence} />
        <LedgerExplainer />
      </Section>

      {evidence.steps.length > 0 && (
        <Section title={t('evidence.evidencePanel.stepByStep')}>
          <Timeline steps={evidence.steps} />
        </Section>
      )}

      <Section title={t('evidence.evidencePanel.checkItYourself')}>
        {evidence.receipt.length > 0 && <Receipt facts={evidence.receipt} />}
        {evidence.explorer && <ExplorerLink id={evidence.explorer} />}
        <Details ids={evidence.ids} />
      </Section>
    </>
  );
}

/**
 * The one evidence view: the same sections, in the same order, on every screen and in both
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
      className="md:max-w-3xl"
      title={
        <span className="flex items-center gap-3">
          <Scales size={24} aria-hidden />
          {evidence?.subject ?? t('evidence.evidencePanel.proof')}
        </span>
      }
      description={t('evidence.evidencePanel.proof')}
    >
      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 py-5 text-sm">
          <p className="text-error">
            {t('evidence.evidencePanel.couldntVerifyJustNowMessage', {
              message: error.message,
            })}
          </p>
          {onRetry && (
            <Button className="btn-sm" onClick={onRetry}>
              {t('evidence.evidencePanel.tryAgain')}
            </Button>
          )}
        </div>
      ) : loading || evidence === undefined ? (
        <div
          role="status"
          className="flex min-h-64 flex-col items-center justify-center gap-2 text-sm"
        >
          <span className="loading loading-spinner loading-lg text-primary" aria-hidden />
          <span className="opacity-70">{t('evidence.evidencePanel.verifying')}</span>
        </div>
      ) : evidence === null ? (
        <p className="py-5 text-sm opacity-70">
          {t('evidence.evidencePanel.nothingToVerifyForThisOne')}
        </p>
      ) : (
        <Body evidence={evidence} actions={actions} />
      )}
    </SidePanel>
  );
}
