/**
 * The API request log (Core's OCT-298), as both portals read it: an organization's Owner and
 * Developers on the console routes, a System Admin on the platform routes. The two answer in the
 * same shape, the platform's adding which organization made each call. Labels, filters and pure
 * rules here; no React.
 */
import { OctapError, type LatencyPercentiles, type RequestLogCategory } from '@octap/internal-sdk';
import { t } from '../i18n';

/** Calls are kept this long, so no window reaches further back. */
export const REQUEST_LOG_RETENTION_DAYS = 30;

export const CATEGORY_LABELS: Record<RequestLogCategory, string> = {
  get credits() {
    return t('request-log.model.points');
  },
  get vouchers() {
    return t('request-log.model.vouchers');
  },
  get organizations() {
    return t('request-log.model.organizations');
  },

  get 'refund-policy'() {
    return t('request-log.model.refundPolicy');
  },
  get webhooks() {
    return t('request-log.model.webhooks');
  },
  get other() {
    return t('request-log.model.other');
  },
};

export const STATUS_FILTERS = [
  {
    value: '',
    get label() {
      return t('request-log.model.everyStatus');
    },
  },
  {
    value: 'succeeded',
    get label() {
      return t('request-log.model.succeeded');
    },
  },
  {
    value: 'failed',
    get label() {
      return t('request-log.model.failed');
    },
  },
  { value: '4xx', label: '4xx' },
  { value: '5xx', label: '5xx' },
] as const;

export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

export const statusTone = (status: number) =>
  status >= 500 ? 'badge-error' : status >= 400 ? 'badge-warning' : 'badge-success';

/** At or above this error rate an organization or key is worth a look. */
export const ERROR_RATE_WATCH = 0.05;

/** Core's error rate is a fraction: 0.0123 is "1.2%", 0.05 is "5%". */
export const fmtRate = (rate: number) => `${Number((rate * 100).toFixed(rate >= 0.1 ? 0 : 1))}%`;

export const fmtLatency = (ms: number | null) =>
  ms === null ? '—' : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;

/** "p50 42 ms · p95 180 ms". */
export const fmtPercentiles = ({ p50, p95 }: LatencyPercentiles) =>
  `p50 ${fmtLatency(p50)} · p95 ${fmtLatency(p95)}`;

/** The filters a request-log view shares between its list, summary, chart, errors and tail. */
export interface RequestLogFilters {
  status: string;
  method: string;
  route: string;
  category: RequestLogCategory | '';
  /** One API key, by its id. */
  credentialId: string;
  /** Calls made with live keys or with sandbox keys. */
  environment: 'LIVE' | 'SANDBOX' | '';
}

export const NO_REQUEST_FILTERS: RequestLogFilters = {
  status: '',
  method: '',
  route: '',
  category: '',
  credentialId: '',
  environment: '',
};

export const hasRequestFilters = (filters: RequestLogFilters) =>
  (Object.keys(NO_REQUEST_FILTERS) as (keyof RequestLogFilters)[]).some(
    (key) => filters[key].trim() !== '',
  );

/** The filters as Core takes them: empty ones left out. */
export function requestLogParams(filters: RequestLogFilters) {
  return {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.method ? { method: filters.method } : {}),
    ...(filters.route.trim() ? { route: filters.route.trim() } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.credentialId ? { credentialId: filters.credentialId } : {}),
    ...(filters.environment ? { environment: filters.environment } : {}),
  };
}

/** Core refused the read: the reader lost access to it. */
export const isForbidden = (error: unknown) =>
  error instanceof OctapError && (error.status === 401 || error.status === 403);

/** Core doesn't know the id: a call past its 30 days, or another organization's. */
export const isNotFound = (error: unknown) => error instanceof OctapError && error.status === 404;

/** The `?` parameters the console's request log keeps its filters in. */
export const REQUEST_LOG_PARAMS = [
  'status',
  'method',
  'route',
  'category',
  'credentialId',
  'environment',
] as const satisfies readonly (keyof RequestLogFilters)[];

/**
 * The filters a link asks for. The environment and method read in any case
 * (`?environment=sandbox`); a value the page doesn't offer is ignored rather than sent to Core.
 */
export function readRequestLogFilters(
  values: Partial<Record<keyof RequestLogFilters, string>>,
): RequestLogFilters {
  const environment = values.environment?.toUpperCase();
  const method = values.method?.toUpperCase() ?? '';
  const status = values.status ?? '';
  const category = values.category ?? '';
  return {
    status: STATUS_FILTERS.some((option) => option.value === status) ? status : '',
    method: (METHODS as readonly string[]).includes(method) ? method : '',
    route: values.route ?? '',
    category: Object.hasOwn(CATEGORY_LABELS, category) ? (category as RequestLogCategory) : '',
    credentialId: values.credentialId ?? '',
    environment: environment === 'LIVE' || environment === 'SANDBOX' ? environment : '',
  };
}

/** The filters as `?` parameters; the environment in lower case, as links write it. */
export const requestLogSearchValues = (
  filters: RequestLogFilters,
): Record<keyof RequestLogFilters, string> => ({
  ...filters,
  environment: filters.environment.toLowerCase(),
});
