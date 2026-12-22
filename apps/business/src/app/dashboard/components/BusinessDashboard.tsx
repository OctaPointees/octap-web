import { useState, type ReactNode } from 'react';
import { Coins, Flag, Lightning, NotePencil, Ticket } from 'phosphor-react';
import { Link } from 'react-router';
import { Button } from '@octap/shared/components';
import { EvidenceMarker, useEvidenceLink } from '@octap/shared/evidence';
import {
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  StatCard,
  UsageBar,
} from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import {
  campaignPath,
  organizationPath,
  programSettingsPath,
  voucherPath,
  vouchersPath,
} from '@/app/organization/utils';
import { campaignView, describeBoost } from '@/app/campaigns/domain/campaigns';
import { useCampaigns } from '@/app/campaigns/hooks/useCampaigns';
import { fromReward, type Reward } from '@/app/rewards/domain/draft';
import { KINDS } from '@/app/rewards/domain/kinds';
import { rejectedFor } from '@/app/rewards/domain/stage';
import { useRewards } from '@/app/rewards/hooks/useRewards';
import { useAuth } from '@octap/shared/authentication';
import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import { AnimatedNumber } from '@/components/shared/AnimatedNumber';
import {
  budgetAttention,
  collectAttention,
  rewardAttention,
  summarizeRewards,
} from '../domain/insights';
import { budgetAction } from '../domain/signals';
import { isNoProgram, useIssuanceBudget } from '../hooks/useDashboardData';
import { useDashboardLayout } from '../hooks/useDashboardLayout';
import { BUSINESS_PARTS, sizing } from '../grid';
import { ArrangeableParts, ArrangeControls, type DashboardPart } from './ArrangeableParts';
import { AssistantUsagePart } from './AssistantUsagePart';
import { ExportMenu } from '@/app/exports/ExportControls';
import { AttentionCard } from './AttentionCard';
import { SetupChecklist } from './SetupChecklist';
import { GetStarted } from './GetStarted';
import { useGetStartedHidden } from '../hooks/useGetStartedHidden';
import { MemberInsights } from './MemberInsights';
import { ActivityPart, FlowPart } from './PointsActivity';
import { Loader } from '@/components/shared/Loader';
import { t } from '@octap/shared/i18n';
import { fmtRelative } from '@octap/shared/i18n';

/** The points left to issue, with how much of the budget is used. */
function BudgetCard() {
  const { owner, slug } = useOrganization();
  const budget = useIssuanceBudget();
  const data = budget.data;
  const { open: openEvidence } = useEvidenceLink();

  return (
    <div className="flex h-full flex-col gap-1.5 rounded-box border border-base-300 bg-base-100 part-wash px-4 py-3">
      <div className="flex items-center justify-between text-sm opacity-70">
        <span>{t('dashboard.businessDashboard.pointsBudget')}</span>
        <span className="flex items-center gap-2">
          {/* Read from the ledger, where the budget lives. */}
          {data && (
            <EvidenceMarker
              state="confirmed"
              compact
              onOpen={() => openEvidence({ kind: 'budget' })}
            />
          )}
          {data && owner ? (
            <Link className="link text-xs" to={programSettingsPath(slug)}>
              {budgetAction(data.topUpHeadroom).label}
            </Link>
          ) : (
            <Coins size={18} />
          )}
        </span>
      </div>
      {budget.isPending ? (
        <Loader size="md" label={t('dashboard.businessDashboard.loadingBudget')} />
      ) : data ? (
        <>
          {/* The number with what it is left of beside it, then the bar: two rows, like the other cards. */}
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="text-2xl font-bold tracking-tight tabular-nums">
              <AnimatedNumber value={data.remaining} />
            </span>
            <span className="text-xs opacity-60">
              {t('dashboard.businessDashboard.leftOfCapacity', {
                capacity: fmtNumber(data.capacity),
              })}
            </span>
          </div>
          <UsageBar value={data.capacity - data.remaining} max={data.capacity} className="w-full" />
        </>
      ) : isNoProgram(budget.error) ? (
        <>
          <div className="text-2xl font-bold tracking-tight">
            {t('dashboard.businessDashboard.notSetUp')}
          </div>
          <div className="text-xs opacity-60">
            {t('dashboard.businessDashboard.itComesWithYourPointsRules')}
          </div>
        </>
      ) : (
        <>
          <div className="text-2xl font-bold tracking-tight">
            {t('dashboard.businessDashboard.unavailable')}
          </div>
          <Button
            className="btn-ghost btn-xs w-fit min-w-0"
            loading={budget.isFetching}
            onClick={() => void budget.refetch()}
          >
            {t('dashboard.businessDashboard.tryAgain')}
          </Button>
        </>
      )}
    </div>
  );
}

