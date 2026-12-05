import type { ReactNode } from 'react';
import {
  ArrowSquareOut,
  CheckCircle,
  DownloadSimple,
  ShieldCheck,
  WarningCircle,
  WarningOctagon,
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
          <p className="opacity-80">
            Checked in your browser against the public ledger at {fmtDateTime(check.checkedAt)}.
          </p>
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
        <p className="font-semibold">Couldn't read the public ledger</p>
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
      title={data ? periodLabel(data) : 'Sealed day'}
      description="The day's points transactions and actions, sealed on a public ledger."
    >
      {day.error ? (
        <ErrorState error={day.error} onRetry={() => void day.refetch()} />
      ) : !data ? (
        <Loader variant="loading2" size="md" block className="min-h-40" />
      ) : (
        <div className="flex flex-col gap-5">
          <dl>
            <Row label="Status">
              <DayStatus day={data} />
            </Row>
            <Row label="Transactions">{fmtNumber(data.ledgerCount)}</Row>
            <Row label="Actions">{fmtNumber(data.auditCount)}</Row>
            <Row label="Sealed">{data.seal ? fmtDateTime(data.seal.sealedAt) : 'Not yet'}</Row>
          </dl>

          {!sealed ? (
            <p className="text-sm opacity-70">
              This day is being sealed. Checking and downloading open once it is done, usually
              within minutes.
            </p>
          ) : (
            <>
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">Check it</h3>
                <p className="text-sm opacity-70">
                  Your browser rebuilds the day from OctaP's records and compares it with the seal
                  it reads from the public ledger itself.
                </p>
                <Button
                  className="btn-primary btn-sm self-start"
                  loading={check.isPending}
                  onClick={() => check.mutate(data.id)}
                >
                  <ShieldCheck size={16} className="mr-1.5" aria-hidden /> Verify
                </Button>
                {check.isPending ? null : result ? (
                  <CheckResult check={result} />
                ) : check.error && check.variables === periodId ? (
                  <p role="alert" className="text-sm text-error">
                    {refusal(check.error)}
                  </p>
                ) : null}
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">For your auditor</h3>
                <Button
                  className="btn-sm self-start"
                  loading={download.isPending}
                  onClick={() => download.mutate(data.id)}
                >
                  <DownloadSimple size={16} className="mr-1.5" aria-hidden /> Download for auditor
                </Button>
                {download.error && (
                  <p role="alert" className="text-sm text-error">
                    {refusal(download.error)}
                  </p>
                )}
                <p className="text-sm opacity-70">
                  They check it with{' '}
                  <code className="font-mono text-xs">{VERIFY_COMMAND} &lt;file&gt;</code>, without
                  an OctaP account.{' '}
                  <button type="button" className="link link-primary" onClick={onHowTo}>
                    How to check it
                  </button>
                </p>
              </section>

              {ledgerLink && (
                <a
                  href={ledgerLink}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="link link-primary inline-flex items-center gap-1 text-sm"
                >
                  View on Suiscan, opens a public site <ArrowSquareOut size={14} aria-hidden />
                </a>
              )}
            </>
          )}

          <details className="text-sm">
            <summary className="cursor-pointer opacity-70">Details</summary>
            <dl className="mt-2">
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
