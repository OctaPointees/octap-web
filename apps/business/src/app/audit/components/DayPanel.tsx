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
import { t } from '@octap/shared/i18n';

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
          <p className="font-semibold">{t('audit.dayPanel.recordsMatchTheSeal')}</p>
          <p className="opacity-80">
            {t('audit.dayPanel.checkedInYourBrowserAtCheckedat', {
              checkedAt: fmtDateTime(check.checkedAt),
            })}
          </p>
        </div>
      </div>
    );
  if (check.verdict === 'changed')
    return (
      <div role="alert" className="alert alert-error alert-soft text-sm">
        <WarningOctagon size={20} weight="duotone" aria-hidden />
        <div>
          <p className="font-semibold">{t('audit.dayPanel.recordsChangedAfterSealing')}</p>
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
        <p className="font-semibold">{t('audit.dayPanel.couldntCheckJustNow')}</p>
        <p className="opacity-80">{t('audit.dayPanel.nothingWasCheckedSoThisSays')}</p>
      </div>
    </div>
  );
}

const refusal = (error: unknown) =>
  error instanceof OctapError || error instanceof Error
    ? error.message
    : t('audit.dayPanel.somethingWentWrong');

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
      label: t('audit.dayPanel.sealTransaction'),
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
      title={data ? periodLabel(data) : t('audit.dayPanel.sealedDay')}
      description={t('audit.dayPanel.theDaysPointsTransactionsAndActions')}
    >
      {day.error ? (
        <ErrorState error={day.error} onRetry={() => void day.refetch()} />
      ) : !data ? (
        <Loader variant="loading2" size="md" block className="min-h-40" />
      ) : (
        <div className="flex flex-col gap-5">
          <dl>
            <Row label={t('audit.dayPanel.status')}>
              <DayStatus day={data} />
            </Row>
            <Row label={t('audit.dayPanel.transactions')}>{fmtNumber(data.ledgerCount)}</Row>
            <Row label={t('audit.dayPanel.actions')}>{fmtNumber(data.auditCount)}</Row>
            <Row label={t('audit.dayPanel.sealed')}>
              {data.seal ? fmtDateTime(data.seal.sealedAt) : t('audit.dayPanel.notYet')}
            </Row>
          </dl>

          {!sealed ? (
            <p className="text-sm opacity-70">{t('audit.dayPanel.thisDayIsBeingSealedChecking')}</p>
          ) : (
            <>
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">{t('audit.dayPanel.checkIt')}</h3>
                <p className="text-sm opacity-70">
                  {t('audit.dayPanel.yourBrowserRebuildsTheDayFrom')}
                </p>
                <Button
                  className="btn-primary btn-sm self-start"
                  loading={check.isPending}
                  onClick={() => check.mutate(data.id)}
                >
                  <ShieldCheck size={16} className="mr-1.5" aria-hidden />{' '}
                  {t('audit.dayPanel.verify')}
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
                <h3 className="text-sm font-semibold">{t('audit.dayPanel.forYourAuditor')}</h3>
                <Button
                  className="btn-sm self-start"
                  loading={download.isPending}
                  onClick={() => download.mutate(data.id)}
                >
                  <DownloadSimple size={16} className="mr-1.5" aria-hidden />{' '}
                  {t('audit.dayPanel.downloadForAuditor')}
                </Button>
                {download.error && (
                  <p role="alert" className="text-sm text-error">
                    {refusal(download.error)}
                  </p>
                )}
                <p className="text-sm opacity-70">
                  {t('audit.dayPanel.theyCheckItWith')}{' '}
                  <code className="font-mono text-xs">
                    {t('audit.dayPanel.verifyCommandFile', {
                      VERIFY_COMMAND: VERIFY_COMMAND,
                    })}
                  </code>
                  {t('audit.dayPanel.withoutAnOctapAccount')}{' '}
                  <button type="button" className="link link-primary" onClick={onHowTo}>
                    {t('audit.dayPanel.howToCheckIt')}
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
                  {t('audit.dayPanel.viewOnSuiExplorer')} <ArrowSquareOut size={14} aria-hidden />
                </a>
              )}
            </>
          )}

          <details className="text-sm">
            <summary className="cursor-pointer opacity-70">{t('audit.dayPanel.details')}</summary>
            <dl className="mt-2">
              <Row label={t('audit.dayPanel.recordHash')}>
                <code className="font-mono text-xs">{data.manifestHash}</code>
              </Row>
              <Row label={t('audit.dayPanel.previousDay')}>
                <code className="font-mono text-xs">
                  {data.previousManifestHash ?? t('audit.dayPanel.firstDay')}
                </code>
              </Row>
              {data.seal && (
                <>
                  <Row label={t('audit.dayPanel.network')}>{data.seal.network}</Row>
                  <Row label={t('audit.dayPanel.sealId')}>
                    <code className="font-mono text-xs">{data.seal.sealObjectId}</code>
                  </Row>
                  <Row label={t('audit.dayPanel.transaction')}>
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
