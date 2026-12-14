import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import type { RequestLogCategory } from '@octap/internal-sdk';
import { Button } from '@octap/shared/components';
import { useOpenedCall } from '@octap/shared/request-log';
import {
  FilterColumn,
  FilterColumns,
  FilterDrawer,
  FilterRadios,
  FilterStack,
} from '@/components/shared/FilterDrawer';
import {
  CATEGORY_LABELS,
  METHODS,
  NO_REQUEST_FILTERS,
  REQUEST_LOG_PERIODS,
  STATUS_FILTERS,
  type PeriodChoice,
  type RequestLogFilters,
  initialPeriod,
  periodLabel,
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
import { t } from '@octap/shared/i18n';

/** The exact route to match, applied with Enter or Filter. Remounted when the filter changes. */
function RouteField({ value, onApply }: { value: string; onApply: (route: string) => void }) {
  const [route, setRoute] = useState(value);
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(route.trim());
      }}
    >
      <input
        aria-label={t('observability.requestLogPage.route')}
        className="input input-sm min-w-0 flex-1 font-mono"
        placeholder="/v1/credits/earn"
        value={route}
        onChange={(event) => setRoute(event.target.value)}
      />
      <Button type="submit" className="btn-sm btn-soft">
        {t('observability.requestLogPage.filter')}
      </Button>
    </form>
  );
}

const METHOD_OPTIONS = [
  {
    value: '',
    get label() {
      return t('observability.requestLogPage.anyMethod');
    },
  },
  ...METHODS.map((method) => ({ value: method, label: method })),
];
const AREA_OPTIONS = [
  {
    value: '' as const,
    get label() {
      return t('observability.requestLogPage.everyArea');
    },
  },
  ...(Object.keys(CATEGORY_LABELS) as RequestLogCategory[]).map((category) => ({
    value: category,
    label: CATEGORY_LABELS[category],
  })),
];

const startingPeriod = () =>
  initialPeriod(REQUEST_LOG_PERIODS.presets, REQUEST_LOG_PERIODS.initial);

/**
 * The period, filters and live switch, kept while the app is open: a call opens on its own page,
 * and Back to the log finds them as they were. A preset ("last 24 hours") runs up to now again.
 */
const kept: { choice?: PeriodChoice; filters: RequestLogFilters; live: boolean } = {
  filters: NO_REQUEST_FILTERS,
  live: false,
};
/** Keeps part of it, returning what was kept, so a setter can pass it on. */
function keep<K extends keyof typeof kept>(key: K, value: (typeof kept)[K]) {
  kept[key] = value;
  return value;
}
const keptPeriod = ({ choice } = kept) =>
  !choice
    ? startingPeriod()
    : REQUEST_LOG_PERIODS.presets.some((preset) => preset.value === choice.preset)
      ? initialPeriod(REQUEST_LOG_PERIODS.presets, choice.preset)
      : choice;

/**
 * The request log (OCT-345 part 3): API calls across organizations, or one, with grouped errors
 * and a summary to spot an integration in trouble. Keys show by name and prefix only. Calls are
 * kept 30 days.
 */
