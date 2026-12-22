import {
  CheckCircle,
  Clock,
  Key,
  PencilSimpleLine,
  ShareNetwork,
  WarningCircle,
} from 'phosphor-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Card, ErrorState, PageHeader, StatCard, StatusBadge } from '@/components/shared/Display';
import { SandboxBadge } from '@/app/api-keys/components/SandboxBadge';
import { isSandboxKey, isStaleKey, STALE_KEY_DAYS } from '@/app/api-keys/domain/keys';
import { useApiKeys } from '@/app/api-keys/hooks/useApiKeys';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { useSignInOrigins } from '@/app/settings/hooks/useSignInOrigins';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS } from '@/components/layout/docs';
import { cn } from '@/utils/cn';
import { fmtNumber, fmtPercent, fmtRelative } from '@/utils/format';
import { AnimatedNumber } from '@/components/shared/AnimatedNumber';
import { useAuth } from '@octap/shared/authentication';
import { rejectedFor } from '@/app/rewards/domain/stage';
import { useRewards } from '@/app/rewards/hooks/useRewards';
import {
  budgetAttention,
  collectAttention,
  rewardAttention,
  summarizeDeliveries,
  summarizeKeys,
  summarizeRewards,
} from '../domain/insights';
import { isNoProgram, useIssuanceBudget, useWebhookHealth } from '../hooks/useDashboardData';
import { useDashboardLayout } from '../hooks/useDashboardLayout';
import { DEVELOPER_PARTS, sizing } from '../grid';
import { ArrangeableParts, ArrangeControls, type DashboardPart } from './ArrangeableParts';
import { AttentionCard } from './AttentionCard';
import { SetupChecklist } from './SetupChecklist';
import { GetStarted } from './GetStarted';
import { useGetStartedHidden } from '../hooks/useGetStartedHidden';
import { Step, type StepState } from './SetupStep';
import { Loader } from '@/components/shared/Loader';
import { NO_REQUEST_FILTERS, useRequestLogSummary } from '@octap/shared/request-log';
import { periodOf } from '@/app/request-log/domain/requestLog';
import { useRequestLogSource } from '@/app/request-log/hooks/useRequestLogSource';
import { failedCalls, firstEarnState } from '../domain/signals';
import { AssistantUsagePart } from './AssistantUsagePart';
import { t } from '@octap/shared/i18n';

