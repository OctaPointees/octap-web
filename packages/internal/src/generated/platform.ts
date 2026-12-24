import type { OctapResponse } from '../types.js';
import { ApiGroup } from '../lib/api-group.js';
import type { HttpClient } from '../lib/http.js';
import type * as OpenApi from './openapi.js';

/** OpenAPI endpoint methods for the platform API group. */
export class PlatformApi extends ApiGroup {
  constructor(http: HttpClient) {
    super(http);
  }
  /** Sends a GET request to /v1/platform/health. */
  report(): Promise<OctapResponse<OpenApi.PlatformHealthReportResponse>> {
    return this.request<OpenApi.PlatformHealthReportResponse>({
      method: 'get',
      url: `/v1/platform/health`,
    });
  }
  /** Sends a GET request to /v1/platform/license-plans. */
  listLicensePlans(): Promise<OctapResponse<OpenApi.PlatformLicensePlansListResponse>> {
    return this.request<OpenApi.PlatformLicensePlansListResponse>({
      method: 'get',
      url: `/v1/platform/license-plans`,
    });
  }
  /** Sends a POST request to /v1/platform/license-plans. */
  createLicensePlans(
    input: OpenApi.PlatformLicensePlansCreateInput,
  ): Promise<OctapResponse<OpenApi.LicensePlanDto>> {
    return this.request<OpenApi.LicensePlanDto>({
      method: 'post',
      url: `/v1/platform/license-plans`,
      data: input,
    });
  }
  /** Sends a PATCH request to /v1/platform/license-plans/{id}. */
  updateLicensePlans(input: {
    id: string;
    body: OpenApi.PlatformLicensePlansUpdateInput;
  }): Promise<OctapResponse<OpenApi.LicensePlanDto>> {
    return this.request<OpenApi.LicensePlanDto>({
      method: 'patch',
      url: `/v1/platform/license-plans/${encodeURIComponent(input.id)}`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/platform/licenses. */
  listLicenses(input: {
    state?: 'ACTIVE' | 'EXPIRED' | 'GRACE' | 'NONE';
    tier?: 'ENTERPRISE' | 'GROWTH' | 'STARTER' | 'TRIAL';
    expiresWithinDays?: number;
    minUsagePercent?: number;
    sort?: 'daysLeft' | 'usage';
    limit?: number;
    offset?: number;
  }): Promise<OctapResponse<OpenApi.PlatformLicensesListResponse>> {
    return this.request<OpenApi.PlatformLicensesListResponse>({
      method: 'get',
      url: `/v1/platform/licenses`,
      params: {
        state: input.state,
        tier: input.tier,
        expiresWithinDays: input.expiresWithinDays,
        minUsagePercent: input.minUsagePercent,
        sort: input.sort,
        limit: input.limit,
        offset: input.offset,
      },
    });
  }
  /** Sends a GET request to /v1/platform/license-orders. */
  listPending(input: {
    organizationId?: string;
  }): Promise<OctapResponse<OpenApi.PlatformLicenseOrdersListPendingResponse>> {
    return this.request<OpenApi.PlatformLicenseOrdersListPendingResponse>({
      method: 'get',
      url: `/v1/platform/license-orders`,
      params: {
        organizationId: input.organizationId,
      },
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/license. */
  readOrganizationLicense(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.PlatformOrganizationLicenseReadResponse>> {
    return this.request<OpenApi.PlatformOrganizationLicenseReadResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/license`,
    });
  }
  /** Sends a POST request to /v1/platform/organizations/{organizationId}/license. */
  renew(input: {
    organizationId: string;
    body: OpenApi.PlatformOrganizationLicenseRenewInput;
  }): Promise<OctapResponse<OpenApi.PlatformOrganizationLicenseRenewResponse>> {
    return this.request<OpenApi.PlatformOrganizationLicenseRenewResponse>({
      method: 'post',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/license`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/license/history. */
  history(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.PlatformOrganizationLicenseHistoryResponse>> {
    return this.request<OpenApi.PlatformOrganizationLicenseHistoryResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/license/history`,
    });
  }
  /** Sends a GET request to /v1/platform/payment-transfers. */
  listPaymentTransfers(input: {
    status?: 'ALL' | 'IGNORED' | 'MATCHED' | 'RECEIVED' | 'REFUNDED' | 'UNMATCHED';
    cursor?: string;
    limit?: number;
  }): Promise<OctapResponse<OpenApi.PlatformPaymentTransfersListResponse>> {
    return this.request<OpenApi.PlatformPaymentTransfersListResponse>({
      method: 'get',
      url: `/v1/platform/payment-transfers`,
      params: {
        status: input.status,
        cursor: input.cursor,
        limit: input.limit,
      },
    });
  }
  /** Sends a GET request to /v1/platform/payment-transfers/{transferId}. */
  get(input: {
    transferId: string;
  }): Promise<OctapResponse<OpenApi.PlatformPaymentTransfersGetResponse>> {
    return this.request<OpenApi.PlatformPaymentTransfersGetResponse>({
      method: 'get',
      url: `/v1/platform/payment-transfers/${encodeURIComponent(input.transferId)}`,
    });
  }
  /** Sends a POST request to /v1/platform/payment-transfers/{transferId}/pay. */
  pay(input: {
    transferId: string;
    body: OpenApi.PlatformPaymentTransfersPayInput;
  }): Promise<OctapResponse<OpenApi.PlatformPaymentTransfersPayResponse>> {
    return this.request<OpenApi.PlatformPaymentTransfersPayResponse>({
      method: 'post',
      url: `/v1/platform/payment-transfers/${encodeURIComponent(input.transferId)}/pay`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/platform/payment-transfers/{transferId}/refund. */
  refund(input: {
    transferId: string;
    body: OpenApi.PlatformPaymentTransfersRefundInput;
  }): Promise<OctapResponse<OpenApi.PlatformPaymentTransfersRefundResponse>> {
    return this.request<OpenApi.PlatformPaymentTransfersRefundResponse>({
      method: 'post',
      url: `/v1/platform/payment-transfers/${encodeURIComponent(input.transferId)}/refund`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/platform/payment-transfers/{transferId}/ignore. */
  ignore(input: {
    transferId: string;
    body: OpenApi.PlatformPaymentTransfersIgnoreInput;
  }): Promise<OctapResponse<OpenApi.PlatformPaymentTransfersIgnoreResponse>> {
    return this.request<OpenApi.PlatformPaymentTransfersIgnoreResponse>({
      method: 'post',
      url: `/v1/platform/payment-transfers/${encodeURIComponent(input.transferId)}/ignore`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/platform/organizations. */
  listOrganizations(input: {
    limit?: number;
    cursor?: string;
    status?: 'ACTIVE' | 'ARCHIVED' | 'PENDING_APPROVAL' | 'SUSPENDED';
    q?: string;
  }): Promise<OctapResponse<OpenApi.PlatformOrganizationsListResponse>> {
    return this.request<OpenApi.PlatformOrganizationsListResponse>({
      method: 'get',
      url: `/v1/platform/organizations`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        status: input.status,
        q: input.q,
      },
    });
  }
  /** Sends a POST request to /v1/platform/organizations. */
  createOrganizations(
    input: OpenApi.PlatformOrganizationsCreateInput,
  ): Promise<OctapResponse<OpenApi.PlatformOrganizationsCreateResponse>> {
    return this.request<OpenApi.PlatformOrganizationsCreateResponse>({
      method: 'post',
      url: `/v1/platform/organizations`,
      data: input,
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{id}. */
  detailOrganizations(input: {
    id: string;
  }): Promise<OctapResponse<OpenApi.PlatformOrganizationsDetailResponse>> {
    return this.request<OpenApi.PlatformOrganizationsDetailResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.id)}`,
    });
  }
  /** Sends a GET request to /v1/platform/owner-candidates. */
  owners(input: {
    q?: string;
  }): Promise<OctapResponse<OpenApi.PlatformOrganizationsOwnersResponse>> {
    return this.request<OpenApi.PlatformOrganizationsOwnersResponse>({
      method: 'get',
      url: `/v1/platform/owner-candidates`,
      params: {
        q: input.q,
      },
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/budget. */
  readIssuanceBudget(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.PlatformIssuanceBudgetReadResponse>> {
    return this.request<OpenApi.PlatformIssuanceBudgetReadResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/budget`,
    });
  }
  /** Sends a GET request to /v1/platform/change-requests. */
  listChangeRequests(input: {
    limit?: number;
    cursor?: string;
    status?: 'APPROVED' | 'CANCELLED' | 'PENDING' | 'REJECTED';
    organizationId?: string;
  }): Promise<OctapResponse<OpenApi.PlatformChangeRequestsListResponse>> {
    return this.request<OpenApi.PlatformChangeRequestsListResponse>({
      method: 'get',
      url: `/v1/platform/change-requests`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        status: input.status,
        organizationId: input.organizationId,
      },
    });
  }
  /** Sends a POST request to /v1/platform/organizations/{organizationId}/change-requests. */
  propose(input: {
    organizationId: string;
    body: OpenApi.PlatformChangeRequestsProposeInput;
  }): Promise<OctapResponse<OpenApi.PlatformChangeRequestsProposeResponse>> {
    return this.request<OpenApi.PlatformChangeRequestsProposeResponse>({
      method: 'post',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/change-requests`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/suspension-impact. */
  suspensionImpact(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.PlatformChangeRequestsSuspensionImpactResponse>> {
    return this.request<OpenApi.PlatformChangeRequestsSuspensionImpactResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/suspension-impact`,
    });
  }
  /** Sends a POST request to /v1/platform/organizations/{organizationId}/suspend. */
  suspend(input: {
    organizationId: string;
    body: OpenApi.PlatformChangeRequestsSuspendInput;
  }): Promise<OctapResponse<OpenApi.PlatformChangeRequestsSuspendResponse>> {
    return this.request<OpenApi.PlatformChangeRequestsSuspendResponse>({
      method: 'post',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/suspend`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/platform/organizations/{organizationId}/suspension/cancel. */
  cancelSuspension(input: {
    organizationId: string;
    body: OpenApi.PlatformChangeRequestsCancelSuspensionInput;
  }): Promise<OctapResponse<OpenApi.PlatformChangeRequestsCancelSuspensionResponse>> {
    return this.request<OpenApi.PlatformChangeRequestsCancelSuspensionResponse>({
      method: 'post',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/suspension/cancel`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/platform/organizations/{organizationId}/reinstate. */
  reinstate(input: {
    organizationId: string;
    body: OpenApi.PlatformChangeRequestsReinstateInput;
  }): Promise<OctapResponse<OpenApi.PlatformChangeRequestsReinstateResponse>> {
    return this.request<OpenApi.PlatformChangeRequestsReinstateResponse>({
      method: 'post',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/reinstate`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/platform/change-requests/{id}/approve. */
  approve(input: {
    id: string;
    body: OpenApi.PlatformChangeRequestsApproveInput;
  }): Promise<OctapResponse<OpenApi.PlatformChangeRequestsApproveResponse>> {
    return this.request<OpenApi.PlatformChangeRequestsApproveResponse>({
      method: 'post',
      url: `/v1/platform/change-requests/${encodeURIComponent(input.id)}/approve`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/platform/change-requests/{id}/reject. */
  reject(input: {
    id: string;
    body: OpenApi.PlatformChangeRequestsRejectInput;
  }): Promise<OctapResponse<OpenApi.PlatformChangeRequestsRejectResponse>> {
    return this.request<OpenApi.PlatformChangeRequestsRejectResponse>({
      method: 'post',
      url: `/v1/platform/change-requests/${encodeURIComponent(input.id)}/reject`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/program. */
  program(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.PlatformLedgerProgramResponse>> {
    return this.request<OpenApi.PlatformLedgerProgramResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/program`,
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/trace. */
  trace(input: {
    organizationId: string;
    key: string;
  }): Promise<OctapResponse<OpenApi.PlatformTraceTraceResponse>> {
    return this.request<OpenApi.PlatformTraceTraceResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/trace`,
      params: {
        key: input.key,
      },
    });
  }
  /** Sends a GET request to /v1/platform/analytics/summary. */
  platformSummary(input: {
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.PlatformObservabilityPlatformSummaryResponse>> {
    return this.request<OpenApi.PlatformObservabilityPlatformSummaryResponse>({
      method: 'get',
      url: `/v1/platform/analytics/summary`,
      params: {
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/platform/analytics/organizations. */
  organizationFigures(input: {
    page?: number;
    limit?: number;
    sort?: 'activeMembers' | 'earned' | 'enrolledMembers' | 'name' | 'redeemed';
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.PlatformObservabilityOrganizationFiguresResponse>> {
    return this.request<OpenApi.PlatformObservabilityOrganizationFiguresResponse>({
      method: 'get',
      url: `/v1/platform/analytics/organizations`,
      params: {
        page: input.page,
        limit: input.limit,
        sort: input.sort,
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/analytics/summary. */
  organizationSummary(input: {
    organizationId: string;
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.PlatformObservabilityOrganizationSummaryResponse>> {
    return this.request<OpenApi.PlatformObservabilityOrganizationSummaryResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/analytics/summary`,
      params: {
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/platform/audit-log. */
  platformAuditLog(input: {
    limit?: number;
    cursor?: string;
    from?: string;
    to?: string;
    actorType?: 'CREDENTIAL' | 'MEMBER' | 'SYSTEM' | 'USER';
    actorId?: string;
    action?: string;
    targetType?: string;
    targetId?: string;
  }): Promise<OctapResponse<OpenApi.PlatformObservabilityPlatformAuditLogResponse>> {
    return this.request<OpenApi.PlatformObservabilityPlatformAuditLogResponse>({
      method: 'get',
      url: `/v1/platform/audit-log`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        from: input.from,
        to: input.to,
        actorType: input.actorType,
        actorId: input.actorId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
      },
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/audit-log. */
  organizationAuditLog(input: {
    organizationId: string;
    limit?: number;
    cursor?: string;
    from?: string;
    to?: string;
    actorType?: 'CREDENTIAL' | 'MEMBER' | 'SYSTEM' | 'USER';
    actorId?: string;
    action?: string;
    targetType?: string;
    targetId?: string;
  }): Promise<OctapResponse<OpenApi.PlatformObservabilityOrganizationAuditLogResponse>> {
    return this.request<OpenApi.PlatformObservabilityOrganizationAuditLogResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/audit-log`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        from: input.from,
        to: input.to,
        actorType: input.actorType,
        actorId: input.actorId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
      },
    });
  }
  /** Sends a GET request to /v1/platform/request-logs. */
  requestLogList(input: {
    organizationId?: string;
    page?: number;
    limit?: number;
    from?: string;
    to?: string;
    credentialId?: string;
    environment?: 'LIVE' | 'SANDBOX';
    category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
    method?: string;
    status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
    route?: string;
  }): Promise<OctapResponse<OpenApi.PlatformObservabilityRequestLogListResponse>> {
    return this.request<OpenApi.PlatformObservabilityRequestLogListResponse>({
      method: 'get',
      url: `/v1/platform/request-logs`,
      params: {
        organizationId: input.organizationId,
        page: input.page,
        limit: input.limit,
        from: input.from,
        to: input.to,
        credentialId: input.credentialId,
        environment: input.environment,
        category: input.category,
        method: input.method,
        status: input.status,
        route: input.route,
      },
    });
  }
  /** Sends a GET request to /v1/platform/request-logs/summary. */
  requestLogSummary(input: {
    organizationId?: string;
    from?: string;
    to?: string;
    credentialId?: string;
    environment?: 'LIVE' | 'SANDBOX';
    category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
    method?: string;
    status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
    route?: string;
  }): Promise<OctapResponse<OpenApi.PlatformObservabilityRequestLogSummaryResponse>> {
    return this.request<OpenApi.PlatformObservabilityRequestLogSummaryResponse>({
      method: 'get',
      url: `/v1/platform/request-logs/summary`,
      params: {
        organizationId: input.organizationId,
        from: input.from,
        to: input.to,
        credentialId: input.credentialId,
        environment: input.environment,
        category: input.category,
        method: input.method,
        status: input.status,
        route: input.route,
      },
    });
  }
  /** Sends a GET request to /v1/platform/request-logs/timeseries. */
  requestLogTimeseries(input: {
    organizationId?: string;
    interval?: '15m' | '1d' | '1h' | '1m' | '5m';
    from?: string;
    to?: string;
    credentialId?: string;
    environment?: 'LIVE' | 'SANDBOX';
    category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
    method?: string;
    status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
    route?: string;
  }): Promise<OctapResponse<OpenApi.PlatformObservabilityRequestLogTimeseriesResponse>> {
    return this.request<OpenApi.PlatformObservabilityRequestLogTimeseriesResponse>({
      method: 'get',
      url: `/v1/platform/request-logs/timeseries`,
      params: {
        organizationId: input.organizationId,
        interval: input.interval,
        from: input.from,
        to: input.to,
        credentialId: input.credentialId,
        environment: input.environment,
        category: input.category,
        method: input.method,
        status: input.status,
        route: input.route,
      },
    });
  }
  /** Sends a GET request to /v1/platform/request-logs/errors. */
  requestLogErrors(input: {
    organizationId?: string;
    from?: string;
    to?: string;
    credentialId?: string;
    environment?: 'LIVE' | 'SANDBOX';
    category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
    method?: string;
    status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
    route?: string;
  }): Promise<OctapResponse<OpenApi.PlatformObservabilityRequestLogErrorsResponse>> {
    return this.request<OpenApi.PlatformObservabilityRequestLogErrorsResponse>({
      method: 'get',
      url: `/v1/platform/request-logs/errors`,
      params: {
        organizationId: input.organizationId,
        from: input.from,
        to: input.to,
        credentialId: input.credentialId,
        environment: input.environment,
        category: input.category,
        method: input.method,
        status: input.status,
        route: input.route,
      },
    });
  }
  /** Sends a GET request to /v1/platform/request-logs/tail. */
  requestLogTail(input: {
    organizationId?: string;
    cursor?: string;
    environment?: 'LIVE' | 'SANDBOX';
    method?: string;
    status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
    credentialId?: string;
    category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
    route?: string;
  }): Promise<OctapResponse<OpenApi.PlatformObservabilityRequestLogTailResponse>> {
    return this.request<OpenApi.PlatformObservabilityRequestLogTailResponse>({
      method: 'get',
      url: `/v1/platform/request-logs/tail`,
      params: {
        organizationId: input.organizationId,
        cursor: input.cursor,
        environment: input.environment,
        method: input.method,
        status: input.status,
        credentialId: input.credentialId,
        category: input.category,
        route: input.route,
      },
    });
  }
  /** Sends a GET request to /v1/platform/request-logs/{requestId}. */
  requestLog(input: {
    requestId: string;
  }): Promise<OctapResponse<OpenApi.PlatformObservabilityRequestLogResponse>> {
    return this.request<OpenApi.PlatformObservabilityRequestLogResponse>({
      method: 'get',
      url: `/v1/platform/request-logs/${encodeURIComponent(input.requestId)}`,
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/members. */
  listMembers(input: {
    organizationId: string;
    limit?: number;
    cursor?: string;
    q?: string;
    status?: 'ACTIVE' | 'BLOCKED';
    levelId?: string;
  }): Promise<OctapResponse<OpenApi.PlatformMembersListResponse>> {
    return this.request<OpenApi.PlatformMembersListResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/members`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        q: input.q,
        status: input.status,
        levelId: input.levelId,
      },
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/members/{memberId}. */
  detailMembers(input: {
    organizationId: string;
    memberId: string;
  }): Promise<OctapResponse<OpenApi.PlatformMembersDetailResponse>> {
    return this.request<OpenApi.PlatformMembersDetailResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}`,
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/members/{memberId}/transactions. */
  transactions(input: {
    organizationId: string;
    memberId: string;
    limit?: number;
    cursor?: string;
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.PlatformMembersTransactionsResponse>> {
    return this.request<OpenApi.PlatformMembersTransactionsResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}/transactions`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/platform/people. */
  findPeople(input: {
    q: string;
  }): Promise<OctapResponse<OpenApi.PlatformPeopleFindPeopleResponse>> {
    return this.request<OpenApi.PlatformPeopleFindPeopleResponse>({
      method: 'get',
      url: `/v1/platform/people`,
      params: {
        q: input.q,
      },
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/api-credentials. */
  listApiCredentials(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.PlatformApiCredentialsListResponse>> {
    return this.request<OpenApi.PlatformApiCredentialsListResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/api-credentials`,
    });
  }
  /** Sends a POST request to /v1/platform/organizations/{organizationId}/api-credentials/{credentialId}/block. */
  block(input: {
    organizationId: string;
    credentialId: string;
    body: OpenApi.PlatformApiCredentialsBlockInput;
  }): Promise<OctapResponse<OpenApi.PlatformApiCredentialsBlockResponse>> {
    return this.request<OpenApi.PlatformApiCredentialsBlockResponse>({
      method: 'post',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/api-credentials/${encodeURIComponent(input.credentialId)}/block`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/platform/organizations/{organizationId}/api-credentials/{credentialId}/unblock. */
  unblock(input: {
    organizationId: string;
    credentialId: string;
    body: OpenApi.PlatformApiCredentialsUnblockInput;
  }): Promise<OctapResponse<OpenApi.PlatformApiCredentialsUnblockResponse>> {
    return this.request<OpenApi.PlatformApiCredentialsUnblockResponse>({
      method: 'post',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/api-credentials/${encodeURIComponent(input.credentialId)}/unblock`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/platform/organizations/{organizationId}/disputes. */
  listDisputes(input: {
    organizationId: string;
    status?: 'CLOSED' | 'OPEN';
  }): Promise<OctapResponse<OpenApi.PlatformDisputesListResponse>> {
    return this.request<OpenApi.PlatformDisputesListResponse>({
      method: 'get',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/disputes`,
      params: {
        status: input.status,
      },
    });
  }
  /** Sends a GET request to /v1/platform/test-messages/status. */
  testMessagesStatus(): Promise<
    OctapResponse<OpenApi.PlatformTestMessagesTestMessagesStatusResponse>
  > {
    return this.request<OpenApi.PlatformTestMessagesTestMessagesStatusResponse>({
      method: 'get',
      url: `/v1/platform/test-messages/status`,
    });
  }
  /** Sends a GET request to /v1/platform/test-messages. */
  listTestMessages(input: {
    channel?: 'EMAIL' | 'SMS';
    destination?: string;
    limit?: number;
    cursor?: string;
  }): Promise<OctapResponse<OpenApi.PlatformTestMessagesListResponse>> {
    return this.request<OpenApi.PlatformTestMessagesListResponse>({
      method: 'get',
      url: `/v1/platform/test-messages`,
      params: {
        channel: input.channel,
        destination: input.destination,
        limit: input.limit,
        cursor: input.cursor,
      },
    });
  }
  /** Sends a POST request to /v1/platform/test-messages. */
  sendTestCode(
    input: OpenApi.PlatformTestMessagesSendTestCodeInput,
  ): Promise<OctapResponse<OpenApi.PlatformTestMessagesSendTestCodeResponse>> {
    return this.request<OpenApi.PlatformTestMessagesSendTestCodeResponse>({
      method: 'post',
      url: `/v1/platform/test-messages`,
      data: input,
    });
  }
  /** Sends a POST request to /v1/platform/test-messages/verify. */
  verifyTestCode(
    input: OpenApi.PlatformTestMessagesVerifyTestCodeInput,
  ): Promise<OctapResponse<OpenApi.PlatformTestMessagesVerifyTestCodeResponse>> {
    return this.request<OpenApi.PlatformTestMessagesVerifyTestCodeResponse>({
      method: 'post',
      url: `/v1/platform/test-messages/verify`,
      data: input,
    });
  }
  /** Sends a GET request to /v1/platform/notifications/summary. */
  summary(): Promise<OctapResponse<OpenApi.PlatformNotificationsSummaryResponse>> {
    return this.request<OpenApi.PlatformNotificationsSummaryResponse>({
      method: 'get',
      url: `/v1/platform/notifications/summary`,
    });
  }
  /** Sends a GET request to /v1/platform/notifications/open-items. */
  openItems(input: {
    organizationId?: string;
  }): Promise<OctapResponse<OpenApi.PlatformNotificationsOpenItemsResponse>> {
    return this.request<OpenApi.PlatformNotificationsOpenItemsResponse>({
      method: 'get',
      url: `/v1/platform/notifications/open-items`,
      params: {
        organizationId: input.organizationId,
      },
    });
  }
  /** Sends a GET request to /v1/platform/notifications. */
  listNotifications(input: {
    organizationId?: string;
    severity?: 'ACTION' | 'INFO' | 'WARNING';
    beforeSequence?: number;
    limit?: number;
    earlier?: boolean;
  }): Promise<OctapResponse<OpenApi.PlatformNotificationsListResponse>> {
    return this.request<OpenApi.PlatformNotificationsListResponse>({
      method: 'get',
      url: `/v1/platform/notifications`,
      params: {
        organizationId: input.organizationId,
        severity: input.severity,
        beforeSequence: input.beforeSequence,
        limit: input.limit,
        earlier: input.earlier,
      },
    });
  }
  /** Sends a POST request to /v1/platform/notifications/read. */
  markRead(
    input: OpenApi.PlatformNotificationsMarkReadInput,
  ): Promise<OctapResponse<OpenApi.PlatformNotificationsMarkReadResponse>> {
    return this.request<OpenApi.PlatformNotificationsMarkReadResponse>({
      method: 'post',
      url: `/v1/platform/notifications/read`,
      data: input,
    });
  }
  /** Sends a POST request to /v1/platform/announcements. */
  sendAnnouncement(
    input: OpenApi.PlatformAnnouncementsSendAnnouncementInput,
  ): Promise<OctapResponse<OpenApi.PlatformAnnouncementsSendAnnouncementResponse>> {
    return this.request<OpenApi.PlatformAnnouncementsSendAnnouncementResponse>({
      method: 'post',
      url: `/v1/platform/announcements`,
      data: input,
    });
  }
  /** Sends a GET request to /v1/platform/announcements. */
  listAnnouncements(input: {
    cursor?: string;
    limit?: number;
  }): Promise<OctapResponse<OpenApi.PlatformAnnouncementsListResponse>> {
    return this.request<OpenApi.PlatformAnnouncementsListResponse>({
      method: 'get',
      url: `/v1/platform/announcements`,
      params: {
        cursor: input.cursor,
        limit: input.limit,
      },
    });
  }
  /** Sends a GET request to /v1/platform/organization-requests. */
  listOrganizationRequests(input: {
    applicant?: string;
  }): Promise<OctapResponse<OpenApi.PlatformOrganizationRequestsListResponse>> {
    return this.request<OpenApi.PlatformOrganizationRequestsListResponse>({
      method: 'get',
      url: `/v1/platform/organization-requests`,
      params: {
        applicant: input.applicant,
      },
    });
  }
  /** Sends a POST request to /v1/platform/organization-requests/{id}/approve. */
  approveOrganizationRequests(input: {
    id: string;
    body: OpenApi.PlatformOrganizationRequestsApproveInput;
  }): Promise<OctapResponse<OpenApi.PlatformOrganizationRequestsApproveResponse>> {
    return this.request<OpenApi.PlatformOrganizationRequestsApproveResponse>({
      method: 'post',
      url: `/v1/platform/organization-requests/${encodeURIComponent(input.id)}/approve`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/platform/organization-requests/{id}/reject. */
  rejectOrganizationRequests(input: {
    id: string;
    body: OpenApi.PlatformOrganizationRequestsRejectInput;
  }): Promise<OctapResponse<OpenApi.PlatformOrganizationRequestsRejectResponse>> {
    return this.request<OpenApi.PlatformOrganizationRequestsRejectResponse>({
      method: 'post',
      url: `/v1/platform/organization-requests/${encodeURIComponent(input.id)}/reject`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/platform/verifications. */
  listVerifications(): Promise<OctapResponse<OpenApi.PlatformVerificationsListResponse>> {
    return this.request<OpenApi.PlatformVerificationsListResponse>({
      method: 'get',
      url: `/v1/platform/verifications`,
    });
  }
  /** Sends a GET request to /v1/platform/verifications/{organizationId}. */
  detailVerifications(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.PlatformVerificationsDetailResponse>> {
    return this.request<OpenApi.PlatformVerificationsDetailResponse>({
      method: 'get',
      url: `/v1/platform/verifications/${encodeURIComponent(input.organizationId)}`,
    });
  }
  /** Sends a GET request to /v1/platform/verifications/{organizationId}/national-id. */
  nationalId(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.PlatformVerificationsNationalIdResponse>> {
    return this.request<OpenApi.PlatformVerificationsNationalIdResponse>({
      method: 'get',
      url: `/v1/platform/verifications/${encodeURIComponent(input.organizationId)}/national-id`,
    });
  }
  /** Sends a GET request to /v1/platform/verifications/{organizationId}/photos/{name}. */
  photo(input: { organizationId: string; name: string }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'get',
      url: `/v1/platform/verifications/${encodeURIComponent(input.organizationId)}/photos/${encodeURIComponent(input.name)}`,
    });
  }
  /** Sends a GET request to /v1/platform/verifications/{organizationId}/certificate. */
  certificate(input: { organizationId: string }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'get',
      url: `/v1/platform/verifications/${encodeURIComponent(input.organizationId)}/certificate`,
    });
  }
  /** Sends a GET request to /v1/platform/verifications/{organizationId}/papers/{name}. */
  paper(input: { organizationId: string; name: string }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'get',
      url: `/v1/platform/verifications/${encodeURIComponent(input.organizationId)}/papers/${encodeURIComponent(input.name)}`,
    });
  }
  /** Sends a POST request to /v1/platform/verifications/{organizationId}/approve. */
  approveVerifications(input: {
    organizationId: string;
    body: OpenApi.PlatformVerificationsApproveInput;
  }): Promise<OctapResponse<OpenApi.PlatformVerificationsApproveResponse>> {
    return this.request<OpenApi.PlatformVerificationsApproveResponse>({
      method: 'post',
      url: `/v1/platform/verifications/${encodeURIComponent(input.organizationId)}/approve`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/platform/verifications/{organizationId}/reject. */
  rejectVerifications(input: {
    organizationId: string;
    body: OpenApi.PlatformVerificationsRejectInput;
  }): Promise<OctapResponse<OpenApi.PlatformVerificationsRejectResponse>> {
    return this.request<OpenApi.PlatformVerificationsRejectResponse>({
      method: 'post',
      url: `/v1/platform/verifications/${encodeURIComponent(input.organizationId)}/reject`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/platform/change-requests/{requestId}/documents/{documentId}. */
  founderChangeDocument(input: {
    requestId: string;
    documentId: string;
  }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'get',
      url: `/v1/platform/change-requests/${encodeURIComponent(input.requestId)}/documents/${encodeURIComponent(input.documentId)}`,
    });
  }
  /** Sends a GET request to /v1/platform/onboarding/metrics. */
  metrics(input: {
    days?: number;
  }): Promise<OctapResponse<OpenApi.PlatformOnboardingMetricsResponse>> {
    return this.request<OpenApi.PlatformOnboardingMetricsResponse>({
      method: 'get',
      url: `/v1/platform/onboarding/metrics`,
      params: {
        days: input.days,
      },
    });
  }
  /** Sends a GET request to /v1/platform/users. */
  find(input: {
    email: string;
  }): Promise<OctapResponse<OpenApi.PlatformAccountLimitsFindResponse>> {
    return this.request<OpenApi.PlatformAccountLimitsFindResponse>({
      method: 'get',
      url: `/v1/platform/users`,
      params: {
        email: input.email,
      },
    });
  }
  /** Sends a PUT request to /v1/platform/users/{userId}/organization-limit. */
  setLimit(input: {
    userId: string;
    body: OpenApi.PlatformAccountLimitsSetLimitInput;
  }): Promise<OctapResponse<OpenApi.PlatformAccountLimitsSetLimitResponse>> {
    return this.request<OpenApi.PlatformAccountLimitsSetLimitResponse>({
      method: 'put',
      url: `/v1/platform/users/${encodeURIComponent(input.userId)}/organization-limit`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/platform/identity-access. */
  identityAccess(input: {
    days?: number;
  }): Promise<OctapResponse<OpenApi.PlatformIdentityAccessIdentityAccessResponse>> {
    return this.request<OpenApi.PlatformIdentityAccessIdentityAccessResponse>({
      method: 'get',
      url: `/v1/platform/identity-access`,
      params: {
        days: input.days,
      },
    });
  }
  /** Sends a POST request to /v1/platform/identity-alerts/{alertId}/resolve. */
  resolveIdentityAlert(input: {
    alertId: string;
    body: OpenApi.PlatformIdentityAccessResolveIdentityAlertInput;
  }): Promise<OctapResponse<OpenApi.PlatformIdentityAccessResolveIdentityAlertResponse>> {
    return this.request<OpenApi.PlatformIdentityAccessResolveIdentityAlertResponse>({
      method: 'post',
      url: `/v1/platform/identity-alerts/${encodeURIComponent(input.alertId)}/resolve`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/platform/organizations/{organizationId}/owner. */
  bootstrap(input: {
    organizationId: string;
    body: OpenApi.PlatformOrganizationOwnersBootstrapInput;
  }): Promise<OctapResponse<OpenApi.PlatformOrganizationOwnersBootstrapResponse>> {
    return this.request<OpenApi.PlatformOrganizationOwnersBootstrapResponse>({
      method: 'post',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/owner`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/platform/organizations/{organizationId}/register. */
  fillFromRegister(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.PlatformOrganizationOwnersFillFromRegisterResponse>> {
    return this.request<OpenApi.PlatformOrganizationOwnersFillFromRegisterResponse>({
      method: 'post',
      url: `/v1/platform/organizations/${encodeURIComponent(input.organizationId)}/register`,
    });
  }
}
