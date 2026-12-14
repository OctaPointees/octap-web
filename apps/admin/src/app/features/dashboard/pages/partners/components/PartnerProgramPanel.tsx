import { Scales, Warning } from 'phosphor-react';
import type { PlatformOrganizationsDetailResponse } from '@octap/internal-sdk';
import { useExitValue } from '@octap/shared/components';
import {
  EvidenceMarker,
  EvidencePanel,
  formatEvidenceRef,
  parseEvidenceRef,
  stateOfRecord,
  useEvidenceLink,
} from '@octap/shared/evidence';
import { cn } from '@octap/shared/utils';
import { usePartnerEvidence } from '../usePartnerEvidence';
import { percentFromBps } from '../../requests/program';
import { usePartnerBudget } from '../usePartnerBudget';
import { OverviewCard } from './OverviewCard';
import { dateFormat, numberFormat, t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

const fmt = () => numberFormat();
const pts = (value: number | null | undefined) =>
  t('common.pts', { n: typeof value === 'number' ? fmt().format(value) : '—' });
const when = (iso: string) =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
/** A long hex id with its middle left out: 0x7d3f9a…a9c1. */
const shortId = (id: string) => (id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id);

function Term({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-base-content/60">{label}</dt>
      <dd className="mt-1 font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="mt-0.5 text-xs text-base-content/55">{hint}</dd>}
    </div>
  );
}

/** A program status, worded as the partner list words it. */
const PROGRAM_STATUS_LABELS: Record<string, string> = {
  get ACTIVE() {
    return t('partners.partnerDataTable.programActive');
  },
  get PAUSED() {
    return t('partners.partnerDataTable.programPaused');
  },
  get PROVISIONING() {
    return t('partners.partnerDataTable.provisioning');
  },
};

/** Where the program's set-up stands, read after "Set-up". */
const SETUP_STATUS_LABELS: Record<string, string> = {
  get PENDING() {
    return t('partners.partnerProgramPanel.setupPending');
  },
  get PROCESSING() {
    return t('partners.partnerProgramPanel.setupProcessing');
  },
  get FAILED() {
    return t('partners.partnerProgramPanel.setupFailed');
  },
  get UNKNOWN() {
    return t('partners.partnerProgramPanel.setupUnknown');
  },
};

/** An enum value as words, for a status the maps above don't name. */
const words = (value: string) => value.toLowerCase().replaceAll('_', ' ');

/**
 * The organization's loyalty program and its budget: its terms, how much it can still
 * issue, room for top-ups and the latest ones. The Owner proposes every change; they are reviewed
 * in Change Requests.
 */
export function PartnerProgramPanel({ org }: { org: PlatformOrganizationsDetailResponse }) {
  const program = org.program;
  const setup = org.provisioning;
  const active = program?.status === 'ACTIVE';
  const budget = usePartnerBudget(org.id, active);
  const unknown = setup?.status === 'UNKNOWN';
  const data = budget.data;
  const left = data && data.capacity > 0 ? (data.remaining / data.capacity) * 100 : null;
  const evidence = useEvidenceLink();

  return (
    <OverviewCard
      title={t('partners.partnerProgramPanel.loyaltyProgramBudget')}
      aside={
        active && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => evidence.open({ kind: 'program' })}
          >
            <Scales size={16} aria-hidden />
            {t('partners.partnerProgramPanel.checkTheRules')}
          </button>
        )
      }
      badges={
        <>
          {program && (
            <span
              className={cn(
                'badge badge-soft badge-sm',
                active ? 'badge-success' : 'badge-warning',
              )}
            >
              {PROGRAM_STATUS_LABELS[program.status] ?? words(program.status)}
            </span>
          )}
          {data?.warningThreshold && (
            <span className="badge badge-warning badge-outline badge-sm">
              {t('partners.partnerProgramPanel.warningthresholdUsed', {
                warningThreshold: data.warningThreshold,
              })}
            </span>
          )}
        </>
      }
      subtitle={
        program ? (
          <>
            {org.programControlId && (
              <>
                {t('partners.partnerProgramPanel.controlId')}{' '}
                <span className="font-mono">{shortId(org.programControlId)}</span>·{' '}
              </>
            )}
            {t('partners.partnerProgramPanel.policyV')}
            {program.policyVersion}
          </>
        ) : (
          t('partners.partnerProgramPanel.noProgramYetTheOwnerProposes')
        )
      }
    >
      {unknown && (
        <div role="alert" className="alert alert-warning alert-soft text-sm">
          <Warning size={18} aria-hidden />
          <span>
            <strong>{t('partners.partnerProgramPanel.beingChecked')}</strong>{' '}
            {t('partners.partnerProgramPanel.settingUpTheProgramMayHave')}
          </span>
        </div>
      )}

      {program && (
        <dl className="grid grid-cols-3 gap-3">
          <Term
            label={t('partners.partnerProgramPanel.earnRate')}
            value={percentFromBps(program.earnBps)}
            hint={`${fmt().format(program.earnBps)} bps`}
          />
          <Term
            label={t('partners.partnerProgramPanel.pointsExpire')}
            // `null`: Core keeps the points with no expiry.
            value={
              program.expiryDays === null
                ? t('partners.partnerProgramPanel.never')
                : countOf(program.expiryDays, 'day')
            }
            hint={t('partners.partnerProgramPanel.fixedOnceSetUp')}
          />
          <Term
            label={t('partners.partnerProgramPanel.budgetCap')}
            value={pts(program.budgetCap ?? data?.budgetCap)}
          />
        </dl>
      )}

      {program && !active && (
        <p className="text-sm text-base-content/60">
          {t('partners.partnerProgramPanel.beingSetUpTheBudgetShows')}
        </p>
      )}

      {active && !data && (
        <p className="text-sm text-base-content/60">
          {budget.isPending
            ? t('partners.partnerProgramPanel.loadingTheBudget')
            : t('partners.partnerProgramPanel.theBudgetIsUnavailableRightNow')}
        </p>
      )}

      {data && (
        <div className="flex flex-col gap-2 border-t border-base-300 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm text-base-content/60">
              {t('partners.partnerProgramPanel.remainingToIssue')}
            </span>
            <span className="tabular-nums">
              <span className="text-base font-bold">{pts(data.remaining)}</span>
              <span className="text-sm text-base-content/60">
                {t('partners.partnerProgramPanel.ofCapacity', {
                  capacity: pts(data.capacity),
                })}
              </span>
            </span>
          </div>
          <progress
            className={cn('progress h-2.5 w-full', {
              'progress-primary': !data.warningThreshold,
              'progress-warning': data.warningThreshold === 80,
              'progress-error': data.warningThreshold === 95,
            })}
            value={left ?? 0}
            max={100}
            aria-label={t('partners.partnerProgramPanel.budgetLeftToIssue')}
          />
          <div className="flex flex-wrap justify-between gap-2 text-xs text-base-content/60">
            <span>
              {t('partners.partnerProgramPanel.startedWithInitialbudget', {
                initialBudget: pts(data.initialBudget),
              })}
            </span>
            <button
              type="button"
              className="link link-hover inline-flex items-center gap-1"
              onClick={() => evidence.open({ kind: 'budget' })}
            >
              <Scales size={14} aria-hidden />
              {t('partners.partnerProgramPanel.checkTheBudget')}
            </button>
            <span>
              {t('partners.partnerProgramPanel.topUpHeadroom')}{' '}
              <span className="font-semibold text-base-content">{pts(data.topUpHeadroom)}</span>
            </span>
          </div>
        </div>
      )}

      {data && (
        <div className="border-t border-base-300 pt-4">
          <h3 className="mb-2 text-sm font-semibold">
            {t('partners.partnerProgramPanel.recentTopUps')}
          </h3>
          {data.recentTopUps.length ? (
            <ul className="flex flex-col gap-1.5 text-sm">
              {data.recentTopUps.map((topUp) => (
                <li key={topUp.operationId} className="flex flex-wrap items-center gap-x-3">
                  <span className="font-semibold tabular-nums">+{pts(topUp.amount)}</span>
                  <span className="flex-1 text-base-content/60">{when(topUp.createdAt)}</span>
                  <EvidenceMarker
                    state={stateOfRecord(topUp.ledger)}
                    onOpen={() => evidence.open({ kind: 'topUp', topUpId: topUp.operationId })}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-base-content/60">
              {t('partners.partnerProgramPanel.noTopUpsYet')}
            </p>
          )}
        </div>
      )}

      {setup && setup.status !== 'SUBMITTED' && (
        <p className="border-t border-base-300 pt-3 text-xs text-base-content/60">
          {t('partners.partnerProgramPanel.setUpValueUpdatedat', {
            value: SETUP_STATUS_LABELS[setup.status] ?? words(setup.status),
            updatedAt: when(setup.updatedAt),
          })}
          <span className="font-mono">{setup.operationId}</span>
          {setup.errorMessage && <span className="block text-error">{setup.errorMessage}</span>}
        </p>
      )}
      <PartnerEvidence organizationId={org.id} storeName={org.name} />
    </OverviewCard>
  );
}

/** The ledger evidence `?evidence=` opens over the partner's page. */
function PartnerEvidence({
  organizationId,
  storeName,
}: {
  organizationId: string;
  storeName: string;
}) {
  const { ref, close } = useEvidenceLink();
  // Kept as text, which compares by value: the ref is a new object on every render.
  const shown = parseEvidenceRef(useExitValue(ref && formatEvidenceRef(ref)));
  const query = usePartnerEvidence(organizationId, shown, storeName);
  return (
    <EvidencePanel
      open={!!ref}
      onOpenChange={(open) => !open && close()}
      evidence={query.data}
      loading={query.isPending && !!shown}
      error={query.error}
      onRetry={() => void query.refetch()}
    />
  );
}
