import { useState } from 'react';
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
import { RequestDetailPanel } from './RequestDetailPanel';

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
        aria-label="Route"
        className="input input-sm min-w-0 flex-1 font-mono"
        placeholder="/v1/credits/earn"
        value={route}
        onChange={(event) => setRoute(event.target.value)}
      />
      <Button type="submit" className="btn-sm btn-soft">
        Filter
      </Button>
    </form>
  );
}

const METHOD_OPTIONS = [
  { value: '', label: 'Any method' },
  ...METHODS.map((method) => ({ value: method, label: method })),
];
const AREA_OPTIONS = [
  { value: '' as const, label: 'Every area' },
  ...(Object.keys(CATEGORY_LABELS) as RequestLogCategory[]).map((category) => ({
    value: category,
    label: CATEGORY_LABELS[category],
  })),
];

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
  const set = (patch: Partial<RequestLogFilters>) => setFilters((now) => ({ ...now, ...patch }));
  const resetPeriod = () =>
    setChoice(initialPeriod(REQUEST_LOG_PERIODS.presets, REQUEST_LOG_PERIODS.initial));
  const [live, setLive] = useState(false);
  // In the link, so an audit entry can open its call here.
  const { opened, open: setOpened, close } = useOpenedCall();
  const scope: RequestLogScope = { organizationId, period: choice.period, filters };
  const name = organizations.data?.find((org) => org.id === organizationId)?.name;
  // The same read as the overview's: one request, shared through the query cache.
  const summary = useRequestLogSummary(scope);

  return (
    <ObservabilityLayout
      filterBar={
        <FilterDrawer
          chips={[
            ...(organizationId
              ? [
                  {
                    id: 'organization',
                    label: name ?? 'One organization',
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
            <FilterColumn title="Scope">
              <OrganizationPicker value={organizationId} onChange={setOrganizationId} />
              <PeriodPicker
                presets={REQUEST_LOG_PERIODS.presets}
                maxDays={REQUEST_LOG_PERIODS.maxDays}
                value={choice}
                onChange={setChoice}
              />
            </FilterColumn>
            <FilterStack>
              <FilterColumn title="Status">
                <FilterRadios
                  options={STATUS_FILTERS}
                  value={filters.status}
                  onChange={(status) => set({ status })}
                />
              </FilterColumn>
              <FilterColumn title="Method">
                <FilterRadios
                  options={METHOD_OPTIONS}
                  value={filters.method}
                  onChange={(method) => set({ method })}
                />
              </FilterColumn>
            </FilterStack>
            <FilterStack>
              <FilterColumn title="Area">
                <FilterRadios
                  options={AREA_OPTIONS}
                  value={filters.category}
                  onChange={(category) => set({ category })}
                />
              </FilterColumn>
              <FilterColumn title="Route">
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
        title={name ? `Request log: ${name}` : 'Request log'}
        description="API calls from every integration, to spot one in trouble. Kept 30 days."
      />

      {organizationId && (
        <RecordedNotice>
          Reading {name ?? 'this organization'}'s request log is recorded in its audit log as{' '}
          <code>platform.request_log.read</code>, so they see that OctaP looked. A live tail is
          recorded once, when it opens.
        </RecordedNotice>
      )}

      <RequestOverview scope={scope} onOpen={setOpened} onOrganization={setOrganizationId} />
      <Calls scope={scope} live={live} onLive={setLive} onOpen={setOpened} />
      <RequestDetailPanel requestId={opened} onClose={close} />
    </ObservabilityLayout>
  );
}
