import { useState, type ReactNode } from 'react';
import { formatDistanceToNow } from 'date-fns';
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
import { ExportMenu } from '@/app/exports/ExportControls';
import { AttentionCard } from './AttentionCard';
import { SetupChecklist } from './SetupChecklist';
import { MemberInsights } from './MemberInsights';
import { ActivityPart, FlowPart, NetCandlesPart } from './PointsActivity';
import { Loader } from '@/components/shared/Loader';

/** The points left to issue, with how much of the budget is used. */
function BudgetCard() {
  const { owner, slug } = useOrganization();
  const budget = useIssuanceBudget();
  const data = budget.data;
  const { open: openEvidence } = useEvidenceLink();

  return (
    <div className="flex h-full flex-col gap-2 rounded-box border border-base-300 bg-base-100 p-4">
      <div className="flex items-center justify-between text-sm opacity-70">
        <span>Points budget</span>
        <span className="flex items-center gap-2">
          {/* Read from the ledger, where the budget lives. */}
          {data && (
            <EvidenceMarker
              state="confirmed"
              compact
              onOpen={() => openEvidence({ kind: 'budget' })}
            />
          )}
          <Coins size={18} />
        </span>
      </div>
      {budget.isPending ? (
        <Loader size="md" label="Loading budget" />
      ) : data ? (
        <>
          <div className="text-2xl font-bold tracking-tight tabular-nums">
            {fmtNumber(data.remaining)}
          </div>
          <UsageBar value={data.capacity - data.remaining} max={data.capacity} className="w-full" />
          <div className="text-xs opacity-60">left of {fmtNumber(data.capacity)}</div>
          {owner && (
            <Link className="link mt-auto w-fit text-xs" to={programSettingsPath(slug)}>
              {budgetAction(data.topUpHeadroom).label}
            </Link>
          )}
        </>
      ) : isNoProgram(budget.error) ? (
        <>
          <div className="text-2xl font-bold tracking-tight">Not set up</div>
          <div className="text-xs opacity-60">It comes with your points rules.</div>
        </>
      ) : (
        <>
          <div className="text-2xl font-bold tracking-tight">Unavailable</div>
          <Button
            className="btn-ghost btn-xs w-fit min-w-0"
            loading={budget.isFetching}
            onClick={() => void budget.refetch()}
          >
            Try again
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
      <span className="flex size-9 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary">
        <KindIcon size={18} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <Link
          className="link link-hover block truncate font-medium"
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
      aria-label={`${fmtNumber(claimed)} of ${fmtNumber(total)} claimed`}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={claimed}
      className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-primary/15"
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
    <span aria-hidden className="shrink-0 text-xl font-bold text-primary tabular-nums">
      {label}
    </span>
  );
}

/** What needs attention in the loyalty program, and how its rewards are doing. */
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
      title="Active campaigns"
      actions={
        <Link className="link text-sm font-normal" to={organizationPath(slug, 'campaigns')}>
          All campaigns
        </Link>
      }
    >
      {campaigns.error ? (
        <ErrorState error={campaigns.error} onRetry={() => void campaigns.refetch()} />
      ) : !campaigns.data ? (
        <Loader label="Loading campaigns" block className="min-h-24" />
      ) : active.length ? (
        <ul className="flex flex-col gap-3">
          {active.map((campaign) => (
            <li key={campaign.id} className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary">
                <Flag size={18} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  className="link link-hover block truncate font-medium"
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
        <p className="text-sm opacity-60">No campaign is running now.</p>
      )}
    </Card>
  );
}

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
      All vouchers
    </Link>
  );
  // Each voucher part shows the same thing while the list loads or if it fails.
  const rewardsFallback = rewards.error ? (
    <ErrorState error={rewards.error} onRetry={() => void rewards.refetch()} />
  ) : !summary ? (
    <Loader label="Loading vouchers" block className="min-h-40" />
  ) : null;

  const parts: DashboardPart[] = [
    {
      id: 'stats',
      title: 'Key figures',
      ...sizing(BUSINESS_PARTS.stats),
      node: (
        <div className="grid gap-4 @lg:grid-cols-2 @4xl:grid-cols-4">
          <BudgetCard />
          <StatCard
            label="Live vouchers"
            icon={Lightning}
            value={
              summary ? (
                <Link
                  className="underline decoration-dotted underline-offset-4 hover:decoration-solid"
                  to={vouchersPath(slug, { status: 'live' })}
                >
                  {fmtNumber(summary.live)}
                </Link>
              ) : (
                <Loader size="sm" />
              )
            }
            hint={summary && `${fmtNumber(summary.stages.scheduled)} of them starting later`}
          />
          <StatCard
            label="Vouchers claimed"
            icon={Ticket}
            value={
              summary ? (
                <Link
                  className="underline decoration-dotted underline-offset-4 hover:decoration-solid"
                  to={rewardsPath}
                >
                  {fmtNumber(summary.claimed)}
                </Link>
              ) : (
                <Loader size="sm" />
              )
            }
            hint="Across all vouchers"
          />
          <StatCard
            label="Drafts"
            icon={NotePencil}
            value={
              summary ? (
                <Link
                  className="underline decoration-dotted underline-offset-4 hover:decoration-solid"
                  to={vouchersPath(slug, { status: 'draft,rejected' })}
                >
                  {fmtNumber(summary.drafts)}
                </Link>
              ) : (
                <Loader size="sm" />
              )
            }
            hint={summary && `${fmtNumber(summary.stages.pending_approval)} awaiting approval`}
          />
        </div>
      ),
    },
    {
      id: 'members',
      title: 'Members',
      ...sizing(BUSINESS_PARTS.members),
      node: <MemberInsights />,
    },
    {
      id: 'top',
      title: 'Top vouchers',
      ...sizing(BUSINESS_PARTS.top),
      node: (
        <Card title="Top vouchers" actions={allRewards}>
          {rewardsFallback ??
            (pipelineTotal === 0 ? (
              <EmptyState
                icon={Ticket}
                title="No vouchers yet"
                description="Create your first voucher so members have something to spend their points on."
                action={
                  <Link className="btn btn-primary btn-sm" to={rewardsPath}>
                    Go to Vouchers
                  </Link>
                }
              />
            ) : summary!.top.length ? (
              <ol className="flex flex-col gap-4">
                {summary!.top.map((reward) => (
                  <li key={reward.id}>
                    <RewardLine
                      reward={reward}
                      detail={
                        reward.totalSupply == null
                          ? `${fmtNumber(reward.claimedCount)} claimed, no limit`
                          : `${fmtNumber(reward.claimedCount)} of ${fmtNumber(reward.totalSupply)} claimed`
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
                No vouchers claimed yet. Your most claimed vouchers will show here.
              </p>
            ))}
        </Card>
      ),
    },
    {
      id: 'pipeline',
      title: 'Voucher pipeline',
      ...sizing(BUSINESS_PARTS.pipeline),
      node: (
        <Card title="Voucher pipeline">
          {rewardsFallback ??
            (pipelineTotal === 0 ? (
              <p className="text-sm opacity-60">No vouchers yet.</p>
            ) : (
              <>
                <div className="mb-4 flex h-2 overflow-hidden rounded-full bg-base-200" aria-hidden>
                  {summary!.pipeline.map(
                    (stage) =>
                      stage.count > 0 && (
                        <span
                          key={stage.label}
                          className={stage.tone}
                          style={{ width: `${(stage.count / pipelineTotal) * 100}%` }}
                        />
                      ),
                  )}
                </div>
                <dl className="flex flex-col gap-2 text-sm">
                  {summary!.pipeline
                    .filter((stage) => stage.label !== 'Publishing' || stage.count > 0)
                    .map((stage) => (
                      <div key={stage.label} className="flex items-center gap-2">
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
      title: 'Closing soon',
      ...sizing(BUSINESS_PARTS.closing),
      node: (
        <Card
          title="Closing soon"
          actions={
            summary && (
              <Link
                className="link text-sm font-normal"
                to={vouchersPath(slug, { status: 'live', closesTo: summary.closingSoonUntil })}
              >
                All
              </Link>
            )
          }
        >
          {rewardsFallback ??
            (summary!.closingSoon.length ? (
              <ul className="flex flex-col gap-3">
                {summary!.closingSoon.slice(0, 4).map((reward) => (
                  <li key={reward.id}>
                    <RewardLine
                      reward={reward}
                      detail={`Closes ${formatDistanceToNow(new Date(reward.expiresAt!), { addSuffix: true })}`}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm opacity-60">No live vouchers close in the next 7 days.</p>
            ))}
        </Card>
      ),
    },
    // Points activity. Each is its own part, so it can be hidden or shown from Arrange. All three
    // share one request for the organization's daily totals.
    {
      id: 'activity',
      title: 'Recent activity',
      ...sizing(BUSINESS_PARTS.activity),
      node: <ActivityPart />,
    },
    {
      id: 'flow',
      title: 'Earned and redeemed',
      ...sizing(BUSINESS_PARTS.flow),
      node: <FlowPart />,
    },
    {
      id: 'candles',
      title: 'Net points',
      ...sizing(BUSINESS_PARTS.candles),
      node: <NetCandlesPart />,
    },
    {
      id: 'campaigns',
      title: 'Active campaigns',
      ...sizing(BUSINESS_PARTS.campaigns),
      node: <ActiveCampaigns />,
    },
  ];
  const layout = useDashboardLayout('business', parts);
  const [arranging, setArranging] = useState(false);

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="What needs attention in your loyalty program, and how your members and vouchers are doing."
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
        <AttentionCard items={attention} />
        <ArrangeableParts parts={parts} layout={layout} arranging={arranging} />
      </div>
    </>
  );
}
