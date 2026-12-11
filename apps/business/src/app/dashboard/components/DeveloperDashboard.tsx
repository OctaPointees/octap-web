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
import { fmtNumber, fmtRelative } from '@/utils/format';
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
import { Step, type StepState } from './SetupStep';
import { Loader } from '@/components/shared/Loader';
import { NO_REQUEST_FILTERS, useRequestLogSummary } from '@octap/shared/request-log';
import { periodOf } from '@/app/request-log/domain/requestLog';
import { useRequestLogSource } from '@/app/request-log/hooks/useRequestLogSource';
import { failedCalls, firstEarnState } from '../domain/signals';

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
  const originsPath = `${organizationPath(slug, 'settings')}#sign-in-origins`;
  const loadingValue = <Loader size="sm" />;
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
      title: 'Create an API key',
      detail: 'Your server uses it to call OctaP. Never put it in a browser or mobile app.',
      action: (
        <Link className="btn btn-primary btn-sm" to={apiKeysPath}>
          Create key
        </Link>
      ),
    },
    {
      state: firstEarnState(monthOfCalls.data),
      title: 'Send your first earn',
      detail: 'This completes once your server earns points through OctaP, in the last 30 days.',
      action: <DocsLink href={DOCS.quickstart}>Backend quickstart</DocsLink>,
    },
    {
      state: !origins.data ? 'unknown' : origins.data.origins.length ? 'done' : 'todo',
      title: 'Allow your site to sign members in',
      detail:
        'Customers become members when they sign in from a site on this list, such as your online store.',
      action: (
        <Link className="btn btn-primary btn-sm" to={originsPath}>
          Add your site
        </Link>
      ),
    },
    {
      state: budgetState,
      title: 'Points budget funded',
      detail: isNoProgram(budget.error)
        ? 'The Owner sets the points rules in Settings, and OctaP reviews them.'
        : budgetState === 'unknown'
          ? 'The budget could not be read right now.'
          : 'Earning points draws from this budget.',
    },
    {
      state: activeEndpoints ? 'done' : endpoints.data ? 'todo' : 'unknown',
      title: 'Add a webhook endpoint',
      detail: owner
        ? 'Get notified on your server when points and vouchers change.'
        : 'Get notified on your server when points and vouchers change. The Owner adds endpoints.',
      action: owner && (
        <Link className="btn btn-primary btn-sm" to={webhooksPath}>
          Add endpoint
        </Link>
      ),
    },
  ];
  const checkable = steps.filter((step) => step.state !== 'unknown');
  const done = checkable.filter((step) => step.state === 'done').length;

  const parts: DashboardPart[] = [
    {
      id: 'stats',
      title: 'Key figures',
      ...sizing(DEVELOPER_PARTS.stats),
      node: (
        <div className="grid gap-4 @lg:grid-cols-2 @4xl:grid-cols-5">
          <StatCard
            label="Active API keys"
            icon={Key}
            value={keySummary ? <AnimatedNumber value={keySummary.active.length} /> : loadingValue}
            hint={keys.data && `${fmtNumber(keys.data.length)} in total`}
          />
          <StatCard
            label="Last API activity"
            icon={Clock}
            value={
              keySummary
                ? keySummary.latest
                  ? fmtRelative(keySummary.latest.lastUsedAt!)
                  : 'Never'
                : loadingValue
            }
            hint={keySummary?.latest?.name ?? (keySummary && 'No key has been used yet')}
          />
          <StatCard
            label="Live write keys"
            icon={PencilSimpleLine}
            value={keySummary ? <AnimatedNumber value={keySummary.write} /> : loadingValue}
            hint="Keep these on your server"
          />
          <StatCard
            label="Failed calls (24h)"
            icon={WarningCircle}
            value={
              dayOfCalls.isPending ? (
                loadingValue
              ) : failedToday === null ? (
                'No data'
              ) : (
                <AnimatedNumber value={failedToday} />
              )
            }
            hint={
              dayOfCalls.data && (
                <Link className="link" to={organizationPath(slug, 'request-log')}>
                  Of {fmtNumber(dayOfCalls.data.totals.requests)} calls · Open request log
                </Link>
              )
            }
          />
          <StatCard
            label="Webhook delivery"
            icon={ShareNetwork}
            value={
              deliveries.isPending
                ? loadingValue
                : delivery?.rate != null
                  ? `${delivery.rate}%`
                  : 'No data'
            }
            hint={
              delivery?.settled
                ? `${fmtNumber(delivery.delivered)} of ${fmtNumber(delivery.settled)} recent`
                : undefined
            }
          />
        </div>
      ),
    },
    {
      id: 'setup',
      title: 'Integration setup',
      ...sizing(DEVELOPER_PARTS.setup),
      node: (
        <Card
          title="Integration setup"
          actions={
            !checking && (
              <span className="text-sm opacity-60">
                {done} of {checkable.length}
              </span>
            )
          }
        >
          {checking ? (
            <Loader label="Checking setup" block className="min-h-48" />
          ) : (
            <>
              <progress
                aria-label="Setup progress"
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
      title: 'API keys',
      ...sizing(DEVELOPER_PARTS.keys),
      node: (
        <Card
          title="API keys"
          actions={
            <Link className="link text-sm font-normal" to={apiKeysPath}>
              Manage keys
            </Link>
          }
        >
          {keys.isPending ? (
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
                      title={`Not used in the last ${STALE_KEY_DAYS} days. Revoke it if nothing needs it.`}
                    >
                      {key.lastUsedAt ? 'Idle' : 'Never used'}
                    </span>
                  )}
                  <span className="w-24 shrink-0 text-right text-xs opacity-60">
                    {key.lastUsedAt ? fmtRelative(key.lastUsedAt) : 'Not used'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm opacity-60">No active API keys yet.</p>
          )}
        </Card>
      ),
    },
    {
      id: 'webhooks',
      title: 'Webhook health',
      ...sizing(DEVELOPER_PARTS.webhooks),
      node: (
        <Card
          title="Webhook health"
          actions={
            <Link className="link text-sm font-normal" to={webhooksPath}>
              {owner ? 'Manage webhooks' : 'View webhooks'}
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
            <p className="text-sm opacity-60">No webhook endpoints have been added yet.</p>
          ) : (
            <div className="flex flex-col gap-3 text-sm">
              <p className="opacity-70">
                {fmtNumber(activeEndpoints ?? 0)} of {fmtNumber(endpoints.data.length)} endpoints
                active
                {delivery?.retrying
                  ? `, ${fmtNumber(delivery.retrying)} ${delivery.retrying === 1 ? 'delivery' : 'deliveries'} retrying`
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
                            : (failure.lastError ?? 'No response')}
                          , {fmtNumber(failure.attemptCount)} attempts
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
                  No failed deliveries recently.
                </p>
              )}
            </div>
          )}
        </Card>
      ),
    },
  ];
  const layout = useDashboardLayout('developer', parts);
  const [arranging, setArranging] = useState(false);

  return (
    <>
      <PageHeader
        title="Developer dashboard"
        description="Your integration setup, how API keys are being used, and webhook delivery."
        actions={
          <ArrangeControls arranging={arranging} onArrangingChange={setArranging} layout={layout} />
        }
      />

      <div className="flex flex-col gap-4">
        {/* Always first: it only shows when something needs someone. */}
        <SetupChecklist />
        <AttentionCard items={attention} />
        {keys.error && <ErrorState error={keys.error} onRetry={() => void keys.refetch()} />}
        <ArrangeableParts parts={parts} layout={layout} arranging={arranging} />
      </div>
    </>
  );
}
