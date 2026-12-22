import { useState } from 'react';
import { ArrowClockwise, Activity } from 'phosphor-react';
import { Link } from 'react-router';
import { Button } from '@octap/shared/components';
import {
  hasRequestFilters,
  readRequestLogFilters,
  REQUEST_LOG_PARAMS,
  requestLogSearchValues,
  useOpenedCall,
  useRequestLogSummary,
  type RequestLogFilters,
} from '@octap/shared/request-log';
import { Segmented } from '@/components/shared/Controls';
import { Card, EmptyState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { useApiKeys } from '@/app/api-keys/hooks/useApiKeys';
import { Calls } from './components/Calls';
import { CallPanel } from './components/CallPanel';
import { Filters } from './components/Filters';
import { LogError } from './components/LogError';
import { Busiest, Summary } from './components/Overview';
import { PERIODS, periodOf, type PeriodValue } from './domain/requestLog';
import { useRequestLogSource } from './hooks/useRequestLogSource';
import { useUrlFilters } from '@/utils/useUrlFilters';
import { cn } from '@/utils/cn';
import { t } from '@octap/shared/i18n';

const LOG_TABS = [
  {
    value: 'calls',
    get label() {
      return t('request-log.requestLog.calls');
    },
  },
  {
    value: 'busiest',
    get label() {
      return t('request-log.requestLog.busiest');
    },
  },
] as const;
type LogTab = (typeof LOG_TABS)[number]['value'];

/**
 * The organization's API calls: what its servers asked OctaP,
 * how it answered and how fast, to find an integration in trouble. For the Owner and Developers.
 * Keys show by name and prefix only. Calls are kept 30 days. The filters live in the URL
 * (`?credentialId=`, `?environment=live|sandbox`, `?status=`…), so an API key links to its calls.
 */
export default function RequestLogPage() {
  const { slug, owner } = useOrganization();
  const source = useRequestLogSource();
  const keys = useApiKeys();
  const [choice, setChoice] = useState<{ value: PeriodValue; period: ReturnType<typeof periodOf> }>(
    () => ({ value: '24h', period: periodOf('24h') }),
  );
  const url = useUrlFilters(REQUEST_LOG_PARAMS);
  const filters = readRequestLogFilters(url.values);
  const setFilters = (next: RequestLogFilters) => url.set(requestLogSearchValues(next));
  // In the link, so an audit entry can open its call here.
  const { opened, open: setOpened, close } = useOpenedCall();
  const scope = { period: choice.period, filters };
  const summary = useRequestLogSummary(source, scope);
  const [tab, setTab] = useState<LogTab>('calls');
  const pick = (value: PeriodValue) => setChoice({ value, period: periodOf(value) });

  // No key has ever been issued, so there is nothing to log yet.
  const noKeys = keys.data?.length === 0;

  return (
    <>
      <PageHeader
        title={t('request-log.requestLog.requestLog')}
        description={
          <>
            {t('request-log.requestLog.everyCallYourServersMadeWith')}{' '}
            {/* AI apps reach OctaP through MCP, which keeps its own log. Its Activity is the Owner's. */}
            {owner ? (
              <Link className="link" to={`${organizationPath(slug, 'mcp-apps')}?tab=activity`}>
                {t('request-log.requestLog.callsFromAiAppsAreInMcp')}
              </Link>
            ) : (
              t('request-log.requestLog.callsFromAiAppsAreInMcp')
            )}
          </>
        }
        actions={
          !noKeys && (
            <>
              <Segmented
                size="md"
                value={choice.value}
                onValueChange={pick}
                options={PERIODS.map(({ value, label }) => ({ value, label }))}
              />
              <Button
                className="btn-ghost btn-square"
                aria-label={t('request-log.requestLog.readTheLatestCalls')}
                title={t('request-log.requestLog.readTheLatestCalls')}
                loading={summary.isFetching}
                onClick={() => pick(choice.value)}
              >
                <ArrowClockwise size={18} aria-hidden />
              </Button>
            </>
          )
        }
      />

      {noKeys ? (
        <Card className="animate-reveal">
          <EmptyState
            icon={Activity}
            title={t('request-log.requestLog.noApiCallsYet')}
            description={t('request-log.requestLog.callsShowHereOnceYourServer')}
            action={
              <Link className="btn btn-primary btn-sm" to={organizationPath(slug, 'api-keys')}>
                {t('request-log.requestLog.goToApiKeys')}
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="animate-reveal flex flex-col gap-4">
          {/* Keyed by the route, so the route box follows a link that changes it. */}
          <Filters
            key={filters.route}
            value={filters}
            keys={keys.data ?? []}
            onChange={setFilters}
          />
          {summary.error ? (
            <LogError
              error={summary.error}
              what={t('request-log.logError.theRequestLog')}
              onRetry={() => void summary.refetch()}
            />
          ) : !summary.data || summary.isPlaceholderData ? (
            <Loader variant="loading2" size="lg" block className="min-h-64" />
          ) : (
            <>
              {summary.data.totals.requests === 0 && !hasRequestFilters(filters) ? (
                <Card>
                  <EmptyState
                    icon={Activity}
                    title={t('request-log.requestLog.noCallsInThisPeriod')}
                    description={t('request-log.requestLog.pickALongerPeriodOrWatch')}
                  />
                </Card>
              ) : (
                <Summary
                  totals={summary.data.totals}
                  source={source}
                  scope={scope}
                  status={filters.status}
                  onStatus={(status) => setFilters({ ...filters, status })}
                  onOpen={setOpened}
                />
              )}
            </>
          )}
          {/* Below the overview, the detail: each call, or the busiest endpoints and keys. */}
          <div className="flex flex-col">
            <div
              role="tablist"
              aria-label={t('request-log.requestLog.requestLog')}
              className="tabs tabs-border mb-4"
            >
              {LOG_TABS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  id={`log-tab-${value}`}
                  aria-selected={tab === value}
                  aria-controls={`log-panel-${value}`}
                  className={cn('tab', tab === value && 'tab-active')}
                  onClick={() => setTab(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <section
              role="tabpanel"
              id={`log-panel-${tab}`}
              aria-labelledby={`log-tab-${tab}`}
              className="animate-reveal"
            >
              {tab === 'calls' ? (
                <Calls source={source} scope={scope} onOpen={setOpened} />
              ) : summary.data && !summary.isPlaceholderData ? (
                <Busiest summary={summary.data} />
              ) : (
                !summary.error && <Loader variant="loading2" size="lg" block className="min-h-64" />
              )}
            </section>
          </div>
        </div>
      )}

      <CallPanel source={source} requestId={opened} onClose={close} />
    </>
  );
}
