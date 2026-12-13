import type { ReactNode } from 'react';
import { ArrowLeft, Prohibit, Ticket } from 'phosphor-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { EvidenceMarker, useEvidenceLink, voucherTermsState } from '@octap/shared/evidence';
import { notify, useRowFlash } from '@octap/shared/components';
import { useTellAssistant } from '@/app/assistant/hooks/usePageShowing';
import { HistoryLink } from '@/app/audit/components/HistoryLink';
import { useCampaigns } from '@/app/campaigns/hooks/useCampaigns';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { cn } from '@/utils/cn';
import { fmtDate, fmtDateTime, fmtNumber } from '@/utils/format';
import { RewardActions, RewardPrimaryAction } from '../components/RewardActions';
import { totalCopies, voucherTabOf, VOUCHER_TABS, type VoucherTab } from '../domain/copies';
import { STAGES, stageOf } from '../domain/stage';
import { USE_CASES, voucherUseCase } from '../domain/useCase';
import type { Reward } from '../domain/draft';
import { usePeople } from '../hooks/usePeople';
import { useRewardIntents } from '../hooks/useRewardIntents';
import {
  useRevokedRewards,
  useRewardPermissions,
  useRewards,
  type RewardReport,
} from '../hooks/useRewards';
import { VoucherCopies } from './VoucherCopies';
import { VoucherOverview } from './VoucherOverview';
import { VoucherPerformance } from './VoucherPerformance';
import { t } from '@octap/shared/i18n';

const TAB_LABELS: Record<VoucherTab, string> = {
  get overview() {
    return t('rewards.voucherDetailPage.overview');
  },
  get copies() {
    return t('rewards.voucherDetailPage.copies');
  },
  get performance() {
    return t('rewards.voucherDetailPage.performance');
  },
  get history() {
    return t('rewards.voucherDetailPage.history');
  },
};

/**
 * One voucher (the kind) and every copy members hold of it: its locked terms and how to use it from
 * an app, the copies, its figures, and what happened to it. Drafts are still edited in the side
 * panel, from here or from the list.
 */
export default function VoucherDetailPage() {
  const { voucherId = '' } = useParams();
  const { slug } = useOrganization();
  const [params, setParams] = useSearchParams();
  const tab = voucherTabOf(params.get('tab'));
  const list = useRewards();
  const permissionsOf = useRewardPermissions();
  const people = usePeople();
  const campaigns = useCampaigns(true);
  const evidence = useEvidenceLink();
  const { flashRow, isFlashing } = useRowFlash();
  const listed = list.data?.find((item) => item.id === voucherId);
  // The catalog leaves revoked vouchers out: look there only when this one isn't in it.
  const revoked = useRevokedRewards(!!list.data && !listed);
  const reward = listed ?? revoked.data?.find((item) => item.id === voucherId);
  // The id only: a title is text someone wrote, and this goes in as the user's own words.
  useTellAssistant(
    reward
      ? t('rewards.voucherDetailPage.voucherWithIdId', {
          id: reward.id,
        })
      : null,
    reward?.title,
  );

  const report: RewardReport = (saved, message) => {
    flashRow(saved.id);
    notify.success(message, saved.title);
  };
  const setTab = (next: VoucherTab) =>
    setParams(
      (current) => {
        if (next === 'overview') current.delete('tab');
        else current.set('tab', next);
        return current;
      },
      { replace: true },
    );
  const { onIntent, busyWith, dialogs } = useRewardIntents({
    report,
    // Already on its page: "View details" shows the overview.
    onView: () => setTab('overview'),
  });

  const back = (
    <Link to=".." relative="path" className="link mt-6 inline-flex items-center gap-1 text-sm">
      <ArrowLeft /> {t('rewards.voucherDetailPage.vouchers')}
    </Link>
  );
  if (list.error)
    return (
      <>
        {back}
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      </>
    );
  if (!list.data || (!reward && revoked.isLoading))
    return (
      <>
        {back}
        <Loader
          variant="loading2"
          size="lg"
          label={t('rewards.voucherDetailPage.loadingTheVoucher')}
          block
          className="min-h-64"
        />
      </>
    );
  if (!reward)
    return (
      <>
        {back}
        <EmptyState
          icon={Ticket}
          title={t('rewards.voucherDetailPage.voucherNotFound')}
          description={t('rewards.voucherDetailPage.itMayHaveBeenRemovedOr')}
        />
      </>
    );

  const permissions = permissionsOf(reward);
  const stage = stageOf(reward);
  const terms = voucherTermsState(reward.publishStatus);
  const useCase = USE_CASES[voucherUseCase(reward)];
  const campaign = reward.campaignId
    ? campaigns.data?.find((item) => item.id === reward.campaignId)
    : undefined;
  const creator = people.actor(reward.createdBy);
  const copies = reward.copyCounts ? totalCopies(reward.copyCounts) : undefined;

  return (
    <>
      {back}
      <PageHeader
        // The merchant's own words, as typed: not the header's title case.
        title={<span className="normal-case">{reward.title}</span>}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono">{reward.code}</span>
            <span aria-hidden>·</span>
            <span>{useCase.label}</span>
            <span aria-hidden>·</span>
            {reward.campaignId ? (
              <Link
                to={`${organizationPath(slug, 'campaigns')}/${reward.campaignId}`}
                className="link"
              >
                {campaign?.name ?? t('rewards.voucherDetailPage.itsCampaign')}
              </Link>
            ) : reward.batchId ? (
              <Link to={`../imports/${reward.batchId}`} relative="path" className="link">
                {t('rewards.voucherDetailPage.importedTogether')}
              </Link>
            ) : (
              <span>{t('rewards.voucherDetailPage.standalone')}</span>
            )}
            {creator && (
              <>
                <span aria-hidden>·</span>
                <span>
                  {t('rewards.voucherDetailPage.byNameCreatedat', {
                    name: creator.name,
                    createdAt: fmtDate(reward.createdAt),
                  })}
                </span>
              </>
            )}
          </span>
        }
        actions={
          <>
            <span className={cn('badge badge-soft badge-sm', STAGES[stage].tone)}>
              {stage === 'publishing' && <span className="loading loading-spinner loading-xs" />}
              {STAGES[stage].label}
            </span>
            {terms && (
              <EvidenceMarker
                state={terms}
                onOpen={() => evidence.open({ kind: 'voucher', voucherId: reward.id })}
              />
            )}
            <RewardPrimaryAction
              reward={reward}
              permissions={permissions}
              busy={busyWith === reward.id}
              onIntent={onIntent}
            />
            <RewardActions reward={reward} permissions={permissions} onIntent={onIntent} />
          </>
        }
      />

      {reward.revocation && (
        <div role="status" className="alert alert-error alert-soft mb-4 text-sm">
          <Prohibit size={18} aria-hidden />
          <span>
            {t('rewards.voucherDetailPage.revokedOnByName', {
              date: fmtDateTime(reward.revocation.revokedAt),
              name:
                people.actor(reward.revocation.revokedBy)?.name ??
                t('rewards.voucherDetailPage.someone'),
            })}{' '}
            <span className="font-medium">{reward.revocation.reason}</span>
          </span>
        </div>
      )}

      <div
        role="tablist"
        aria-label={t('rewards.voucherDetailPage.voucher')}
        className="tabs tabs-border mb-4"
      >
        {VOUCHER_TABS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`voucher-tab-${name}`}
            aria-selected={tab === name}
            aria-controls={`voucher-panel-${name}`}
            className={cn('tab gap-1.5', tab === name && 'tab-active')}
            onClick={() => setTab(name)}
          >
            {TAB_LABELS[name]}
            {name === 'copies' && copies !== undefined && (
              <span className="badge badge-ghost badge-sm tabular-nums">{fmtNumber(copies)}</span>
            )}
          </button>
        ))}
      </div>

      <section
        role="tabpanel"
        id={`voucher-panel-${tab}`}
        aria-labelledby={`voucher-tab-${tab}`}
        className={cn('animate-reveal', isFlashing(reward.id) && 'animate-flash-row rounded-box')}
      >
        {tab === 'overview' && (
          <VoucherOverview reward={reward} permissions={permissions} onIntent={onIntent} />
        )}
        {tab === 'copies' && <VoucherCopies reward={reward} />}
        {tab === 'performance' && <VoucherPerformance reward={reward} />}
        {tab === 'history' && <VoucherHistory reward={reward} />}
      </section>

      {dialogs}
    </>
  );
}