/** A reward's type icon, its title linking to the voucher, and a line under it. */
function RewardLine({
  reward,
  detail,
  trailing,
  below,
}: {
  reward: Reward;
  detail: string;
  /** At the end of the line. */
  trailing?: ReactNode;
  /** Under the detail, such as a progress bar. */
  below?: ReactNode;
}) {
  const { slug } = useOrganization();
  const { icon: KindIcon } = KINDS[fromReward(reward).kind];
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary">
        <KindIcon size={16} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <Link
          className="link link-hover block truncate text-sm font-medium"
          title={reward.title}
          to={voucherPath(slug, reward.id)}
        >
          {reward.title}
        </Link>
        <p className="truncate text-xs opacity-60">{detail}</p>
        {below}
      </div>
      {trailing}
    </div>
  );
}

/** A reward's claimed share of its supply, from 0 to 1. */
const claimedShare = (claimed: number, total: number) =>
  total > 0 ? Math.min(1, claimed / total) : 0;

/**
 * How much of a reward's supply has been claimed, as a thin bar under its line. A sliver still
 * shows for a few claims. {@link ClaimPercent} gives the number.
 */
function ClaimBar({ claimed, total }: { claimed: number; total: number }) {
  // At least a visible sliver once anything is claimed.
  const drawn = claimed > 0 ? Math.max(claimedShare(claimed, total), 0.02) : 0;
  return (
    <span
      role="progressbar"
      aria-label={t('dashboard.businessDashboard.claimedOfTotalClaimed', {
        claimed: fmtNumber(claimed),
        total: fmtNumber(total),
      })}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={claimed}
      className="mt-1 block h-1 overflow-hidden rounded-full bg-primary/15"
    >
      <span
        className="block h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-500"
        // The claimed share, so a dynamic width.
        style={{ width: `${drawn * 100}%` }}
      />
    </span>
  );
}

/** The claimed percent at the end of a reward's line. Never rounds a few claims to 0% or up to 100%. */
function ClaimPercent({ claimed, total }: { claimed: number; total: number }) {
  const percent = claimedShare(claimed, total) * 100;
  const label =
    claimed === 0
      ? '0%'
      : percent < 1
        ? '<1%'
        : `${claimed < total ? Math.min(99, Math.round(percent)) : 100}%`;
  return (
    // The bar already tells screen readers the claimed count.
    <span aria-hidden className="shrink-0 text-base font-bold text-primary tabular-nums">
      {label}
    </span>
  );
}