export function RequestLogPage() {
  const [organizationId, setOrganizationId] = useOrganizationScope();
  const organizations = useOrganizations();
  const [choice, keepChoice] = useState(() => keptPeriod());
  const [filters, keepFilters] = useState<RequestLogFilters>(() => kept.filters);
  const [live, keepLive] = useState(() => kept.live);
  // Each change is also kept for Back from a call's page (see `kept`).
  const setChoice = (next: PeriodChoice) => keepChoice(keep('choice', next)!);
  const setFilters = (next: RequestLogFilters) => keepFilters(keep('filters', next));
  const setLive = (next: boolean) => keepLive(keep('live', next));
  const set = (patch: Partial<RequestLogFilters>) => setFilters({ ...filters, ...patch });
  const resetPeriod = () => setChoice(startingPeriod());
  // In the link, so an audit entry can open its call here.
  // A call opens on its own page, the filters coming along for Back. An old `?request=` link
  // (from the audit log) lands there too.
  const { opened } = useOpenedCall();
  const navigate = useNavigate();
  const { search } = useLocation();
  const setOpened = (requestId: string) =>
    navigate({ pathname: `/observability/requests/${encodeURIComponent(requestId)}`, search });
  const scope: RequestLogScope = { organizationId, period: choice.period, filters };
  const name = organizations.data?.find((org) => org.id === organizationId)?.name;
  // The same read as the overview's: one request, shared through the query cache.
  const summary = useRequestLogSummary(scope);

  if (opened) {
    const rest = new URLSearchParams(search);
    rest.delete('request');
    const left = rest.toString();
    return (
      <Navigate
        to={{
          pathname: `/observability/requests/${encodeURIComponent(opened)}`,
          search: left ? `?${left}` : '',
        }}
        replace
      />
    );
  }

  return (
    <ObservabilityLayout
      filterBar={
        <FilterDrawer
          chips={[
            ...(organizationId
              ? [
                  {
                    id: 'organization',
                    label: name ?? t('observability.requestLogPage.oneOrganization'),
                    onRemove: () => setOrganizationId(null),
                  },
                ]
              : []),
            {
              id: 'period',
              label: periodLabel(choice, REQUEST_LOG_PERIODS.presets),
              onRemove: choice.preset === REQUEST_LOG_PERIODS.initial ? undefined : resetPeriod,
            },
            ...(filters.status
              ? [
                  {
                    id: 'status',
                    label: STATUS_FILTERS.find((s) => s.value === filters.status)?.label ?? '',
                    onRemove: () => set({ status: '' }),
                  },
                ]
              : []),
            ...(filters.method
              ? [{ id: 'method', label: filters.method, onRemove: () => set({ method: '' }) }]
              : []),
            ...(filters.category
              ? [
                  {
                    id: 'area',
                    label: CATEGORY_LABELS[filters.category],
                    onRemove: () => set({ category: '' }),
                  },
                ]
              : []),
            ...(filters.route
              ? [{ id: 'route', label: filters.route, onRemove: () => set({ route: '' }) }]
              : []),
          ]}
          onClear={() => {
            setOrganizationId(null);
            resetPeriod();
            setFilters(NO_REQUEST_FILTERS);
          }}
        >
          <FilterColumns className="md:grid-cols-[1.3fr_1fr_1fr]">
            <FilterColumn title={t('observability.requestLogPage.scope')}>
              <OrganizationPicker value={organizationId} onChange={setOrganizationId} />
              <PeriodPicker
                presets={REQUEST_LOG_PERIODS.presets}
                maxDays={REQUEST_LOG_PERIODS.maxDays}
                value={choice}
                onChange={setChoice}
              />
            </FilterColumn>
            <FilterStack>
              <FilterColumn title={t('observability.requestLogPage.status')}>
                <FilterRadios
                  options={STATUS_FILTERS}
                  value={filters.status}
                  onChange={(status) => set({ status })}
                />
              </FilterColumn>
              <FilterColumn title={t('observability.requestLogPage.method')}>
                <FilterRadios
                  options={METHOD_OPTIONS}
                  value={filters.method}
                  onChange={(method) => set({ method })}
                />
              </FilterColumn>
            </FilterStack>
            <FilterStack>
              <FilterColumn title={t('observability.requestLogPage.area')}>
                <FilterRadios
                  options={AREA_OPTIONS}
                  value={filters.category}
                  onChange={(category) => set({ category })}
                />
              </FilterColumn>
              <FilterColumn title={t('observability.requestLogPage.route')}>
                <RouteField
                  key={filters.route}
                  value={filters.route}
                  onApply={(route) => set({ route })}
                />
              </FilterColumn>
            </FilterStack>
          </FilterColumns>
        </FilterDrawer>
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
            ? t('observability.requestLogPage.requestLogName2', {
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
    </ObservabilityLayout>
  );
}
