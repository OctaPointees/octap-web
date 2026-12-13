import { useState, type ReactNode } from 'react';
import {
  ArrowSquareOut,
  CaretDown,
  CheckCircle,
  DownloadSimple,
  Exam,
  ShieldCheck,
  WarningCircle,
  WarningOctagon,
  type Icon,
} from 'phosphor-react';
import { Link } from 'react-router';
import { OctapError } from '@octap/internal-sdk';
import { Button, SidePanel } from '@octap/shared/components';
import { explorerUrl, ledgerNetworkOf } from '@octap/shared/evidence';
import { DOCS } from '@/components/layout/docs';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import {
  backupCopyLabel,
  dayHistoryFilters,
  periodLabel,
  SEALED_FACTS_SHOWN,
  type DayCheck,
  type SealedFact,
} from '../domain/audit';
import { useCheckDay, useDownloadDay, useSealedDay, useSealedFacts } from '../hooks/useAudit';
import { TraceButton } from '@/app/trace/components/TraceButton';
import { TX_LABEL } from '@/app/transactions/domain/transactions';
import { DayStatus } from './DayStatus';
import { cn } from '@/utils/cn';
import { t } from '@octap/shared/i18n';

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
  const { slug } = useOrganization();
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
      title={
        data ? (
          <span className="flex flex-wrap items-center gap-3">
            <span className="text-2xl font-bold tracking-tight">{periodLabel(data)}</span>
            <DayStatus day={data} />
          </span>
        ) : (
          t('audit.dayPanel.sealedDay')
        )
      }
      description={t('audit.dayPanel.theDaysPointsTransactionsAndActions')}
    >
      {day.error ? (
        <ErrorState error={day.error} onRetry={() => void day.refetch()} />
      ) : !data ? (
        <Loader variant="loading2" size="md" block className="min-h-40" />
      ) : (
        <div className="flex flex-col gap-4 py-2">
          <dl
            className={cn(
              'grid gap-3',
              data.voucherCount === null ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4',
            )}
          >
            <Tile label={t('audit.dayPanel.transactions')}>{fmtNumber(data.ledgerCount)}</Tile>
            {/* Counted only on days sealed in the second format. */}
            {data.voucherCount !== null && (
              <Tile label={t('audit.dayPanel.vouchers')}>{fmtNumber(data.voucherCount)}</Tile>
            )}
            <Tile label={t('audit.dayPanel.actions')}>{fmtNumber(data.auditCount)}</Tile>
            <Tile label={t('audit.dayPanel.sealedAt')}>
              {data.seal ? fmtDateTime(data.seal.sealedAt) : t('audit.dayPanel.notYet')}
            </Tile>
          </dl>
          {data.auditCount > 0 && (
            <Link
              to={`${organizationPath(slug, 'audit')}?${new URLSearchParams({
                tab: 'history',
                from: dayHistoryFilters(data).from,
                to: dayHistoryFilters(data).to,
              })}`}
              className="link link-primary w-fit text-sm"
            >
              {t('audit.dayPanel.seeThisDaysActions')}
            </Link>
          )}

          {data.checkResult === 'MISMATCH' && data.checkedAt && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-box border border-error/40 bg-error/5 p-4 text-sm"
            >
              <WarningOctagon size={18} className="mt-0.5 shrink-0 text-error" aria-hidden />
              {t('audit.dayPanel.dailyCheckChanged', { at: fmtDateTime(data.checkedAt) })}
            </p>
          )}

          {data.archive.status === 'MISMATCH' && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-box border border-error/40 bg-error/5 p-4 text-sm"
            >
              <WarningOctagon size={18} className="mt-0.5 shrink-0 text-error" aria-hidden />
              {t('audit.dayPanel.recordsChangedNoBackup')}
            </p>
          )}

          {!sealed ? (
            <p className="rounded-box border border-base-300 bg-base-100 p-4 text-sm opacity-70">
              {t('audit.dayPanel.thisDayIsBeingSealedChecking')}
            </p>
          ) : (
            <>
              <Section icon={ShieldCheck} title={t('audit.dayPanel.octapsCheck')}>
                <p className="text-sm opacity-70">{t('audit.dayPanel.octapsCheckText')}</p>
                <div className="flex flex-wrap items-center gap-4">
                  <Button
                    className="btn-primary"
                    loading={check.isPending}
                    onClick={() => check.mutate(data.id)}
                  >
                    <ShieldCheck size={18} className="mr-1.5" aria-hidden />{' '}
                    {t('audit.dayPanel.runOctapsCheck')}
                  </Button>
                  <a
                    href={DOCS.verifyWithoutOctap}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="link link-primary inline-flex items-center gap-1 text-sm"
                  >
                    {t('audit.dayPanel.checkWithoutOctap')}
                  </a>
                </div>
                {data.checkedAt && data.checkResult === 'MATCH' && !result && (
                  <p className="text-xs opacity-60">
                    {t('audit.dayPanel.dailyCheckMatched', { at: fmtDateTime(data.checkedAt) })}
                  </p>
                )}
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
                title={t('audit.dayPanel.forYourAuditor')}
                action={
                  <button type="button" className="link link-primary text-sm" onClick={onHowTo}>
                    {t('audit.dayPanel.howToCheckIt')}
                  </button>
                }
              >
                <p className="text-sm opacity-70">
                  {t('audit.dayPanel.theyCheckItWithoutAnOctap')}
                </p>
                <Button
                  className="btn-outline btn-block border-base-300"
                  loading={download.isPending}
                  onClick={() => download.mutate(data.id)}
                >
                  <DownloadSimple size={18} className="mr-1.5" aria-hidden />{' '}
                  {t('audit.dayPanel.downloadForAuditor')}
                </Button>
                {download.error && (
                  <p role="alert" className="text-sm text-error">
                    {refusal(download.error)}
                  </p>
                )}
              </Section>
            </>
          )}

          {sealed && <SealedFacts periodId={data.id} />}

          <details className="group rounded-box border border-base-300 bg-base-100 text-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4 font-medium [&::-webkit-details-marker]:hidden">
              {t('audit.dayPanel.details')}
              <CaretDown
                size={16}
                className="opacity-60 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                aria-hidden
              />
            </summary>
            <dl className="px-4 pb-3">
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
                    {ledgerLink && (
                      <a
                        href={ledgerLink}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="link link-primary ml-2 inline-flex items-center gap-1"
                      >
                        {t('audit.dayPanel.viewOnSuiExplorer')}{' '}
                        <ArrowSquareOut size={14} aria-hidden />
                      </a>
                    )}
                  </Row>
                </>
              )}
              <Row label={t('audit.dayPanel.backupCopy')}>
                {backupCopyLabel(
                  data.archive,
                  data.archive.anchoredIn
                    ? periodLabel({
                        periodStart: data.archive.anchoredIn.periodStart,
                        // A later period is as long as this one.
                        periodEnd: new Date(
                          Date.parse(data.archive.anchoredIn.periodStart) +
                            (Date.parse(data.periodEnd) - Date.parse(data.periodStart)),
                        ).toISOString(),
                      })
                    : null,
                )}
              </Row>
              {data.archive.walrusBlobId && (
                <Row label={t('audit.dayPanel.walrusCopyId')}>
                  <code className="font-mono text-xs break-all">{data.archive.walrusBlobId}</code>
                </Row>
              )}
            </dl>
          </details>
        </div>
      )}
    </SidePanel>
  );
}