/** Campaigns running now, each linking to its page: what is boosting points today. */
function ActiveCampaigns() {
  const { slug } = useOrganization();
  const campaigns = useCampaigns();
  // When the list was read: a campaign whose window has passed shows as ended, not active.
  const now = campaigns.dataUpdatedAt;
  const active = (campaigns.data ?? []).filter(
    (campaign) => campaignView(campaign, now) === 'ACTIVE',
  );
  return (
    <Card
      dense
      title={t('dashboard.businessDashboard.activeCampaigns')}
      actions={
        <Link className="link text-sm font-normal" to={organizationPath(slug, 'campaigns')}>
          {t('dashboard.businessDashboard.allCampaigns')}
        </Link>
      }
    >
      {campaigns.error ? (
        <ErrorState error={campaigns.error} onRetry={() => void campaigns.refetch()} />
      ) : !campaigns.data ? (
        <Loader
          label={t('dashboard.businessDashboard.loadingCampaigns')}
          block
          className="min-h-24"
        />
      ) : active.length ? (
        <ul className="flex flex-col gap-2.5">
          {active.map((campaign) => (
            <li key={campaign.id} className="flex min-w-0 items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary">
                <Flag size={16} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  className="link link-hover block truncate text-sm font-medium"
                  title={campaign.name}
                  to={campaignPath(slug, campaign.id)}
                >
                  {campaign.name}
                </Link>
                <p className="truncate text-xs opacity-60">{describeBoost(campaign)}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm opacity-60">
          {t('dashboard.businessDashboard.noCampaignIsRunningNow')}
        </p>
      )}
    </Card>
  );
}

/** What needs attention in the loyalty program, and how its rewards are doing. */
export function BusinessDashboard() {
  const { owner, slug } = useOrganization();
  const rewards = useRewards();
  const { identity } = useAuth();
  const budget = useIssuanceBudget();
  const rewardsPath = organizationPath(slug, 'vouchers');
  const summary = rewards.data ? summarizeRewards(rewards.data) : undefined;
  const attention = collectAttention(
    budgetAttention(budget.data),
    rewards.data && summary
      ? rewardAttention(summary, owner, rejectedFor(rewards.data, identity?.user.id))
      : [],
  );
  const pipelineTotal = rewards.data?.length ?? 0;
  const allRewards = (
    <Link className="link text-sm font-normal" to={rewardsPath}>
      {t('dashboard.businessDashboard.allVouchers')}
    </Link>
  );
  // Each voucher part shows the same thing while the list loads or if it fails.
  const rewardsFallback = rewards.error ? (
    <ErrorState error={rewards.error} onRetry={() => void rewards.refetch()} />
  ) : !summary ? (
    <Loader label={t('dashboard.businessDashboard.loadingVouchers')} block className="min-h-40" />
  ) : null;

  const parts: DashboardPart[] = [
    {
      id: 'stats',
      title: t('dashboard.businessDashboard.keyFigures'),
      ...sizing(BUSINESS_PARTS.stats),
      node: (
        <div className="grid gap-3 @lg:grid-cols-2 @4xl:grid-cols-4">
          <BudgetCard />
          <StatCard
            label={t('dashboard.businessDashboard.liveVouchers')}
            tone="green"
            icon={Lightning}
            to={vouchersPath(slug, { status: 'live' })}
            compact
            explanation={t('dashboard.businessDashboard.liveVouchersExplanation')}
            value={summary ? <AnimatedNumber value={summary.live} /> : <Loader size="sm" />}
            hint={
              summary &&
              t('dashboard.businessDashboard.scheduledOfThemStartingLater', {
                scheduled: fmtNumber(summary.stages.scheduled),
              })
            }
          />
          <StatCard
            label={t('dashboard.businessDashboard.vouchersClaimed')}
            tone="blue"
            icon={Ticket}
            to={rewardsPath}
            compact
            explanation={t('dashboard.businessDashboard.vouchersClaimedExplanation')}
            value={summary ? <AnimatedNumber value={summary.claimed} /> : <Loader size="sm" />}
            hint={t('dashboard.businessDashboard.acrossAllVouchers')}
          />
          <StatCard
            label={t('dashboard.businessDashboard.drafts')}
            tone="slate"
            icon={NotePencil}
            to={vouchersPath(slug, { status: 'draft,rejected' })}
            compact
            explanation={t('dashboard.businessDashboard.draftsExplanation')}
            value={summary ? <AnimatedNumber value={summary.drafts} /> : <Loader size="sm" />}
            hint={
              summary &&
              t('dashboard.businessDashboard.pendingApprovalAwaitingApproval', {
                pending_approval: fmtNumber(summary.stages.pending_approval),
              })
            }
          />
        </div>
      ),
    },
    {
      id: 'members',
      title: t('dashboard.businessDashboard.members'),
      ...sizing(BUSINESS_PARTS.members),
      node: <MemberInsights />,
    },
    {
      id: 'top',
      title: t('dashboard.businessDashboard.topVouchers'),
      ...sizing(BUSINESS_PARTS.top),
      node: (
        <Card dense title={t('dashboard.businessDashboard.topVouchers')} actions={allRewards}>
          {rewardsFallback ??
            (pipelineTotal === 0 ? (
              <EmptyState
                icon={Ticket}
                title={t('dashboard.businessDashboard.noVouchersYet2')}
                description={t('dashboard.businessDashboard.createYourFirstVoucherSoMembers')}
                action={
                  <Link className="btn btn-primary btn-sm" to={rewardsPath}>
                    {t('dashboard.businessDashboard.goToVouchers')}
                  </Link>
                }
              />
            ) : summary!.top.length ? (
              <ol className="flex flex-col gap-2.5">
                {summary!.top.map((reward) => (
                  <li key={reward.id}>
                    <RewardLine
                      reward={reward}
                      detail={
                        reward.totalSupply == null
                          ? t('dashboard.businessDashboard.claimedNoLimit', {
                              claimed: fmtNumber(reward.claimedCount),
                            })
                          : t('dashboard.businessDashboard.claimedOfTotalClaimed', {
                              claimed: fmtNumber(reward.claimedCount),
                              total: fmtNumber(reward.totalSupply),
                            })
                      }
                      below={
                        reward.totalSupply != null && (
                          <ClaimBar claimed={reward.claimedCount} total={reward.totalSupply} />
                        )
                      }
                      trailing={
                        reward.totalSupply != null && (
                          <ClaimPercent claimed={reward.claimedCount} total={reward.totalSupply} />
                        )
                      }
                    />
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-6 text-center text-sm opacity-60">
                {t('dashboard.businessDashboard.noVouchersClaimedYetYourMost')}
              </p>
            ))}
        </Card>
      ),
    },
    {
      id: 'pipeline',
      title: t('dashboard.businessDashboard.voucherPipeline'),
      ...sizing(BUSINESS_PARTS.pipeline),
      node: (
        <Card dense title={t('dashboard.businessDashboard.voucherPipeline')}>
          {rewardsFallback ??
            (pipelineTotal === 0 ? (
              <p className="text-sm opacity-60">{t('dashboard.businessDashboard.noVouchersYet')}</p>
            ) : (
              <>
                <div className="mb-3 flex h-2 overflow-hidden rounded-full bg-base-200" aria-hidden>
                  {summary!.pipeline.map(
                    (stage) =>
                      stage.count > 0 && (
                        <span
                          key={stage.id}
                          className={stage.tone}
                          style={{ width: `${(stage.count / pipelineTotal) * 100}%` }}
                        />
                      ),
                  )}
                </div>
                <dl className="flex flex-col gap-1.5 text-sm">
                  {summary!.pipeline
                    .filter((stage) => stage.id !== 'publishing' || stage.count > 0)
                    .map((stage) => (
                      <div key={stage.id} className="flex items-center gap-2">
                        <span className={cn('size-2 rounded-full', stage.tone)} aria-hidden />
                        <dt className="flex-1">
                          {stage.status ? (
                            <Link
                              className="link link-hover opacity-70"
                              to={vouchersPath(slug, { status: stage.status })}
                            >
                              {stage.label}
                            </Link>
                          ) : (
                            <span className="opacity-70">{stage.label}</span>
                          )}
                        </dt>
                        <dd className="font-medium tabular-nums">{fmtNumber(stage.count)}</dd>
                      </div>
                    ))}
                </dl>
              </>
            ))}
        </Card>
      ),
    },
    {
      id: 'closing',
      title: t('dashboard.businessDashboard.closingSoon'),
      ...sizing(BUSINESS_PARTS.closing),
      node: (
        <Card
          dense
          title={t('dashboard.businessDashboard.closingSoon')}
          actions={
            summary && (
              <Link
                className="link text-sm font-normal"
                to={vouchersPath(slug, { status: 'live', closesTo: summary.closingSoonUntil })}
              >
                {t('dashboard.businessDashboard.all')}
              </Link>
            )
          }
        >
          {rewardsFallback ??
            (summary!.closingSoon.length ? (
              <ul className="flex flex-col gap-2.5">
                {summary!.closingSoon.slice(0, 4).map((reward) => (
                  <li key={reward.id}>
                    <RewardLine
                      reward={reward}
                      detail={t('dashboard.businessDashboard.closesIn', {
                        when: fmtRelative(reward.expiresAt!),
                      })}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm opacity-60">
                {t('dashboard.businessDashboard.noLiveVouchersCloseInThe')}
              </p>
            ))}
        </Card>
      ),
    },
    {
      id: 'campaigns',
      title: t('dashboard.businessDashboard.activeCampaigns'),
      ...sizing(BUSINESS_PARTS.campaigns),
      node: <ActiveCampaigns />,
    },
    // Points activity. Each is its own part, so it can be hidden or shown from Arrange. Both share
    // one request for the organization's daily totals.
    {
      id: 'activity',
      title: t('dashboard.businessDashboard.recentActivity'),
      ...sizing(BUSINESS_PARTS.activity),
      node: <ActivityPart />,
    },
    {
      id: 'flow',
      title: t('dashboard.businessDashboard.earnedAndRedeemed'),
      ...sizing(BUSINESS_PARTS.flow),
      node: <FlowPart />,
    },
    // Core shows the assistant's token use to the Owner only.
    ...(owner
      ? [
          {
            id: 'assistant',
            title: t('billing.assistantUsage.assistantUsage'),
            ...sizing(BUSINESS_PARTS.assistant),
            node: <AssistantUsagePart />,
          },
        ]
      : []),
  ];
  const layout = useDashboardLayout('business', parts);
  const [arranging, setArranging] = useState(false);
  const getStarted = useGetStartedHidden();
  const getStartedExtras = getStarted.hidden
    ? [
        {
          id: 'get-started',
          title: t('dashboard.getStarted.getStarted'),
          onShow: getStarted.show,
        },
      ]
    : [];

  return (
    <>
      <PageHeader
        title={t('dashboard.businessDashboard.dashboard')}
        description={t('dashboard.businessDashboard.whatNeedsAttentionInYourLoyalty')}
        actions={
          <>
            <ExportMenu />
            <ArrangeControls
              arranging={arranging}
              onArrangingChange={setArranging}
              layout={layout}
            />
          </>
        }
      />

      <div className="flex flex-col gap-4">
        {/* Always first: it only shows when something needs someone. */}
        <SetupChecklist />
        <GetStarted hidden={getStarted.hidden} onHide={getStarted.hide} />
        <AttentionCard items={attention} />
        <ArrangeableParts
          parts={parts}
          layout={layout}
          arranging={arranging}
          hiddenExtras={getStartedExtras}
        />
      </div>
    </>
  );
}
