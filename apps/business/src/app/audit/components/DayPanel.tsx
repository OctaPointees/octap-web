import { useState, type ReactNode } from 'react';
import {
  ArrowSquareOut,
  CaretDown,
  Check,
  CheckCircle,
  Copy,
  DownloadSimple,
  Exam,
  ShieldCheck,
  WarningCircle,
  WarningOctagon,
  type Icon,
} from 'phosphor-react';
import { OctapError } from '@octap/internal-sdk';
import { Button, SidePanel } from '@octap/shared/components';
import { explorerUrl, ledgerNetworkOf } from '@octap/shared/evidence';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import { periodLabel, VERIFY_COMMAND, type DayCheck } from '../domain/audit';
import { useCheckDay, useDownloadDay, useSealedDay } from '../hooks/useAudit';
import { DayStatus } from './DayStatus';

/** One figure in the row of tiles at the top, such as "Transactions 4". */
function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-box border border-base-300 bg-base-100 p-4">
      <dt className="text-xs font-medium tracking-wide uppercase opacity-60">{label}</dt>
      <dd className="mt-1 truncate text-lg font-bold tabular-nums">{children}</dd>
    </div>
  );
}

/** A bordered card with an icon and a heading, and an optional action on the heading's right. */
function Section({
  icon: SectionIcon,
  title,
  action,
  children,
}: {
  icon: Icon;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <SectionIcon size={20} className="text-primary" aria-hidden />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A command on one line in a code box, with a button to copy it. */
function CommandBox({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-field bg-base-200 py-1.5 pr-1.5 pl-3">
      <code className="min-w-0 flex-1 truncate font-mono text-sm">{command}</code>
      <button
        type="button"
        className="btn btn-ghost btn-xs gap-1"
        aria-label="Copy the command"
        onClick={() => {
          void navigator.clipboard?.writeText(command);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        }}
      >
        {copied ? (
          <Check size={14} className="text-success" aria-hidden />
        ) : (
          <Copy size={14} aria-hidden />
        )}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 border-b border-base-200 py-2 text-sm last:border-0">
      <dt className="opacity-60">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

/** The check's outcome. Nothing reads as a pass until the browser's own check has said so. */
function CheckResult({ check }: { check: DayCheck }) {
  if (check.verdict === 'match')
    return (
      <div role="status" className="alert alert-success alert-soft text-sm">
        <CheckCircle size={20} weight="duotone" aria-hidden />
        <div>
          <p className="font-semibold">Records match the seal</p>
          <p className="opacity-80">Checked in your browser at {fmtDateTime(check.checkedAt)}.</p>
        </div>
      </div>
    );
  if (check.verdict === 'changed')
    return (
      <div role="alert" className="alert alert-error alert-soft text-sm">
        <WarningOctagon size={20} weight="duotone" aria-hidden />
        <div>
          <p className="font-semibold">Records changed after sealing</p>
          <ul className="list-disc pl-4 opacity-80">
            {check.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      </div>
    );
  return (
    <div role="alert" className="alert alert-warning alert-soft text-sm">
      <WarningCircle size={20} weight="duotone" aria-hidden />
      <div>
        <p className="font-semibold">Couldn't check just now</p>
        <p className="opacity-80">
          Nothing was checked, so this says nothing either way. Try again in a moment.
        </p>
      </div>
    </div>
  );
}

const refusal = (error: unknown) =>
  error instanceof OctapError || error instanceof Error ? error.message : 'Something went wrong.';

/** One sealed day: its figures, the check, the auditor's file, and where the seal is. */
export function DayPanel({
  periodId,
  onClose,
  onHowTo,
}: {
  periodId: string | null;
  onClose: () => void;
  onHowTo: () => void;
}) {
  const day = useSealedDay(periodId);
  const check = useCheckDay();
  const download = useDownloadDay();
  const data = day.data;
  const sealed = data?.status === 'SEALED' && !!data.seal;
  // A result belongs to the day it was checked for.
  const result = check.variables === periodId ? check.data : undefined;
  const ledgerLink =
    data?.seal &&
    explorerUrl(ledgerNetworkOf(data.seal.network), {
      kind: 'transaction',
      label: 'Seal transaction',
      id: data.seal.transactionDigest,
    });

  const close = () => {
    check.reset();
    download.reset();
    onClose();
  };

  return (
    <SidePanel
      open={!!periodId}
      onOpenChange={(open) => !open && close()}
      title={
        data ? (
          <span className="flex flex-wrap items-center gap-3">
            <span className="text-2xl font-bold tracking-tight">{periodLabel(data)}</span>
            <DayStatus day={data} />
          </span>
        ) : (
          'Sealed day'
        )
      }
      description="The day's points transactions and actions, sealed."
    >
      {day.error ? (
        <ErrorState error={day.error} onRetry={() => void day.refetch()} />
      ) : !data ? (
        <Loader variant="loading2" size="md" block className="min-h-40" />
      ) : (
        <div className="flex flex-col gap-4 py-2">
          <dl className="grid grid-cols-3 gap-3">
            <Tile label="Transactions">{fmtNumber(data.ledgerCount)}</Tile>
            <Tile label="Actions">{fmtNumber(data.auditCount)}</Tile>
            <Tile label="Sealed at">{data.seal ? fmtDateTime(data.seal.sealedAt) : 'Not yet'}</Tile>
          </dl>

          {!sealed ? (
            <p className="rounded-box border border-base-300 bg-base-100 p-4 text-sm opacity-70">
              This day is being sealed. Checking and downloading open once it is done, usually
              within minutes.
            </p>
          ) : (
            <>
              <Section icon={ShieldCheck} title="Check it">
                <p className="text-sm opacity-70">
                  Your browser rebuilds the day from OctaP's records and compares it with the seal,
                  which it reads from Sui itself.
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <Button
                    className="btn-primary"
                    loading={check.isPending}
                    onClick={() => check.mutate(data.id)}
                  >
                    <ShieldCheck size={18} className="mr-1.5" aria-hidden /> Verify
                  </Button>
                  {ledgerLink && (
                    <a
                      href={ledgerLink}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="link link-primary inline-flex items-center gap-1 text-sm"
                    >
                      View on Sui explorer <ArrowSquareOut size={14} aria-hidden />
                    </a>
                  )}
                </div>
                {check.isPending ? null : result ? (
                  <CheckResult check={result} />
                ) : check.error && check.variables === periodId ? (
                  <p role="alert" className="text-sm text-error">
                    {refusal(check.error)}
                  </p>
                ) : null}
              </Section>

              <Section
                icon={Exam}
                title="For your auditor"
                action={
                  <button type="button" className="link link-primary text-sm" onClick={onHowTo}>
                    How to check it
                  </button>
                }
              >
                <p className="text-sm opacity-70">
                  They check it without an OctaP account using the standalone CLI:
                </p>
                <CommandBox command={`${VERIFY_COMMAND} <file>`} />
                <Button
                  className="btn-outline btn-block border-base-300"
                  loading={download.isPending}
                  onClick={() => download.mutate(data.id)}
                >
                  <DownloadSimple size={18} className="mr-1.5" aria-hidden /> Download for auditor
                </Button>
                {download.error && (
                  <p role="alert" className="text-sm text-error">
                    {refusal(download.error)}
                  </p>
                )}
              </Section>
            </>
          )}

          <details className="group rounded-box border border-base-300 bg-base-100 text-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4 font-medium [&::-webkit-details-marker]:hidden">
              Details
              <CaretDown
                size={16}
                className="opacity-60 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                aria-hidden
              />
            </summary>
            <dl className="px-4 pb-3">
              <Row label="Record hash">
                <code className="font-mono text-xs">{data.manifestHash}</code>
              </Row>
              <Row label="Previous day">
                <code className="font-mono text-xs">
                  {data.previousManifestHash ?? 'First day'}
                </code>
              </Row>
              {data.seal && (
                <>
                  <Row label="Network">{data.seal.network}</Row>
                  <Row label="Seal ID">
                    <code className="font-mono text-xs">{data.seal.sealObjectId}</code>
                  </Row>
                  <Row label="Transaction">
                    <code className="font-mono text-xs">{data.seal.transactionDigest}</code>
                  </Row>
                </>
              )}
            </dl>
          </details>
        </div>
      )}
    </SidePanel>
  );
}