/** Whether the integration is set up, how keys are used, and how webhooks are delivering. */
export function DeveloperDashboard() {
  const { owner, slug } = useOrganization();
  const keys = useApiKeys();
  const budget = useIssuanceBudget();
  const { endpoints, deliveries } = useWebhookHealth();
  const origins = useSignInOrigins();
  // Fixed when the dashboard opens, so the reads keep one cache key while it stays open.
  const [windows] = useState(() => ({ month: periodOf('30d'), day: periodOf('24h') }));
  const logSource = useRequestLogSource();
  const monthOfCalls = useRequestLogSummary(logSource, {
    period: windows.month,
    filters: NO_REQUEST_FILTERS,
  });
  const dayOfCalls = useRequestLogSummary(logSource, {
    period: windows.day,
    filters: NO_REQUEST_FILTERS,
  });
  const failedToday = failedCalls(dayOfCalls.data?.totals);
  const rewards = useRewards();
  const { identity } = useAuth();
  const attention = collectAttention(
    budgetAttention(budget.data),
    rewards.data
      ? rewardAttention(
          summarizeRewards(rewards.data),
          owner,
          rejectedFor(rewards.data, identity?.user.id),
        )
      : [],
  );
  const apiKeysPath = organizationPath(slug, 'api-keys');
  const keySummary = keys.data ? summarizeKeys(keys.data) : undefined;
  const delivery = deliveries.data ? summarizeDeliveries(deliveries.data) : undefined;
  const activeEndpoints = endpoints.data?.filter((endpoint) => endpoint.status === 'ACTIVE').length;
  const webhooksPath = organizationPath(slug, 'webhooks');
  const requestLogPath = organizationPath(slug, 'request-log');
  const originsPath = organizationPath(slug, 'sign-in');
  const loadingValue = <Loader size="sm" />;
  // The key figures when the keys could not be read: the API keys card says why, with a retry.
  const keysFailed = t('dashboard.developerDashboard.noData');
  // Hold the checklist until its answers are in, so no step briefly reads as not done.
  const checking =
    keys.isPending || budget.isPending || endpoints.isPending || monthOfCalls.isPending;

  const budgetState: StepState = budget.data
    ? budget.data.remaining > 0
      ? 'done'
      : 'todo'
    : isNoProgram(budget.error)
      ? 'todo'
      : 'unknown';
  const steps: { state: StepState; title: string; detail: string; action?: ReactNode }[] = [
    {
      state: !keySummary ? 'unknown' : keySummary.active.length ? 'done' : 'todo',
      title: t('dashboard.developerDashboard.createAnApiKey'),
      detail: t('dashboard.developerDashboard.yourServerUsesItToCall'),
      action: (
        <Link className="btn btn-primary btn-sm" to={apiKeysPath}>
          {t('dashboard.developerDashboard.createKey')}
        </Link>
      ),
    },
    {
      state: firstEarnState(monthOfCalls.data),
      title: t('dashboard.developerDashboard.sendYourFirstEarn'),
      detail: t('dashboard.developerDashboard.thisCompletesOnceYourServerEarns'),
      action: (
        <DocsLink href={DOCS.quickstart}>
          {t('dashboard.developerDashboard.backendQuickstart')}
        </DocsLink>
      ),
    },
    {
      state: !origins.data ? 'unknown' : origins.data.origins.length ? 'done' : 'todo',
      title: t('dashboard.developerDashboard.allowYourSiteToSignMembers'),
      detail: t('dashboard.developerDashboard.customersBecomeMembersWhenTheySign'),
      action: (
        <Link className="btn btn-primary btn-sm" to={originsPath}>
          {t('dashboard.developerDashboard.addYourSite')}
        </Link>
      ),
    },
    {
      state: budgetState,
      title: t('dashboard.developerDashboard.pointsBudgetFunded'),
      detail: isNoProgram(budget.error)
        ? t('dashboard.developerDashboard.theOwnerSetsThePointsRules')
        : budgetState === 'unknown'
          ? t('dashboard.developerDashboard.theBudgetCouldNotBeRead')
          : t('dashboard.developerDashboard.earningPointsDrawsFromThisBudget'),
    },
    {
      state: activeEndpoints ? 'done' : endpoints.data ? 'todo' : 'unknown',
      title: t('dashboard.developerDashboard.addAWebhookEndpoint'),
      detail: owner
        ? t('dashboard.developerDashboard.getNotifiedOnYourServerWhen')
        : t('dashboard.developerDashboard.getNotifiedOnYourServerWhen2'),
      action: owner && (
        <Link className="btn btn-primary btn-sm" to={webhooksPath}>
          {t('dashboard.developerDashboard.addEndpoint')}
        </Link>
      ),
    },
  ];
  const checkable = steps.filter((step) => step.state !== 'unknown');
  const done = checkable.filter((step) => step.state === 'done').length;

  const parts: DashboardPart[] = [
    {
      id: 'stats',
      title: t('dashboard.developerDashboard.keyFigures'),
      ...sizing(DEVELOPER_PARTS.stats),
      node: (
        <div className="grid gap-4 @lg:grid-cols-2 @4xl:grid-cols-5">
          <StatCard
            label={t('dashboard.developerDashboard.activeApiKeys')}
            to={apiKeysPath}
            compact
            explanation={t('dashboard.developerDashboard.activeApiKeysExplanation')}
            tone="green"
            icon={Key}
            value={
              keySummary ? (
                <AnimatedNumber value={keySummary.active.length} />
              ) : keys.error ? (
                keysFailed
              ) : (
                loadingValue
              )
            }
            hint={
              keys.data &&
              t('dashboard.developerDashboard.lengthInTotal', {
                length: fmtNumber(keys.data.length),
              })
            }
          />
          <StatCard
            label={t('dashboard.developerDashboard.lastApiActivity')}
            to={requestLogPath}
            compact
            explanation={t('dashboard.developerDashboard.lastApiActivityExplanation')}
            tone="amber"
            icon={Clock}
            value={
              keySummary
                ? keySummary.latest
                  ? fmtRelative(keySummary.latest.lastUsedAt!)
                  : t('dashboard.developerDashboard.never')
                : keys.error
                  ? keysFailed
                  : loadingValue
            }
            hint={
              keySummary?.latest?.name ??
              (keySummary && t('dashboard.developerDashboard.noKeyHasBeenUsedYet'))
            }
          />
          <StatCard
            label={t('dashboard.developerDashboard.liveWriteKeys')}
            to={apiKeysPath}
            compact
            explanation={t('dashboard.developerDashboard.liveWriteKeysExplanation')}
            tone="violet"
            icon={PencilSimpleLine}
            value={
              keySummary ? (
                <AnimatedNumber value={keySummary.write} />
              ) : keys.error ? (
                keysFailed
              ) : (
                loadingValue
              )
            }
            hint={t('dashboard.developerDashboard.keepTheseOnYourServer')}
          />
          <StatCard
            label={t('dashboard.developerDashboard.failedCalls24h')}
            to={`${requestLogPath}?status=failed`}
            compact
            explanation={t('dashboard.developerDashboard.failedCalls24hExplanation')}
            tone="red"
            icon={WarningCircle}
            value={
              dayOfCalls.isPending ? (
                loadingValue
              ) : failedToday === null ? (
                t('dashboard.developerDashboard.noData')
              ) : (
                <AnimatedNumber value={failedToday} />
              )
            }
            hint={
              dayOfCalls.data &&
              t('dashboard.developerDashboard.ofRequestsCalls', {
                requests: fmtNumber(dayOfCalls.data.totals.requests),
              })
            }
          />
          <StatCard
            label={t('dashboard.developerDashboard.webhookDelivery')}
            to={webhooksPath}
            compact
            explanation={t('dashboard.developerDashboard.webhookDeliveryExplanation')}
            tone="blue"
            icon={ShareNetwork}
            value={
              deliveries.isPending
                ? loadingValue
                : delivery?.rate != null
                  ? fmtPercent(delivery.rate)
                  : t('dashboard.developerDashboard.noData')
            }
            hint={
              delivery?.settled
                ? t('dashboard.developerDashboard.deliveredOfSettledRecent', {
                    delivered: fmtNumber(delivery.delivered),
                    settled: fmtNumber(delivery.settled),
                  })
                : undefined
            }
          />
        </div>
      ),
    },
    {
      id: 'setup',
      title: t('dashboard.developerDashboard.integrationSetup'),
      ...sizing(DEVELOPER_PARTS.setup),
      node: (
        <Card
          title={t('dashboard.developerDashboard.integrationSetup')}
          actions={
            !checking && (
              <span className="text-sm opacity-60">
                {t('dashboard.developerDashboard.doneOfLength', {
                  done: done,
                  length: checkable.length,
                })}
              </span>
            )
          }
        >
          {checking ? (
            <Loader
              label={t('dashboard.developerDashboard.checkingSetup')}
              block
              className="min-h-48"
            />
          ) : (
            <>
              <progress
                aria-label={t('dashboard.developerDashboard.setupProgress')}
                className={cn(
                  'progress h-1.5 w-full',
                  done === checkable.length ? 'progress-success' : 'progress-primary',
                )}
                value={done}
                max={checkable.length || 1}
              />
              <ol className="animate-reveal mt-4 flex flex-col gap-4">
                {steps.map((step) => (
                  <Step key={step.title} {...step} />
                ))}
              </ol>
            </>
          )}
        </Card>
      ),
    },
    {
      id: 'keys',
      title: t('dashboard.developerDashboard.apiKeys'),
      ...sizing(DEVELOPER_PARTS.keys),
      node: (
        <Card
          title={t('dashboard.developerDashboard.apiKeys')}
          actions={
            <Link className="link text-sm font-normal" to={apiKeysPath}>
              {t('dashboard.developerDashboard.manageKeys')}
            </Link>
          }
        >
          {keys.error ? (
            <ErrorState error={keys.error} onRetry={() => void keys.refetch()} />
          ) : keys.isPending ? (
            <Loader block className="min-h-24" />
          ) : keySummary?.active.length ? (
            <ul className="flex flex-col gap-3">
              {keySummary.active.slice(0, 5).map((key) => (
                <li key={key.id} className="flex items-center gap-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-medium">{key.name}</span>
                      {isSandboxKey(key) && <SandboxBadge />}
                    </p>
                    <p className="truncate font-mono text-xs opacity-55">{key.keyPrefix}••••</p>
                  </div>
                  {isStaleKey(key) && (
                    <span
                      className="badge badge-soft badge-warning badge-sm"
                      title={t('dashboard.developerDashboard.notUsedInTheLastStale', {
                        STALE_KEY_DAYS: STALE_KEY_DAYS,
                      })}
                    >
                      {key.lastUsedAt
                        ? t('dashboard.developerDashboard.idle')
                        : t('dashboard.developerDashboard.neverUsed')}
                    </span>
                  )}
                  <span className="w-24 shrink-0 text-right text-xs opacity-60">
                    {key.lastUsedAt
                      ? fmtRelative(key.lastUsedAt)
                      : t('dashboard.developerDashboard.notUsed')}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm opacity-60">
              {t('dashboard.developerDashboard.noActiveApiKeysYet')}
            </p>
          )}
        </Card>
      ),
    },
    {
      id: 'webhooks',
      title: t('dashboard.developerDashboard.webhookHealth'),
      ...sizing(DEVELOPER_PARTS.webhooks),
      node: (
        <Card
          title={t('dashboard.developerDashboard.webhookHealth')}
          actions={
            <Link className="link text-sm font-normal" to={webhooksPath}>
              {owner
                ? t('dashboard.developerDashboard.manageWebhooks')
                : t('dashboard.developerDashboard.viewWebhooks')}
            </Link>
          }
        >
          {endpoints.error || deliveries.error ? (
            <ErrorState
              error={endpoints.error ?? deliveries.error}
              onRetry={() => {
                void endpoints.refetch();
                void deliveries.refetch();
              }}
            />
          ) : endpoints.isPending || deliveries.isPending ? (
            <Loader block className="min-h-24" />
          ) : !endpoints.data?.length ? (
            <p className="text-sm opacity-60">
              {t('dashboard.developerDashboard.noWebhookEndpointsHaveBeenAdded')}
            </p>
          ) : (
            <div className="flex flex-col gap-3 text-sm">
              <p className="opacity-70">
                {t('dashboard.developerDashboard.valueOfLengthEndpointsActive', {
                  value: fmtNumber(activeEndpoints ?? 0),
                  length: fmtNumber(endpoints.data.length),
                })}
                {delivery?.retrying
                  ? t('dashboard.developerDashboard.retrying', {
                      count: delivery.retrying,
                      n: fmtNumber(delivery.retrying),
                    })
                  : ''}
              </p>
              {delivery?.failed.length ? (
                <ul className="divide-y divide-base-300 rounded-box border border-base-300">
                  {delivery.failed.slice(0, 4).map((failure) => (
                    <li key={failure.id} className="flex items-center gap-3 px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-xs font-medium">
                          {failure.eventType}
                        </p>
                        <p
                          className="truncate text-xs opacity-60"
                          title={failure.lastError ?? undefined}
                        >
                          {failure.lastResponseStatus
                            ? `HTTP ${failure.lastResponseStatus}`
                            : (failure.lastError ?? t('dashboard.developerDashboard.noResponse'))}
                          {t('dashboard.developerDashboard.attemptcountAttempts', {
                            attemptCount: fmtNumber(failure.attemptCount),
                          })}
                        </p>
                      </div>
                      <StatusBadge status="failed" />
                      <span className="shrink-0 text-xs opacity-60">
                        {fmtRelative(failure.updatedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 text-success">
                  <CheckCircle size={16} weight="fill" aria-hidden />
                  {t('dashboard.developerDashboard.noFailedDeliveriesRecently')}
                </p>
              )}
            </div>
          )}
        </Card>
      ),
    },
    // Core shows the assistant's token use to the Owner only.
    ...(owner
      ? [
          {
            id: 'assistant',
            title: t('billing.assistantUsage.assistantUsage'),
            ...sizing(DEVELOPER_PARTS.assistant),
            node: <AssistantUsagePart />,
          },
        ]
      : []),
  ];
  const layout = useDashboardLayout('developer', parts);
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
        title={t('dashboard.developerDashboard.developerDashboard')}
        description={t('dashboard.developerDashboard.yourIntegrationSetupHowApiKeys')}
        actions={
          <ArrangeControls arranging={arranging} onArrangingChange={setArranging} layout={layout} />
        }
      />

      <div className="flex flex-col gap-4">
        {/* Always first: it only shows when something needs someone. */}
        <SetupChecklist />
        <GetStarted hidden={getStarted.hidden} onHide={getStarted.hide} />
        <AttentionCard items={attention} />
        {keys.error && <ErrorState error={keys.error} onRetry={() => void keys.refetch()} />}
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