const VOUCHER_WRITE_LABEL: Record<string, () => string> = {
  CLAIM: () => t('audit.dayPanel.voucherClaimed'),
  GRANT: () => t('audit.dayPanel.voucherGiven'),
  USE: () => t('audit.dayPanel.voucherUsed'),
  REFUND: () => t('audit.dayPanel.voucherReturned'),
};

const factLabel = (fact: SealedFact) =>
  fact.kind === 'voucher'
    ? (VOUCHER_WRITE_LABEL[fact.type]?.() ?? fact.type)
    : (TX_LABEL[fact.type as keyof typeof TX_LABEL] ?? fact.type);

/**
 * What the day holds, each with its trace: read from the day's file only once it is opened, since
 * a busy day holds many.
 */
function SealedFacts({ periodId }: { periodId: string }) {
  const [open, setOpen] = useState(false);
  const facts = useSealedFacts(periodId, open);
  const shown = facts.data?.slice(0, SEALED_FACTS_SHOWN);
  return (
    <details
      className="group rounded-box border border-base-300 bg-base-100 text-sm"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4 font-medium [&::-webkit-details-marker]:hidden">
        {t('audit.dayPanel.whatWasSealed')}
        <CaretDown
          size={16}
          className="opacity-60 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </summary>
      <div className="px-4 pb-3">
        {facts.error ? (
          <ErrorState error={facts.error} onRetry={() => void facts.refetch()} />
        ) : !shown ? (
          <Loader variant="loading2" size="sm" block className="min-h-16" />
        ) : !shown.length ? (
          <p className="opacity-70">{t('audit.dayPanel.nothingWasSealedThisDay')}</p>
        ) : (
          <>
            <ul className="divide-y divide-base-300">
              {shown.map((fact) => (
                <li
                  key={`${fact.kind}:${fact.traceKey}`}
                  className="flex items-center gap-3 py-1.5"
                >
                  <span className="min-w-0 flex-1 truncate">
                    {factLabel(fact)}
                    {fact.points !== null && (
                      <span className="opacity-70"> · {fmtNumber(fact.points)}</span>
                    )}
                  </span>
                  <time
                    dateTime={fact.confirmedAt}
                    className="font-mono text-xs whitespace-nowrap opacity-60"
                  >
                    {fmtDateTime(fact.confirmedAt)}
                  </time>
                  <TraceButton traceKey={fact.traceKey} />
                </li>
              ))}
            </ul>
            {facts.data!.length > shown.length && (
              <p className="mt-2 text-xs opacity-70">
                {t('audit.dayPanel.andMoreInTheFile', {
                  count: facts.data!.length - shown.length,
                })}
              </p>
            )}
          </>
        )}
      </div>
    </details>
  );
}