/** What happened to the voucher, from its own record; the Owner also gets the full audit trail. */
function VoucherHistory({ reward }: { reward: Reward }) {
  const { owner } = useOrganization();
  const people = usePeople();
  const evidence = useEvidenceLink();
  const terms = voucherTermsState(reward.publishStatus);
  const approval = reward.approval;
  const steps: { when: string; what: string; who?: string | null; extra?: ReactNode }[] = [
    {
      when: reward.createdAt,
      what: t('rewards.voucherDetailPage.created'),
      who: people.actor(reward.createdBy)?.name,
    },
  ];
  if (approval) {
    steps.push({
      when: approval.submittedAt,
      what: t('rewards.voucherDetailPage.sentForApproval'),
      who: people.actor(approval.submittedBy)?.name,
    });
    if (approval.reviewedAt && approval.status !== 'PENDING')
      steps.push({
        when: approval.reviewedAt,
        what:
          approval.status === 'APPROVED'
            ? t('rewards.voucherDetailPage.approved')
            : t('rewards.voucherDetailPage.sentBackToDraft'),
        who: approval.reviewedById
          ? people.actor({ type: 'USER', id: approval.reviewedById })?.name
          : null,
        extra: approval.reason ? <span className="opacity-70">“{approval.reason}”</span> : null,
      });
  }
  if (reward.activatedAt)
    steps.push({
      when: reward.activatedAt,
      what: t('rewards.voucherDetailPage.activatedTermsLocked'),
      who: people.actor(reward.activatedBy)?.name,
      extra: terms && (
        <EvidenceMarker
          state={terms}
          onOpen={() => evidence.open({ kind: 'voucher', voucherId: reward.id })}
        />
      ),
    });
  steps.sort((a, b) => b.when.localeCompare(a.when));

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col divide-y divide-base-300 rounded-box border border-base-300 bg-base-100">
        {steps.map((step) => (
          <li
            key={`${step.what}-${step.when}`}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm"
          >
            <span className="w-44 shrink-0 tabular-nums opacity-60">{fmtDateTime(step.when)}</span>
            <span className="font-medium">{step.what}</span>
            {step.who && (
              <span className="opacity-70">
                {t('rewards.voucherDetailPage.byWho', {
                  who: step.who,
                })}
              </span>
            )}
            {step.extra}
          </li>
        ))}
      </ol>
      {owner && (
        <p className="flex flex-wrap items-center gap-2 text-sm opacity-80">
          {t('rewards.voucherDetailPage.everyChangePauseAndStockEdit')}
          <HistoryLink targetType="voucher" targetId={reward.id} />
        </p>
      )}
    </div>
  );
}
