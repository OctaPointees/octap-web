import { useState } from 'react';
import type { RequestLogCategory } from '@octap/internal-sdk';
import { Button } from '@octap/shared/components';
import { useOpenedCall } from '@octap/shared/request-log';
import { Select } from '@/components/shared/Select';
import {
  CATEGORY_LABELS,
  METHODS,
  NO_REQUEST_FILTERS,
  REQUEST_LOG_PERIODS,
  STATUS_FILTERS,
  type RequestLogFilters,
  initialPeriod,
} from '../domain';
import {
  useOrganizations,
  useOrganizationScope,
  useRequestLogSummary,
  type RequestLogScope,
} from '../hooks';
import {
  ObservabilityLayout,
  OrganizationPicker,
  PageTitle,
  PeriodPicker,
  RecordedNotice,
} from '../components/Bits';
import { RequestOverview, Totals } from './RequestOverview';
import { Calls } from './Calls';
import { RequestDetailPanel } from './RequestDetailPanel';
import { t } from '@octap/shared/i18n';

function Filters({
  value,
  onChange,
}: {
  value: RequestLogFilters;
  onChange: (filters: RequestLogFilters) => void;
}) {
  const [route, setRoute] = useState(value.route);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <Select
          label={t('observability.requestLogPage.status')}
          className="flex-1"
          value={value.status}
          options={STATUS_FILTERS}
          onChange={(status) => onChange({ ...value, status })}
        />
        <Select
          label={t('observability.requestLogPage.method')}
          className="flex-1"
          value={value.method}
          options={[
            { value: '', label: t('observability.requestLogPage.any') },
            ...METHODS.map((method) => ({ value: method, label: method })),
          ]}
          onChange={(method) => onChange({ ...value, method })}
        />
      </div>
      <Select<RequestLogCategory | ''>
        label={t('observability.requestLogPage.area')}
        value={value.category}
        options={[
          { value: '', label: t('observability.requestLogPage.everyArea') },
          ...(Object.keys(CATEGORY_LABELS) as RequestLogCategory[]).map((category) => ({
            value: category,
            label: CATEGORY_LABELS[category],
          })),
        ]}
        onChange={(category) => onChange({ ...value, category })}
      />
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onChange({ ...value, route });
        }}
      >
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-xs font-medium opacity-70">
            {t('observability.requestLogPage.route')}
          </span>
          <input
            className="input input-sm w-full font-mono"
            placeholder="/v1/credits/earn"
            value={route}
            onChange={(event) => setRoute(event.target.value)}
          />
        </label>
        <Button type="submit" className="btn-sm btn-soft">
          {t('observability.requestLogPage.filter')}
        </Button>
      </form>
      {JSON.stringify(value) !== JSON.stringify(NO_REQUEST_FILTERS) && (
        <Button
          className="btn-sm btn-ghost btn-block"
          onClick={() => {
            setRoute('');
            onChange(NO_REQUEST_FILTERS);
          }}
        >
          {t('observability.requestLogPage.clearFilters')}
        </Button>
      )}
    </div>
  );
}

/**
 * The request log (OCT-345 part 3): API calls across organizations, or one, with grouped errors
 * and a summary to spot an integration in trouble. Keys show by name and prefix only. Calls are
 * kept 30 days.
 */
export function RequestLogPage() {
  const [organizationId, setOrganizationId] = useOrganizationScope();
  const organizations = useOrganizations();
  const [choice, setChoice] = useState(() =>
    initialPeriod(REQUEST_LOG_PERIODS.presets, REQUEST_LOG_PERIODS.initial),
  );
  const [filters, setFilters] = useState<RequestLogFilters>(NO_REQUEST_FILTERS);
  const [live, setLive] = useState(false);
  // In the link, so an audit entry can open its call here.
  const { opened, open: setOpened, close } = useOpenedCall();
  const scope: RequestLogScope = { organizationId, period: choice.period, filters };
  const name = organizations.data?.find((org) => org.id === organizationId)?.name;
  // The same read as the overview's: one request, shared through the query cache.
  const summary = useRequestLogSummary(scope);

  return (
    <ObservabilityLayout
      controls={
        <>
          <OrganizationPicker value={organizationId} onChange={setOrganizationId} />
          <PeriodPicker
            presets={REQUEST_LOG_PERIODS.presets}
            maxDays={REQUEST_LOG_PERIODS.maxDays}
            value={choice}
            onChange={setChoice}
          />
          <Filters value={filters} onChange={setFilters} />
        </>
      }
      figures={
        summary.data && !summary.isPlaceholderData ? (
          <Totals totals={summary.data.totals} />
        ) : undefined
      }
    >
      <PageTitle
        title={
          name
            ? t('observability.requestLogPage.requestLogName', {
                name: name,
              })
            : t('observability.requestLogPage.requestLog')
        }
        description={t('observability.requestLogPage.apiCallsFromEveryIntegrationTo')}
      />

      {organizationId && (
        <RecordedNotice>
          {t('observability.requestLogPage.reading')}{' '}
          {name ?? t('observability.requestLogPage.thisOrganization')}
          {t('observability.requestLogPage.sRequestLogIsRecordedIn')}{' '}
          <code>{t('observability.requestLogPage.platformRequestLogRead')}</code>
          {t('observability.requestLogPage.soTheySeeThatOctapLooked')}
        </RecordedNotice>
      )}

      <RequestOverview scope={scope} onOpen={setOpened} onOrganization={setOrganizationId} />
      <Calls scope={scope} live={live} onLive={setLive} onOpen={setOpened} />
      <RequestDetailPanel requestId={opened} onClose={close} />
    </ObservabilityLayout>
  );
}
