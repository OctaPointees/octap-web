import type {
  RequestLogDetail,
  RequestLogEntry,
  RequestLogErrorGroup,
  RequestLogInterval,
  RequestLogBucket,
  RequestLogStats,
  RequestLogCategory,
  RequestLogCredentialRef,
} from '@octap/internal-sdk';

/** A window as Core takes it: `from` included, `to` excluded, both ISO timestamps. */
export interface RequestLogPeriod {
  from: string;
  to: string;
}

/** The query every read but the tail takes: the window and the filters, empty ones left out. */
export type RequestLogQuery = RequestLogPeriod & {
  status?: string;
  method?: string;
  route?: string;
  category?: RequestLogCategory;
  credentialId?: string;
  environment?: 'LIVE' | 'SANDBOX';
};

export type RequestLogTailQuery = Omit<RequestLogQuery, 'from' | 'to'> & { cursor?: string };

/** What both answers share; the platform's adds the busiest organizations. */
export interface RequestLogSummaryBase {
  from: string;
  to: string;
  totals: RequestLogStats;
  byCategory: Array<RequestLogStats & { category: RequestLogCategory }>;
  byRoute: Array<RequestLogStats & { method: string; route: string }>;
  byCredential: Array<RequestLogStats & { credential: RequestLogCredentialRef }>;
}

export interface RequestLogTimeseries {
  from: string;
  to: string;
  interval: RequestLogInterval;
  buckets: RequestLogBucket[];
}

/**
 * The shapes one source answers in: the console's as they are, the platform's with the organization
 * that made each call.
 */
export interface RequestLogShapes {
  entry: RequestLogEntry;
  summary: RequestLogSummaryBase;
  errorGroup: RequestLogErrorGroup;
  detail: RequestLogDetail;
}

/**
 * Where a portal reads the request log: the console for one organization, or the platform across
 * them. Each read resolves with Core's answer or throws its error. `key` names the source in the
 * query cache, so two sources never share an answer.
 */
export interface RequestLogSource<T extends RequestLogShapes = RequestLogShapes> {
  key: readonly unknown[];
  list(
    query: RequestLogQuery & { page: number; limit: number },
  ): Promise<{ items: T['entry'][]; page: number; limit: number; total: number }>;
  summary(query: RequestLogQuery): Promise<T['summary']>;
  timeseries(query: RequestLogQuery): Promise<RequestLogTimeseries>;
  errors(query: RequestLogQuery): Promise<T['errorGroup'][]>;
  detail(requestId: string): Promise<T['detail']>;
  tail(query: RequestLogTailQuery): Promise<{ items: T['entry'][]; cursor: string }>;
}
