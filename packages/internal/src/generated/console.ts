import type { OctapResponse } from '../types.js';
import { ApiGroup } from '../lib/api-group.js';
import type { HttpClient } from '../lib/http.js';
import type * as OpenApi from './openapi.js';

/** OpenAPI endpoint methods for the console API group. */
export class ConsoleApi extends ApiGroup {
  constructor(http: HttpClient) {
    super(http);
  }
  /** Sends a GET request to /v1/console/mcp/token. */
  token(): Promise<OctapResponse<OpenApi.ConsoleMcpTokenTokenResponse>> {
    return this.request<OpenApi.ConsoleMcpTokenTokenResponse>({
      method: 'get',
      url: `/v1/console/mcp/token`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/mcp/confirmations. */
  prepare(input: {
    organizationId: string;
    body: OpenApi.ConsoleMcpConfirmationsPrepareInput;
  }): Promise<OctapResponse<OpenApi.ConsoleMcpConfirmationsPrepareResponse>> {
    return this.request<OpenApi.ConsoleMcpConfirmationsPrepareResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/mcp/confirmations`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/mcp/confirmations/{confirmationId}. */
  readMcpConfirmations(input: {
    confirmationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMcpConfirmationsReadResponse>> {
    return this.request<OpenApi.ConsoleMcpConfirmationsReadResponse>({
      method: 'get',
      url: `/v1/console/organizations/{organizationId}/mcp/confirmations/${encodeURIComponent(input.confirmationId)}`,
    });
  }
  /** Sends a GET request to /v1/console/mcp/connections. */
  listMcpConnections(input: {
    organizationId?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMcpConnectionsListResponse>> {
    return this.request<OpenApi.ConsoleMcpConnectionsListResponse>({
      method: 'get',
      url: `/v1/console/mcp/connections`,
      params: {
        organizationId: input.organizationId,
      },
    });
  }
  /** Sends a DELETE request to /v1/console/mcp/connections. */
  signOutAll(): Promise<OctapResponse<OpenApi.ConsoleMcpConnectionsSignOutAllResponse>> {
    return this.request<OpenApi.ConsoleMcpConnectionsSignOutAllResponse>({
      method: 'delete',
      url: `/v1/console/mcp/connections`,
    });
  }
  /** Sends a DELETE request to /v1/console/mcp/connections/{connectionId}. */
  signOut(input: {
    connectionId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMcpConnectionsSignOutResponse>> {
    return this.request<OpenApi.ConsoleMcpConnectionsSignOutResponse>({
      method: 'delete',
      url: `/v1/console/mcp/connections/${encodeURIComponent(input.connectionId)}`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/assistant/confirmations/{confirmationId}. */
  confirmation(input: {
    organizationId: string;
    confirmationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAssistantConfirmationResponse>> {
    return this.request<OpenApi.ConsoleAssistantConfirmationResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/assistant/confirmations/${encodeURIComponent(input.confirmationId)}`,
    });
  }
  /** Sends a DELETE request to /v1/console/organizations/{organizationId}/assistant/confirmations/{confirmationId}. */
  cancelConfirmation(input: {
    organizationId: string;
    confirmationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAssistantCancelConfirmationResponse>> {
    return this.request<OpenApi.ConsoleAssistantCancelConfirmationResponse>({
      method: 'delete',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/assistant/confirmations/${encodeURIComponent(input.confirmationId)}`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/assistant/messages. */
  message(input: {
    organizationId: string;
    body: OpenApi.ConsoleAssistantMessageInput;
  }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/assistant/messages`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/license. */
  readLicense(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleLicenseReadResponse>> {
    return this.request<OpenApi.ConsoleLicenseReadResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/license`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/license/orders. */
  place(input: {
    organizationId: string;
    body: OpenApi.ConsoleLicenseOrdersPlaceInput;
  }): Promise<OctapResponse<OpenApi.ConsoleLicenseOrdersPlaceResponse>> {
    return this.request<OpenApi.ConsoleLicenseOrdersPlaceResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/license/orders`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/license/orders. */
  listLicenseOrders(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleLicenseOrdersListResponse>> {
    return this.request<OpenApi.ConsoleLicenseOrdersListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/license/orders`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/license/orders/{orderId}. */
  get(input: {
    organizationId: string;
    orderId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleLicenseOrdersGetResponse>> {
    return this.request<OpenApi.ConsoleLicenseOrdersGetResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/license/orders/${encodeURIComponent(input.orderId)}`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/license/orders/{orderId}/cancel. */
  cancel(input: {
    organizationId: string;
    orderId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleLicenseOrdersCancelResponse>> {
    return this.request<OpenApi.ConsoleLicenseOrdersCancelResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/license/orders/${encodeURIComponent(input.orderId)}/cancel`,
    });
  }
  /** Sends a GET request to /v1/console/license-plans. */
  listLicensePlans(): Promise<OctapResponse<OpenApi.ConsoleLicensePlansListResponse>> {
    return this.request<OpenApi.ConsoleLicensePlansListResponse>({
      method: 'get',
      url: `/v1/console/license-plans`,
    });
  }
  /** Sends a GET request to /v1/console/organization-slugs/check. */
  checkSlug(input: {
    slug?: string;
    name?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationSlugsCheckSlugResponse>> {
    return this.request<OpenApi.ConsoleOrganizationSlugsCheckSlugResponse>({
      method: 'get',
      url: `/v1/console/organization-slugs/check`,
      params: {
        slug: input.slug,
        name: input.name,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/budget. */
  readIssuanceBudget(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleIssuanceBudgetReadResponse>> {
    return this.request<OpenApi.ConsoleIssuanceBudgetReadResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/budget`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/budget/alerts. */
  readAlerts(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleIssuanceBudgetReadAlertsResponse>> {
    return this.request<OpenApi.ConsoleIssuanceBudgetReadAlertsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/budget/alerts`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/budget/alerts. */
  updateAlerts(input: {
    organizationId: string;
    body: OpenApi.ConsoleIssuanceBudgetUpdateAlertsInput;
  }): Promise<OctapResponse<OpenApi.ConsoleIssuanceBudgetUpdateAlertsResponse>> {
    return this.request<OpenApi.ConsoleIssuanceBudgetUpdateAlertsResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/budget/alerts`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/change-requests. */
  propose(input: {
    organizationId: string;
    body: OpenApi.ConsoleChangeRequestsProposeInput;
  }): Promise<OctapResponse<OpenApi.ConsoleChangeRequestsProposeResponse>> {
    return this.request<OpenApi.ConsoleChangeRequestsProposeResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/change-requests`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/change-requests. */
  listChangeRequests(input: {
    organizationId: string;
    limit?: number;
    cursor?: string;
    status?: 'APPROVED' | 'CANCELLED' | 'PENDING' | 'REJECTED';
    requestType?:
      | 'BUDGET_TOP_UP'
      | 'DEACTIVATE'
      | 'PROGRAM_CAP_CHANGE'
      | 'PROVISION_PROGRAM'
      | 'REINSTATE'
      | 'SUSPEND'
      | 'TRANSFER_OWNERSHIP'
      | 'UPDATE_EARN_RATE'
      | 'UPDATE_IDENTITY'
      | 'UPDATE_NOTICE_PERIOD'
      | 'UPDATE_POINT_EXPIRY'
      | 'UPDATE_POINT_VALUE'
      | 'UPDATE_PROFILE';
  }): Promise<OctapResponse<OpenApi.ConsoleChangeRequestsListResponse>> {
    return this.request<OpenApi.ConsoleChangeRequestsListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/change-requests`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        status: input.status,
        requestType: input.requestType,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/closure. */
  closure(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleClosureClosureResponse>> {
    return this.request<OpenApi.ConsoleClosureClosureResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/closure`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/closure/cancel. */
  cancelClosure(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleClosureCancelClosureResponse>> {
    return this.request<OpenApi.ConsoleClosureCancelClosureResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/closure/cancel`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/verification-code. */
  sendEmailCode(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleEmailCodeSendEmailCodeResponse>> {
    return this.request<OpenApi.ConsoleEmailCodeSendEmailCodeResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/verification-code`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/verification. */
  verifyEmailCode(input: {
    organizationId: string;
    body: OpenApi.ConsoleEmailCodeVerifyEmailCodeInput;
  }): Promise<OctapResponse<OpenApi.ConsoleEmailCodeVerifyEmailCodeResponse>> {
    return this.request<OpenApi.ConsoleEmailCodeVerifyEmailCodeResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/verification`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/verification. */
  verificationState(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOnboardingVerificationStateResponse>> {
    return this.request<OpenApi.ConsoleOnboardingVerificationStateResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/verification`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/members. */
  listMembers(input: {
    organizationId: string;
    limit?: number;
    cursor?: string;
    q?: string;
    status?: 'ACTIVE' | 'BLOCKED';
    levelId?: string;
  }): Promise<OctapResponse<OpenApi.MembersListResponse>> {
    return this.request<OpenApi.MembersListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/members`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        q: input.q,
        status: input.status,
        levelId: input.levelId,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/members/{memberId}. */
  detailMembers(input: {
    organizationId: string;
    memberId: string;
  }): Promise<OctapResponse<OpenApi.MembersDetailResponse>> {
    return this.request<OpenApi.MembersDetailResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}`,
    });
  }
  /** Sends a PATCH request to /v1/console/organizations/{organizationId}/members/{memberId}. */
  patch(input: {
    organizationId: string;
    memberId: string;
    body: OpenApi.MembersPatchInput;
  }): Promise<OctapResponse<OpenApi.MembersPatchResponse>> {
    return this.request<OpenApi.MembersPatchResponse>({
      method: 'patch',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/members/{memberId}/transactions. */
  transactions(input: {
    organizationId: string;
    memberId: string;
    limit?: number;
    cursor?: string;
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.MembersTransactionsResponse>> {
    return this.request<OpenApi.MembersTransactionsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}/transactions`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/members/{memberId}/vouchers. */
  vouchers(input: {
    organizationId: string;
    memberId: string;
  }): Promise<OctapResponse<OpenApi.MembersVouchersResponse>> {
    return this.request<OpenApi.MembersVouchersResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}/vouchers`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/membership. */
  membershipSettings(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMembershipMembershipSettingsResponse>> {
    return this.request<OpenApi.ConsoleMembershipMembershipSettingsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/membership`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/membership. */
  updateMembership(input: {
    organizationId: string;
    body: OpenApi.ConsoleMembershipUpdateMembershipInput;
  }): Promise<OctapResponse<OpenApi.ConsoleMembershipUpdateMembershipResponse>> {
    return this.request<OpenApi.ConsoleMembershipUpdateMembershipResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/membership`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/membership/templates. */
  membershipTemplates(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMembershipMembershipTemplatesResponse>> {
    return this.request<OpenApi.ConsoleMembershipMembershipTemplatesResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/membership/templates`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/membership/preview. */
  previewMembership(input: {
    organizationId: string;
    body: OpenApi.ConsoleMembershipPreviewMembershipInput;
  }): Promise<OctapResponse<OpenApi.ConsoleMembershipPreviewMembershipResponse>> {
    return this.request<OpenApi.ConsoleMembershipPreviewMembershipResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/membership/preview`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/members/{memberId}/level. */
  memberLevel(input: {
    organizationId: string;
    memberId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMembershipMemberLevelResponse>> {
    return this.request<OpenApi.ConsoleMembershipMemberLevelResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}/level`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/members/{memberId}/level. */
  setMemberLevel(input: {
    organizationId: string;
    memberId: string;
    body: OpenApi.ConsoleMembershipSetMemberLevelInput;
  }): Promise<OctapResponse<OpenApi.ConsoleMembershipSetMemberLevelResponse>> {
    return this.request<OpenApi.ConsoleMembershipSetMemberLevelResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}/level`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/members/{memberId}/level/history. */
  memberLevelHistory(input: {
    organizationId: string;
    memberId: string;
    limit?: number;
    cursor?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMembershipMemberLevelHistoryResponse>> {
    return this.request<OpenApi.ConsoleMembershipMemberLevelHistoryResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}/level/history`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
      },
    });
  }
  /** Sends a DELETE request to /v1/console/organizations/{organizationId}/members/{memberId}/level/manual. */
  removeManualLevel(input: {
    organizationId: string;
    memberId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMembershipRemoveManualLevelResponse>> {
    return this.request<OpenApi.ConsoleMembershipRemoveManualLevelResponse>({
      method: 'delete',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}/level/manual`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/transactions. */
  transactionsLedger(input: {
    organizationId: string;
    limit?: string;
    cursor?: string;
    type?: 'ADJUSTMENT' | 'EARN' | 'EXPIRY' | 'REDEEM' | 'REVERSAL' | 'TRANSFER';
    status?: 'AWAITING_BUDGET' | 'CONFIRMED' | 'FAILED' | 'PENDING' | 'REVERSED';
    memberId?: string;
    campaignId?: string;
    credentialId?: string;
    receiptReference?: string;
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleLedgerTransactionsResponse>> {
    return this.request<OpenApi.ConsoleLedgerTransactionsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/transactions`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        type: input.type,
        status: input.status,
        memberId: input.memberId,
        campaignId: input.campaignId,
        credentialId: input.credentialId,
        receiptReference: input.receiptReference,
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/transactions/{transactionId}. */
  transaction(input: {
    organizationId: string;
    transactionId: string;
  }): Promise<OctapResponse<OpenApi.LoyaltyTransactionDto>> {
    return this.request<OpenApi.LoyaltyTransactionDto>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/transactions/${encodeURIComponent(input.transactionId)}`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/transactions/{transactionId}/reverse. */
  reverse(input: {
    organizationId: string;
    transactionId: string;
    body: OpenApi.ConsoleLedgerReverseInput;
  }): Promise<OctapResponse<OpenApi.ConsoleLedgerReverseResponse>> {
    return this.request<OpenApi.ConsoleLedgerReverseResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/transactions/${encodeURIComponent(input.transactionId)}/reverse`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/program. */
  program(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleLedgerProgramResponse>> {
    return this.request<OpenApi.ConsoleLedgerProgramResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/program`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/program/rules. */
  programRulesRead(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleLedgerProgramRulesReadResponse>> {
    return this.request<OpenApi.ConsoleLedgerProgramRulesReadResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/program/rules`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/members/{memberId}/reconciliation. */
  reconciliation(input: {
    organizationId: string;
    memberId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleLedgerReconciliationResponse>> {
    return this.request<OpenApi.ConsoleLedgerReconciliationResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}/reconciliation`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/vouchers/{voucherId}/ledger. */
  voucherTerms(input: {
    organizationId: string;
    voucherId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleLedgerVoucherTermsResponse>> {
    return this.request<OpenApi.ConsoleLedgerVoucherTermsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers/${encodeURIComponent(input.voucherId)}/ledger`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/members/{memberId}/vouchers/{voucherOwnershipId}/ledger. */
  voucherOwnership(input: {
    organizationId: string;
    memberId: string;
    voucherOwnershipId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleLedgerVoucherOwnershipResponse>> {
    return this.request<OpenApi.ConsoleLedgerVoucherOwnershipResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/members/${encodeURIComponent(input.memberId)}/vouchers/${encodeURIComponent(input.voucherOwnershipId)}/ledger`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/audit-log. */
  listAuditLog(input: {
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
  }): Promise<OctapResponse<OpenApi.ConsoleAuditLogListResponse>> {
    return this.request<OpenApi.ConsoleAuditLogListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/audit-log`,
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
  /** Sends a GET request to /v1/console/organizations/{organizationId}/mcp-tool-calls. */
  listMcpToolCalls(input: {
    organizationId: string;
    limit?: number;
    cursor?: string;
    from?: string;
    to?: string;
    userId?: string;
    tool?: string;
    outcome?: 'DENIED' | 'ERROR' | 'SUCCESS';
  }): Promise<OctapResponse<OpenApi.ConsoleMcpToolCallsListResponse>> {
    return this.request<OpenApi.ConsoleMcpToolCallsListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/mcp-tool-calls`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        from: input.from,
        to: input.to,
        userId: input.userId,
        tool: input.tool,
        outcome: input.outcome,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/mcp-tool-calls/summary. */
  mcpToolCallSummary(input: {
    organizationId: string;
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMcpToolCallsMcpToolCallSummaryResponse>> {
    return this.request<OpenApi.ConsoleMcpToolCallsMcpToolCallSummaryResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/mcp-tool-calls/summary`,
      params: {
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/mcp-settings. */
  getMcpSettings(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMcpSettingsGetMcpSettingsResponse>> {
    return this.request<OpenApi.ConsoleMcpSettingsGetMcpSettingsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/mcp-settings`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/mcp-settings. */
  updateMcpSettings(input: {
    organizationId: string;
    body: OpenApi.ConsoleMcpSettingsUpdateMcpSettingsInput;
  }): Promise<OctapResponse<OpenApi.ConsoleMcpSettingsUpdateMcpSettingsResponse>> {
    return this.request<OpenApi.ConsoleMcpSettingsUpdateMcpSettingsResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/mcp-settings`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/mcp/connections. */
  listTeamMcpConnections(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMcpSettingsListTeamMcpConnectionsResponse>> {
    return this.request<OpenApi.ConsoleMcpSettingsListTeamMcpConnectionsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/mcp/connections`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/mcp/people. */
  listMcpPeople(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMcpSettingsListMcpPeopleResponse>> {
    return this.request<OpenApi.ConsoleMcpSettingsListMcpPeopleResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/mcp/people`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/mcp/people/{userId}. */
  setMcpPersonAccess(input: {
    organizationId: string;
    userId: string;
    body: OpenApi.ConsoleMcpSettingsSetMcpPersonAccessInput;
  }): Promise<OctapResponse<OpenApi.ConsoleMcpSettingsSetMcpPersonAccessResponse>> {
    return this.request<OpenApi.ConsoleMcpSettingsSetMcpPersonAccessResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/mcp/people/${encodeURIComponent(input.userId)}`,
      data: input.body,
    });
  }
  /** Sends a DELETE request to /v1/console/organizations/{organizationId}/mcp/connections/{connectionId}. */
  signOutTeamMcpConnection(input: {
    organizationId: string;
    connectionId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleMcpSettingsSignOutTeamMcpConnectionResponse>> {
    return this.request<OpenApi.ConsoleMcpSettingsSignOutTeamMcpConnectionResponse>({
      method: 'delete',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/mcp/connections/${encodeURIComponent(input.connectionId)}`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/assistant-usage. */
  assistantUsage(input: {
    organizationId: string;
    from?: string;
    to?: string;
    timeZone?: string;
    userId?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAssistantUsageAssistantUsageResponse>> {
    return this.request<OpenApi.ConsoleAssistantUsageAssistantUsageResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/assistant-usage`,
      params: {
        from: input.from,
        to: input.to,
        timeZone: input.timeZone,
        userId: input.userId,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/assistant/chats. */
  listChats(input: {
    organizationId: string;
    limit?: number;
    cursor?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAssistantChatsListChatsResponse>> {
    return this.request<OpenApi.ConsoleAssistantChatsListChatsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/assistant/chats`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/assistant/chats/{chatId}. */
  getChat(input: {
    organizationId: string;
    chatId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAssistantChatsGetChatResponse>> {
    return this.request<OpenApi.ConsoleAssistantChatsGetChatResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/assistant/chats/${encodeURIComponent(input.chatId)}`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/assistant/chats/{chatId}. */
  saveChatDetails(input: {
    organizationId: string;
    chatId: string;
    body: OpenApi.ConsoleAssistantChatsSaveChatDetailsInput;
  }): Promise<OctapResponse<OpenApi.ConsoleAssistantChatsSaveChatDetailsResponse>> {
    return this.request<OpenApi.ConsoleAssistantChatsSaveChatDetailsResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/assistant/chats/${encodeURIComponent(input.chatId)}`,
      data: input.body,
    });
  }
  /** Sends a DELETE request to /v1/console/organizations/{organizationId}/assistant/chats/{chatId}. */
  deleteChat(input: {
    organizationId: string;
    chatId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAssistantChatsDeleteChatResponse>> {
    return this.request<OpenApi.ConsoleAssistantChatsDeleteChatResponse>({
      method: 'delete',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/assistant/chats/${encodeURIComponent(input.chatId)}`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/assistant/chats/{chatId}/turns. */
  saveChatTurns(input: {
    organizationId: string;
    chatId: string;
    body: OpenApi.ConsoleAssistantChatsSaveChatTurnsInput;
  }): Promise<OctapResponse<OpenApi.ConsoleAssistantChatsSaveChatTurnsResponse>> {
    return this.request<OpenApi.ConsoleAssistantChatsSaveChatTurnsResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/assistant/chats/${encodeURIComponent(input.chatId)}/turns`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/evidence. */
  listEvidence(input: {
    organizationId: string;
    limit?: number;
    cursor?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleEvidenceListResponse>> {
    return this.request<OpenApi.ConsoleEvidenceListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/evidence`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/evidence/history. */
  fullHistory(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleEvidenceFullHistoryResponse>> {
    return this.request<OpenApi.ConsoleEvidenceFullHistoryResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/evidence/history`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/evidence/drive. */
  driveStatus(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleEvidenceDriveStatusResponse>> {
    return this.request<OpenApi.ConsoleEvidenceDriveStatusResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/evidence/drive`,
    });
  }
  /** Sends a DELETE request to /v1/console/organizations/{organizationId}/evidence/drive. */
  disconnectDrive(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleEvidenceDisconnectDriveResponse>> {
    return this.request<OpenApi.ConsoleEvidenceDisconnectDriveResponse>({
      method: 'delete',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/evidence/drive`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/evidence/drive/connect. */
  connectDrive(input: {
    organizationId: string;
    body: OpenApi.ConsoleEvidenceConnectDriveInput;
  }): Promise<OctapResponse<OpenApi.ConsoleEvidenceConnectDriveResponse>> {
    return this.request<OpenApi.ConsoleEvidenceConnectDriveResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/evidence/drive/connect`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/evidence/drive/picker. */
  drivePicker(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleEvidenceDrivePickerResponse>> {
    return this.request<OpenApi.ConsoleEvidenceDrivePickerResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/evidence/drive/picker`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/evidence/drive/folder. */
  chooseDriveFolder(input: {
    organizationId: string;
    body: OpenApi.ConsoleEvidenceChooseDriveFolderInput;
  }): Promise<OctapResponse<OpenApi.ConsoleEvidenceChooseDriveFolderResponse>> {
    return this.request<OpenApi.ConsoleEvidenceChooseDriveFolderResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/evidence/drive/folder`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/evidence/{periodId}. */
  detailEvidence(input: {
    organizationId: string;
    periodId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleEvidenceDetailResponse>> {
    return this.request<OpenApi.ConsoleEvidenceDetailResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/evidence/${encodeURIComponent(input.periodId)}`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/evidence/{periodId}/verification. */
  verification(input: {
    organizationId: string;
    periodId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleEvidenceVerificationResponse>> {
    return this.request<OpenApi.ConsoleEvidenceVerificationResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/evidence/${encodeURIComponent(input.periodId)}/verification`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/evidence/{periodId}/bundle. */
  bundle(input: {
    organizationId: string;
    periodId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleEvidenceBundleResponse>> {
    return this.request<OpenApi.ConsoleEvidenceBundleResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/evidence/${encodeURIComponent(input.periodId)}/bundle`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/vouchers. */
  listRewards(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleRewardsListResponse>> {
    return this.request<OpenApi.ConsoleRewardsListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/vouchers. */
  createRewards(input: {
    organizationId: string;
    body: OpenApi.ConsoleRewardsCreateInput;
  }): Promise<OctapResponse<OpenApi.VoucherDto>> {
    return this.request<OpenApi.VoucherDto>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/vouchers/{id}. */
  detailRewards(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.VoucherDto>> {
    return this.request<OpenApi.VoucherDto>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers/${encodeURIComponent(input.id)}`,
    });
  }
  /** Sends a PATCH request to /v1/console/organizations/{organizationId}/vouchers/{id}. */
  updateRewards(input: {
    organizationId: string;
    id: string;
    body: OpenApi.ConsoleRewardsUpdateInput;
  }): Promise<OctapResponse<OpenApi.VoucherDto>> {
    return this.request<OpenApi.VoucherDto>({
      method: 'patch',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers/${encodeURIComponent(input.id)}`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/vouchers/{id}/copies. */
  copies(input: {
    organizationId: string;
    id: string;
    status?: string;
    serial?: string;
    limit?: number;
    cursor?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleRewardsCopiesResponse>> {
    return this.request<OpenApi.ConsoleRewardsCopiesResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers/${encodeURIComponent(input.id)}/copies`,
      params: {
        status: input.status,
        serial: input.serial,
        limit: input.limit,
        cursor: input.cursor,
      },
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/vouchers/{id}/submit. */
  submit(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.VoucherDto>> {
    return this.request<OpenApi.VoucherDto>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers/${encodeURIComponent(input.id)}/submit`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/vouchers/{id}/withdraw. */
  withdraw(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.VoucherDto>> {
    return this.request<OpenApi.VoucherDto>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers/${encodeURIComponent(input.id)}/withdraw`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/vouchers/{id}/approve. */
  approve(input: {
    organizationId: string;
    id: string;
    body: OpenApi.ConsoleRewardsApproveInput;
  }): Promise<OctapResponse<OpenApi.VoucherDto>> {
    return this.request<OpenApi.VoucherDto>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers/${encodeURIComponent(input.id)}/approve`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/vouchers/{id}/reject. */
  reject(input: {
    organizationId: string;
    id: string;
    body: OpenApi.ConsoleRewardsRejectInput;
  }): Promise<OctapResponse<OpenApi.VoucherDto>> {
    return this.request<OpenApi.VoucherDto>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers/${encodeURIComponent(input.id)}/reject`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/vouchers/{id}/give. */
  give(input: {
    organizationId: string;
    id: string;
    body: OpenApi.ConsoleRewardsGiveInput;
  }): Promise<OctapResponse<OpenApi.ConsoleRewardsGiveResponse>> {
    return this.request<OpenApi.ConsoleRewardsGiveResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers/${encodeURIComponent(input.id)}/give`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/vouchers/{id}/end. */
  end(input: {
    organizationId: string;
    id: string;
    body: OpenApi.ConsoleRewardsEndInput;
  }): Promise<OctapResponse<OpenApi.ConsoleRewardsEndResponse>> {
    return this.request<OpenApi.ConsoleRewardsEndResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/vouchers/${encodeURIComponent(input.id)}/end`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/voucher-batches. */
  createVoucherBatches(input: {
    organizationId: string;
    body: OpenApi.ConsoleVoucherBatchesCreateInput;
  }): Promise<OctapResponse<OpenApi.ConsoleVoucherBatchesCreateResponse>> {
    return this.request<OpenApi.ConsoleVoucherBatchesCreateResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/voucher-batches`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/voucher-batches. */
  listVoucherBatches(input: {
    organizationId: string;
    includeArchived?: 'false' | 'true';
  }): Promise<OctapResponse<OpenApi.ConsoleVoucherBatchesListResponse>> {
    return this.request<OpenApi.ConsoleVoucherBatchesListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/voucher-batches`,
      params: {
        includeArchived: input.includeArchived,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/voucher-batches/{batchId}. */
  detailVoucherBatches(input: {
    organizationId: string;
    batchId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleVoucherBatchesDetailResponse>> {
    return this.request<OpenApi.ConsoleVoucherBatchesDetailResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/voucher-batches/${encodeURIComponent(input.batchId)}`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/voucher-batches/{batchId}/activate. */
  activate(input: {
    organizationId: string;
    batchId: string;
    body: OpenApi.ConsoleVoucherBatchesActivateInput;
  }): Promise<OctapResponse<OpenApi.ConsoleVoucherBatchesActivateResponse>> {
    return this.request<OpenApi.ConsoleVoucherBatchesActivateResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/voucher-batches/${encodeURIComponent(input.batchId)}/activate`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/voucher-batches/{batchId}/archive. */
  archive(input: {
    organizationId: string;
    batchId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleVoucherBatchesArchiveResponse>> {
    return this.request<OpenApi.ConsoleVoucherBatchesArchiveResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/voucher-batches/${encodeURIComponent(input.batchId)}/archive`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/voucher-batches/{batchId}/pause. */
  pause(input: {
    organizationId: string;
    batchId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleVoucherBatchesPauseResponse>> {
    return this.request<OpenApi.ConsoleVoucherBatchesPauseResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/voucher-batches/${encodeURIComponent(input.batchId)}/pause`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/voucher-batches/{batchId}/resume. */
  resume(input: {
    organizationId: string;
    batchId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleVoucherBatchesResumeResponse>> {
    return this.request<OpenApi.ConsoleVoucherBatchesResumeResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/voucher-batches/${encodeURIComponent(input.batchId)}/resume`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns. */
  createCampaigns(input: {
    organizationId: string;
    body: OpenApi.ConsoleCampaignsCreateInput;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsCreateResponse>> {
    return this.request<OpenApi.ConsoleCampaignsCreateResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/campaigns. */
  listCampaigns(input: {
    organizationId: string;
    includeArchived?: 'false' | 'true';
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsListResponse>> {
    return this.request<OpenApi.ConsoleCampaignsListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns`,
      params: {
        includeArchived: input.includeArchived,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}. */
  detailCampaigns(input: {
    organizationId: string;
    campaignId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsDetailResponse>> {
    return this.request<OpenApi.ConsoleCampaignsDetailResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}`,
    });
  }
  /** Sends a PATCH request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}. */
  updateCampaigns(input: {
    organizationId: string;
    campaignId: string;
    body: OpenApi.ConsoleCampaignsUpdateInput;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsUpdateResponse>> {
    return this.request<OpenApi.ConsoleCampaignsUpdateResponse>({
      method: 'patch',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}/vouchers/add. */
  addVouchers(input: {
    organizationId: string;
    campaignId: string;
    body: OpenApi.ConsoleCampaignsAddVouchersInput;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsAddVouchersResponse>> {
    return this.request<OpenApi.ConsoleCampaignsAddVouchersResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}/vouchers/add`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}/vouchers/remove. */
  removeVouchers(input: {
    organizationId: string;
    campaignId: string;
    body: OpenApi.ConsoleCampaignsRemoveVouchersInput;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsRemoveVouchersResponse>> {
    return this.request<OpenApi.ConsoleCampaignsRemoveVouchersResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}/vouchers/remove`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}/activate. */
  activateCampaigns(input: {
    organizationId: string;
    campaignId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsActivateResponse>> {
    return this.request<OpenApi.ConsoleCampaignsActivateResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}/activate`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}/pause. */
  pauseCampaigns(input: {
    organizationId: string;
    campaignId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsPauseResponse>> {
    return this.request<OpenApi.ConsoleCampaignsPauseResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}/pause`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}/resume. */
  resumeCampaigns(input: {
    organizationId: string;
    campaignId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsResumeResponse>> {
    return this.request<OpenApi.ConsoleCampaignsResumeResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}/resume`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}/end. */
  endCampaigns(input: {
    organizationId: string;
    campaignId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsEndResponse>> {
    return this.request<OpenApi.ConsoleCampaignsEndResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}/end`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}/archive. */
  archiveCampaigns(input: {
    organizationId: string;
    campaignId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsArchiveResponse>> {
    return this.request<OpenApi.ConsoleCampaignsArchiveResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}/archive`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}/vouchers/activate. */
  activateVouchers(input: {
    organizationId: string;
    campaignId: string;
    body: OpenApi.ConsoleCampaignsActivateVouchersInput;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsActivateVouchersResponse>> {
    return this.request<OpenApi.ConsoleCampaignsActivateVouchersResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}/vouchers/activate`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}/vouchers/pause. */
  pauseVouchers(input: {
    organizationId: string;
    campaignId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsPauseVouchersResponse>> {
    return this.request<OpenApi.ConsoleCampaignsPauseVouchersResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}/vouchers/pause`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}/vouchers/resume. */
  resumeVouchers(input: {
    organizationId: string;
    campaignId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsResumeVouchersResponse>> {
    return this.request<OpenApi.ConsoleCampaignsResumeVouchersResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}/vouchers/resume`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/campaigns/{campaignId}/vouchers/archive. */
  archiveVouchers(input: {
    organizationId: string;
    campaignId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleCampaignsArchiveVouchersResponse>> {
    return this.request<OpenApi.ConsoleCampaignsArchiveVouchersResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/campaigns/${encodeURIComponent(input.campaignId)}/vouchers/archive`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/refund-policy. */
  current(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleRefundPolicyCurrentResponse>> {
    return this.request<OpenApi.ConsoleRefundPolicyCurrentResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/refund-policy`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/refund-policy. */
  publish(input: {
    organizationId: string;
    body: OpenApi.ConsoleRefundPolicyPublishInput;
  }): Promise<OctapResponse<OpenApi.VoucherRefundPolicyDto>> {
    return this.request<OpenApi.VoucherRefundPolicyDto>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/refund-policy`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/refund-policy/history. */
  history(input: {
    organizationId: string;
    limit?: number;
    beforeVersion?: number;
  }): Promise<OctapResponse<OpenApi.ConsoleRefundPolicyHistoryResponse>> {
    return this.request<OpenApi.ConsoleRefundPolicyHistoryResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/refund-policy/history`,
      params: {
        limit: input.limit,
        beforeVersion: input.beforeVersion,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/webhooks/endpoints. */
  listEndpoints(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksListEndpointsResponse>> {
    return this.request<OpenApi.ConsoleWebhooksListEndpointsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/endpoints`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/webhooks/endpoints. */
  registerEndpoint(input: {
    organizationId: string;
    body: OpenApi.ConsoleWebhooksRegisterEndpointInput;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksRegisterEndpointResponse>> {
    return this.request<OpenApi.ConsoleWebhooksRegisterEndpointResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/endpoints`,
      data: input.body,
    });
  }
  /** Sends a PATCH request to /v1/console/organizations/{organizationId}/webhooks/endpoints/{id}. */
  updateEndpoint(input: {
    organizationId: string;
    id: string;
    body: OpenApi.ConsoleWebhooksUpdateEndpointInput;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksUpdateEndpointResponse>> {
    return this.request<OpenApi.ConsoleWebhooksUpdateEndpointResponse>({
      method: 'patch',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/endpoints/${encodeURIComponent(input.id)}`,
      data: input.body,
    });
  }
  /** Sends a DELETE request to /v1/console/organizations/{organizationId}/webhooks/endpoints/{id}. */
  deleteEndpoint(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksDeleteEndpointResponse>> {
    return this.request<OpenApi.ConsoleWebhooksDeleteEndpointResponse>({
      method: 'delete',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/endpoints/${encodeURIComponent(input.id)}`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/webhooks/endpoints/{id}/url. */
  changeEndpointUrl(input: {
    organizationId: string;
    id: string;
    body: OpenApi.ConsoleWebhooksChangeEndpointUrlInput;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksChangeEndpointUrlResponse>> {
    return this.request<OpenApi.ConsoleWebhooksChangeEndpointUrlResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/endpoints/${encodeURIComponent(input.id)}/url`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/webhooks/endpoints/{id}/replay. */
  replayDeliveries(input: {
    organizationId: string;
    id: string;
    body: OpenApi.ConsoleWebhooksReplayDeliveriesInput;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksReplayDeliveriesResponse>> {
    return this.request<OpenApi.ConsoleWebhooksReplayDeliveriesResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/endpoints/${encodeURIComponent(input.id)}/replay`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/webhooks/endpoints/{id}/disable. */
  disableEndpoint(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksDisableEndpointResponse>> {
    return this.request<OpenApi.ConsoleWebhooksDisableEndpointResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/endpoints/${encodeURIComponent(input.id)}/disable`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/webhooks/endpoints/{id}/enable. */
  enableEndpoint(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksEnableEndpointResponse>> {
    return this.request<OpenApi.ConsoleWebhooksEnableEndpointResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/endpoints/${encodeURIComponent(input.id)}/enable`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/webhooks/endpoints/{id}/rotate-secret. */
  rotateSecret(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksRotateSecretResponse>> {
    return this.request<OpenApi.ConsoleWebhooksRotateSecretResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/endpoints/${encodeURIComponent(input.id)}/rotate-secret`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/webhooks/endpoints/{id}/test. */
  sendTestEvent(input: {
    organizationId: string;
    id: string;
    body: OpenApi.ConsoleWebhooksSendTestEventInput;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksSendTestEventResponse>> {
    return this.request<OpenApi.ConsoleWebhooksSendTestEventResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/endpoints/${encodeURIComponent(input.id)}/test`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/webhooks/deliveries. */
  listDeliveries(input: {
    organizationId: string;
    endpointId?: string;
    eventType?: string;
    status?: string;
    limit?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksListDeliveriesResponse>> {
    return this.request<OpenApi.ConsoleWebhooksListDeliveriesResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/deliveries`,
      params: {
        endpointId: input.endpointId,
        eventType: input.eventType,
        status: input.status,
        limit: input.limit,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/webhooks/deliveries/{id}/attempts. */
  listAttempts(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.ConsoleWebhooksListAttemptsResponse>> {
    return this.request<OpenApi.ConsoleWebhooksListAttemptsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/deliveries/${encodeURIComponent(input.id)}/attempts`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/webhooks/deliveries/{id}/replay. */
  replayDelivery(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.WebhookDeliveryWithEvent>> {
    return this.request<OpenApi.WebhookDeliveryWithEvent>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/webhooks/deliveries/${encodeURIComponent(input.id)}/replay`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/events. */
  stream(input: { organizationId: string; lastEventID?: string }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/events`,
      headers: {
        ...(input.lastEventID !== undefined ? { 'Last-Event-ID': input.lastEventID } : {}),
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/api-credentials. */
  listApiCredentials(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleApiCredentialsListResponse>> {
    return this.request<OpenApi.ConsoleApiCredentialsListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/api-credentials`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/api-credentials. */
  issue(input: {
    organizationId: string;
    body: OpenApi.ConsoleApiCredentialsIssueInput;
  }): Promise<OctapResponse<OpenApi.ConsoleApiCredentialsIssueResponse>> {
    return this.request<OpenApi.ConsoleApiCredentialsIssueResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/api-credentials`,
      data: input.body,
    });
  }
  /** Sends a PATCH request to /v1/console/organizations/{organizationId}/api-credentials/{id}. */
  rename(input: {
    organizationId: string;
    id: string;
    body: OpenApi.ConsoleApiCredentialsRenameInput;
  }): Promise<OctapResponse<OpenApi.ConsoleApiCredentialsRenameResponse>> {
    return this.request<OpenApi.ConsoleApiCredentialsRenameResponse>({
      method: 'patch',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/api-credentials/${encodeURIComponent(input.id)}`,
      data: input.body,
    });
  }
  /** Sends a DELETE request to /v1/console/organizations/{organizationId}/api-credentials/{id}. */
  revoke(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.ConsoleApiCredentialsRevokeResponse>> {
    return this.request<OpenApi.ConsoleApiCredentialsRevokeResponse>({
      method: 'delete',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/api-credentials/${encodeURIComponent(input.id)}`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/sandbox/transactions. */
  transactionsSandbox(input: {
    organizationId: string;
    limit?: string;
    cursor?: string;
    type?: 'ADJUSTMENT' | 'EARN' | 'EXPIRY' | 'REDEEM' | 'REVERSAL' | 'TRANSFER';
    status?: 'AWAITING_BUDGET' | 'CONFIRMED' | 'FAILED' | 'PENDING' | 'REVERSED';
    memberId?: string;
    credentialId?: string;
    receiptReference?: string;
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleSandboxTransactionsResponse>> {
    return this.request<OpenApi.ConsoleSandboxTransactionsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/sandbox/transactions`,
      params: {
        limit: input.limit,
        cursor: input.cursor,
        type: input.type,
        status: input.status,
        memberId: input.memberId,
        credentialId: input.credentialId,
        receiptReference: input.receiptReference,
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/sandbox/members/{memberId}/balance. */
  balance(input: {
    organizationId: string;
    memberId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleSandboxBalanceResponse>> {
    return this.request<OpenApi.ConsoleSandboxBalanceResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/sandbox/members/${encodeURIComponent(input.memberId)}/balance`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/sandbox/members/{memberId}/earn. */
  earn(input: {
    organizationId: string;
    memberId: string;
    body: OpenApi.ConsoleSandboxEarnInput;
  }): Promise<OctapResponse<OpenApi.ConsoleSandboxEarnResponse>> {
    return this.request<OpenApi.ConsoleSandboxEarnResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/sandbox/members/${encodeURIComponent(input.memberId)}/earn`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/sandbox/members/{memberId}/redeem. */
  redeem(input: {
    organizationId: string;
    memberId: string;
    body: OpenApi.ConsoleSandboxRedeemInput;
  }): Promise<OctapResponse<OpenApi.ConsoleSandboxRedeemResponse>> {
    return this.request<OpenApi.ConsoleSandboxRedeemResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/sandbox/members/${encodeURIComponent(input.memberId)}/redeem`,
      data: input.body,
    });
  }
  /** Sends a DELETE request to /v1/console/organizations/{organizationId}/sandbox. */
  reset(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleSandboxResetResponse>> {
    return this.request<OpenApi.ConsoleSandboxResetResponse>({
      method: 'delete',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/sandbox`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/request-logs. */
  listRequestLogs(input: {
    organizationId: string;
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
  }): Promise<OctapResponse<OpenApi.ConsoleRequestLogsListResponse>> {
    return this.request<OpenApi.ConsoleRequestLogsListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/request-logs`,
      params: {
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
  /** Sends a GET request to /v1/console/organizations/{organizationId}/request-logs/summary. */
  summary(input: {
    organizationId: string;
    from?: string;
    to?: string;
    credentialId?: string;
    environment?: 'LIVE' | 'SANDBOX';
    category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
    method?: string;
    status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
    route?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleRequestLogsSummaryResponse>> {
    return this.request<OpenApi.ConsoleRequestLogsSummaryResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/request-logs/summary`,
      params: {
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
  /** Sends a GET request to /v1/console/organizations/{organizationId}/request-logs/timeseries. */
  timeseries(input: {
    organizationId: string;
    interval?: '15m' | '1d' | '1h' | '1m' | '5m';
    from?: string;
    to?: string;
    credentialId?: string;
    environment?: 'LIVE' | 'SANDBOX';
    category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
    method?: string;
    status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
    route?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleRequestLogsTimeseriesResponse>> {
    return this.request<OpenApi.ConsoleRequestLogsTimeseriesResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/request-logs/timeseries`,
      params: {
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
  /** Sends a GET request to /v1/console/organizations/{organizationId}/request-logs/errors. */
  errors(input: {
    organizationId: string;
    from?: string;
    to?: string;
    credentialId?: string;
    environment?: 'LIVE' | 'SANDBOX';
    category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
    method?: string;
    status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
    route?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleRequestLogsErrorsResponse>> {
    return this.request<OpenApi.ConsoleRequestLogsErrorsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/request-logs/errors`,
      params: {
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
  /** Sends a GET request to /v1/console/organizations/{organizationId}/request-logs/tail. */
  tail(input: {
    organizationId: string;
    cursor?: string;
    environment?: 'LIVE' | 'SANDBOX';
    method?: string;
    status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
    credentialId?: string;
    category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
    route?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleRequestLogsTailResponse>> {
    return this.request<OpenApi.ConsoleRequestLogsTailResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/request-logs/tail`,
      params: {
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
  /** Sends a GET request to /v1/console/organizations/{organizationId}/request-logs/{requestId}. */
  detailRequestLogs(input: {
    organizationId: string;
    requestId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleRequestLogsDetailResponse>> {
    return this.request<OpenApi.ConsoleRequestLogsDetailResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/request-logs/${encodeURIComponent(input.requestId)}`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/trace. */
  trace(input: {
    organizationId: string;
    key: string;
  }): Promise<OctapResponse<OpenApi.ConsoleTraceTraceResponse>> {
    return this.request<OpenApi.ConsoleTraceTraceResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/trace`,
      params: {
        key: input.key,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/disputes. */
  listDisputes(input: {
    organizationId: string;
    status?: 'CLOSED' | 'OPEN';
  }): Promise<OctapResponse<OpenApi.ConsoleDisputesListResponse>> {
    return this.request<OpenApi.ConsoleDisputesListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/disputes`,
      params: {
        status: input.status,
      },
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/disputes/{disputeId}/reject. */
  rejectDisputes(input: {
    organizationId: string;
    disputeId: string;
    body: OpenApi.ConsoleDisputesRejectInput;
  }): Promise<OctapResponse<OpenApi.ConsoleDisputesRejectResponse>> {
    return this.request<OpenApi.ConsoleDisputesRejectResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/disputes/${encodeURIComponent(input.disputeId)}/reject`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/disputes/{disputeId}/resolve. */
  resolve(input: {
    organizationId: string;
    disputeId: string;
    body: OpenApi.ConsoleDisputesResolveInput;
  }): Promise<OctapResponse<OpenApi.ConsoleDisputesResolveResponse>> {
    return this.request<OpenApi.ConsoleDisputesResolveResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/disputes/${encodeURIComponent(input.disputeId)}/resolve`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/disputes/{disputeId}/reverse. */
  reverseDisputes(input: {
    organizationId: string;
    disputeId: string;
    body: OpenApi.ConsoleDisputesReverseInput;
  }): Promise<OctapResponse<OpenApi.ConsoleDisputesReverseResponse>> {
    return this.request<OpenApi.ConsoleDisputesReverseResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/disputes/${encodeURIComponent(input.disputeId)}/reverse`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/disputes/{disputeId}/reissue. */
  reissue(input: {
    organizationId: string;
    disputeId: string;
    body: OpenApi.ConsoleDisputesReissueInput;
  }): Promise<OctapResponse<OpenApi.ConsoleDisputesReissueResponse>> {
    return this.request<OpenApi.ConsoleDisputesReissueResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/disputes/${encodeURIComponent(input.disputeId)}/reissue`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/disputes/{disputeId}/credit. */
  credit(input: {
    organizationId: string;
    disputeId: string;
    body: OpenApi.ConsoleDisputesCreditInput;
  }): Promise<OctapResponse<OpenApi.ConsoleDisputesCreditResponse>> {
    return this.request<OpenApi.ConsoleDisputesCreditResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/disputes/${encodeURIComponent(input.disputeId)}/credit`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/notifications/summary. */
  summaryNotifications(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleNotificationsSummaryResponse>> {
    return this.request<OpenApi.ConsoleNotificationsSummaryResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/notifications/summary`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/notifications/open-items. */
  openItems(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleNotificationsOpenItemsResponse>> {
    return this.request<OpenApi.ConsoleNotificationsOpenItemsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/notifications/open-items`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/notifications. */
  listNotifications(input: {
    organizationId: string;
    beforeSequence?: number;
    limit?: number;
    earlier?: boolean;
  }): Promise<OctapResponse<OpenApi.ConsoleNotificationsListResponse>> {
    return this.request<OpenApi.ConsoleNotificationsListResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/notifications`,
      params: {
        beforeSequence: input.beforeSequence,
        limit: input.limit,
        earlier: input.earlier,
      },
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/notifications/read. */
  markRead(input: {
    organizationId: string;
    body: OpenApi.ConsoleNotificationsMarkReadInput;
  }): Promise<OctapResponse<OpenApi.ConsoleNotificationsMarkReadResponse>> {
    return this.request<OpenApi.ConsoleNotificationsMarkReadResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/notifications/read`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/analytics/summary. */
  summaryAnalytics(input: {
    organizationId: string;
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAnalyticsSummaryResponse>> {
    return this.request<OpenApi.ConsoleAnalyticsSummaryResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/analytics/summary`,
      params: {
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/analytics/vouchers. */
  vouchersAnalytics(input: {
    organizationId: string;
    campaignId?: string;
    limit?: number;
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAnalyticsVouchersResponse>> {
    return this.request<OpenApi.ConsoleAnalyticsVouchersResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/analytics/vouchers`,
      params: {
        campaignId: input.campaignId,
        limit: input.limit,
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/analytics/voucher-plan. */
  voucherPlan(input: {
    organizationId: string;
    body: OpenApi.ConsoleAnalyticsVoucherPlanInput;
  }): Promise<OctapResponse<OpenApi.ConsoleAnalyticsVoucherPlanResponse>> {
    return this.request<OpenApi.ConsoleAnalyticsVoucherPlanResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/analytics/voucher-plan`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/analytics/campaigns. */
  campaigns(input: {
    organizationId: string;
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAnalyticsCampaignsResponse>> {
    return this.request<OpenApi.ConsoleAnalyticsCampaignsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/analytics/campaigns`,
      params: {
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/analytics/insights. */
  programInsights(input: {
    organizationId: string;
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAnalyticsProgramInsightsResponse>> {
    return this.request<OpenApi.ConsoleAnalyticsProgramInsightsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/analytics/insights`,
      params: {
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/analytics/points-expiry. */
  pointsExpiryReport(input: {
    organizationId: string;
    from?: string;
    to?: string;
    bucket?: 'DAY' | 'MONTH' | 'WEEK';
  }): Promise<OctapResponse<OpenApi.ConsoleAnalyticsPointsExpiryReportResponse>> {
    return this.request<OpenApi.ConsoleAnalyticsPointsExpiryReportResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/analytics/points-expiry`,
      params: {
        from: input.from,
        to: input.to,
        bucket: input.bucket,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/analytics/top-members. */
  topMembers(input: {
    organizationId: string;
    metric?: 'balance' | 'earned' | 'redeemed' | 'transactions';
    from?: string;
    to?: string;
    limit?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAnalyticsTopMembersResponse>> {
    return this.request<OpenApi.ConsoleAnalyticsTopMembersResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/analytics/top-members`,
      params: {
        metric: input.metric,
        from: input.from,
        to: input.to,
        limit: input.limit,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/analytics/member-segments. */
  memberSegment(input: {
    organizationId: string;
    segment: OpenApi.MemberSegment;
    from?: string;
    to?: string;
    page?: string;
    limit?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAnalyticsMemberSegmentResponse>> {
    return this.request<OpenApi.ConsoleAnalyticsMemberSegmentResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/analytics/member-segments`,
      params: {
        segment: input.segment,
        from: input.from,
        to: input.to,
        page: input.page,
        limit: input.limit,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/analytics/members/{memberId}. */
  memberActivity(input: {
    organizationId: string;
    memberId: string;
    from?: string;
    to?: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAnalyticsMemberActivityResponse>> {
    return this.request<OpenApi.ConsoleAnalyticsMemberActivityResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/analytics/members/${encodeURIComponent(input.memberId)}`,
      params: {
        from: input.from,
        to: input.to,
      },
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/analytics/members. */
  members(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleAnalyticsMembersResponse>> {
    return this.request<OpenApi.ConsoleAnalyticsMembersResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/analytics/members`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/exports. */
  createExportLink(input: {
    organizationId: string;
    body: OpenApi.ConsoleExportsCreateExportLinkInput;
  }): Promise<OctapResponse<OpenApi.ConsoleExportsCreateExportLinkResponse>> {
    return this.request<OpenApi.ConsoleExportsCreateExportLinkResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/exports`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/exports/{file}. */
  downloadExport(input: {
    organizationId: string;
    file: string;
    from?: string;
    to?: string;
    type?: string;
    status?: string;
    memberId?: string;
    action?: string;
  }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/exports/${encodeURIComponent(input.file)}`,
      params: {
        from: input.from,
        to: input.to,
        type: input.type,
        status: input.status,
        memberId: input.memberId,
        action: input.action,
      },
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/export-jobs. */
  startExportJob(input: {
    organizationId: string;
    body: OpenApi.ConsoleExportJobsStartExportJobInput;
  }): Promise<OctapResponse<OpenApi.ConsoleExportJobsStartExportJobResponse>> {
    return this.request<OpenApi.ConsoleExportJobsStartExportJobResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/export-jobs`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/export-jobs. */
  listExportJobs(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleExportJobsListExportJobsResponse>> {
    return this.request<OpenApi.ConsoleExportJobsListExportJobsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/export-jobs`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/export-jobs/{jobId}. */
  getExportJob(input: {
    organizationId: string;
    jobId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleExportJobsGetExportJobResponse>> {
    return this.request<OpenApi.ConsoleExportJobsGetExportJobResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/export-jobs/${encodeURIComponent(input.jobId)}`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/export-jobs/{jobId}/download. */
  downloadExportJob(input: {
    organizationId: string;
    jobId: string;
  }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/export-jobs/${encodeURIComponent(input.jobId)}/download`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/export-jobs/{jobId}/link. */
  createExportJobLink(input: {
    organizationId: string;
    jobId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleExportJobsCreateExportJobLinkResponse>> {
    return this.request<OpenApi.ConsoleExportJobsCreateExportJobLinkResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/export-jobs/${encodeURIComponent(input.jobId)}/link`,
    });
  }
  /** Sends a POST request to /v1/console/auth/google. */
  login(
    input: OpenApi.ConsoleIdentityLoginInput,
  ): Promise<OctapResponse<OpenApi.ConsoleIdentityLoginResponse>> {
    return this.request<OpenApi.ConsoleIdentityLoginResponse>({
      method: 'post',
      url: `/v1/console/auth/google`,
      data: input,
    });
  }
  /** Sends a POST request to /v1/console/auth/sign-out. */
  signOutIdentity(): Promise<OctapResponse<OpenApi.ConsoleIdentitySignOutResponse>> {
    return this.request<OpenApi.ConsoleIdentitySignOutResponse>({
      method: 'post',
      url: `/v1/console/auth/sign-out`,
    });
  }
  /** Sends a GET request to /v1/console/me. */
  me(): Promise<OctapResponse<OpenApi.ConsoleIdentityMeResponse>> {
    return this.request<OpenApi.ConsoleIdentityMeResponse>({
      method: 'get',
      url: `/v1/console/me`,
    });
  }
  /** Sends a POST request to /v1/console/organization-requests. */
  apply(
    input: OpenApi.ConsoleOrganizationsApplyInput,
  ): Promise<OctapResponse<OpenApi.ConsoleOrganizationsApplyResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsApplyResponse>({
      method: 'post',
      url: `/v1/console/organization-requests`,
      data: input,
    });
  }
  /** Sends a GET request to /v1/console/organization-requests. */
  applications(): Promise<OctapResponse<OpenApi.ConsoleOrganizationsApplicationsResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsApplicationsResponse>({
      method: 'get',
      url: `/v1/console/organization-requests`,
    });
  }
  /** Sends a PUT request to /v1/console/organization-requests/{id}. */
  editApplication(input: {
    id: string;
    body: OpenApi.ConsoleOrganizationsEditApplicationInput;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsEditApplicationResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsEditApplicationResponse>({
      method: 'put',
      url: `/v1/console/organization-requests/${encodeURIComponent(input.id)}`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organization-requests/{id}/withdraw. */
  withdrawApplication(input: {
    id: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsWithdrawApplicationResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsWithdrawApplicationResponse>({
      method: 'post',
      url: `/v1/console/organization-requests/${encodeURIComponent(input.id)}/withdraw`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}. */
  organization(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsOrganizationResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsOrganizationResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}`,
    });
  }
  /** Sends a PATCH request to /v1/console/organizations/{organizationId}/profile. */
  profile(input: {
    organizationId: string;
    body: OpenApi.ConsoleOrganizationsProfileInput;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsProfileResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsProfileResponse>({
      method: 'patch',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/profile`,
      data: input.body,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/slug. */
  changeSlug(input: {
    organizationId: string;
    body: OpenApi.ConsoleOrganizationsChangeSlugInput;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsChangeSlugResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsChangeSlugResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/slug`,
      data: input.body,
    });
  }
  /** Sends a PATCH request to /v1/console/organizations/{organizationId}/settings. */
  settings(input: {
    organizationId: string;
    body: OpenApi.ConsoleOrganizationsSettingsInput;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsSettingsResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsSettingsResponse>({
      method: 'patch',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/settings`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/setup. */
  setupSummary(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsSetupSummaryResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsSetupSummaryResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/setup`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/sign-in-origins. */
  signInOrigins(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsSignInOriginsResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsSignInOriginsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/sign-in-origins`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/sign-in-origins. */
  setSignInOrigins(input: {
    organizationId: string;
    body: OpenApi.ConsoleOrganizationsSetSignInOriginsInput;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsSetSignInOriginsResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsSetSignInOriginsResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/sign-in-origins`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/sign-in-profile-fields. */
  signInProfileFields(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsSignInProfileFieldsResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsSignInProfileFieldsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/sign-in-profile-fields`,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/sign-in-profile-fields. */
  setSignInProfileFields(input: {
    organizationId: string;
    body: OpenApi.ConsoleOrganizationsSetSignInProfileFieldsInput;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsSetSignInProfileFieldsResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsSetSignInProfileFieldsResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/sign-in-profile-fields`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/staff. */
  staff(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsStaffResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsStaffResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/staff`,
    });
  }
  /** Sends a PATCH request to /v1/console/organizations/{organizationId}/staff/{userId}. */
  staffAccess(input: {
    organizationId: string;
    userId: string;
    body: OpenApi.ConsoleOrganizationsStaffAccessInput;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsStaffAccessResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsStaffAccessResponse>({
      method: 'patch',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/staff/${encodeURIComponent(input.userId)}`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/invitations. */
  invite(input: {
    organizationId: string;
    body: OpenApi.ConsoleOrganizationsInviteInput;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsInviteResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsInviteResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/invitations`,
      data: input.body,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/invitations. */
  invitations(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsInvitationsResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsInvitationsResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/invitations`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/invitations/{id}/resend. */
  resendInvitation(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsResendInvitationResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsResendInvitationResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/invitations/${encodeURIComponent(input.id)}/resend`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/invitations/{id}/revoke. */
  revokeOrganizations(input: {
    organizationId: string;
    id: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsRevokeResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsRevokeResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/invitations/${encodeURIComponent(input.id)}/revoke`,
    });
  }
  /** Sends a POST request to /v1/console/invitations/{token}/accept. */
  accept(input: {
    token: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOrganizationsAcceptResponse>> {
    return this.request<OpenApi.ConsoleOrganizationsAcceptResponse>({
      method: 'post',
      url: `/v1/console/invitations/${encodeURIComponent(input.token)}/accept`,
    });
  }
  /** Sends a GET request to /v1/console/me/notifications. */
  notifications(): Promise<OctapResponse<OpenApi.ConsoleOnboardingNotificationsResponse>> {
    return this.request<OpenApi.ConsoleOnboardingNotificationsResponse>({
      method: 'get',
      url: `/v1/console/me/notifications`,
    });
  }
  /** Sends a POST request to /v1/console/me/notifications/read. */
  markNotificationsRead(): Promise<
    OctapResponse<OpenApi.ConsoleOnboardingMarkNotificationsReadResponse>
  > {
    return this.request<OpenApi.ConsoleOnboardingMarkNotificationsReadResponse>({
      method: 'post',
      url: `/v1/console/me/notifications/read`,
    });
  }
  /** Sends a POST request to /v1/console/me/onboarding/steps. */
  onboardingStep(
    input: OpenApi.ConsoleOnboardingOnboardingStepInput,
  ): Promise<OctapResponse<OpenApi.ConsoleOnboardingOnboardingStepResponse>> {
    return this.request<OpenApi.ConsoleOnboardingOnboardingStepResponse>({
      method: 'post',
      url: `/v1/console/me/onboarding/steps`,
      data: input,
    });
  }
  /** Sends a PUT request to /v1/console/me/profile. */
  setProfile(
    input: OpenApi.ConsoleOnboardingSetProfileInput,
  ): Promise<OctapResponse<OpenApi.ConsoleOnboardingSetProfileResponse>> {
    return this.request<OpenApi.ConsoleOnboardingSetProfileResponse>({
      method: 'put',
      url: `/v1/console/me/profile`,
      data: input,
    });
  }
  /** Sends a POST request to /v1/console/organization-requests/check. */
  applicationCheck(
    input: OpenApi.ConsoleOnboardingApplicationCheckInput,
  ): Promise<OctapResponse<OpenApi.ConsoleOnboardingApplicationCheckResponse>> {
    return this.request<OpenApi.ConsoleOnboardingApplicationCheckResponse>({
      method: 'post',
      url: `/v1/console/organization-requests/check`,
      data: input,
    });
  }
  /** Sends a GET request to /v1/console/tax-ids/{taxId}. */
  registeredBusiness(input: {
    taxId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOnboardingRegisteredBusinessResponse>> {
    return this.request<OpenApi.ConsoleOnboardingRegisteredBusinessResponse>({
      method: 'get',
      url: `/v1/console/tax-ids/${encodeURIComponent(input.taxId)}`,
    });
  }
  /** Sends a GET request to /v1/console/me/onboarding. */
  onboarding(): Promise<OctapResponse<OpenApi.ConsoleOnboardingOnboardingResponse>> {
    return this.request<OpenApi.ConsoleOnboardingOnboardingResponse>({
      method: 'get',
      url: `/v1/console/me/onboarding`,
    });
  }
  /** Sends a POST request to /v1/console/me/phone/code. */
  sendPhoneCode(
    input: OpenApi.ConsoleOnboardingSendPhoneCodeInput,
  ): Promise<OctapResponse<OpenApi.ConsoleOnboardingSendPhoneCodeResponse>> {
    return this.request<OpenApi.ConsoleOnboardingSendPhoneCodeResponse>({
      method: 'post',
      url: `/v1/console/me/phone/code`,
      data: input,
    });
  }
  /** Sends a POST request to /v1/console/me/phone. */
  verifyPhone(
    input: OpenApi.ConsoleOnboardingVerifyPhoneInput,
  ): Promise<OctapResponse<OpenApi.ConsoleOnboardingVerifyPhoneResponse>> {
    return this.request<OpenApi.ConsoleOnboardingVerifyPhoneResponse>({
      method: 'post',
      url: `/v1/console/me/phone`,
      data: input,
    });
  }
  /** Sends a PUT request to /v1/console/organizations/{organizationId}/verification/consents. */
  setConsents(input: {
    organizationId: string;
    body: OpenApi.ConsoleOnboardingSetConsentsInput;
  }): Promise<OctapResponse<OpenApi.ConsoleOnboardingSetConsentsResponse>> {
    return this.request<OpenApi.ConsoleOnboardingSetConsentsResponse>({
      method: 'put',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/verification/consents`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/verification/identity. */
  verifyWithIdentity(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOnboardingVerifyWithIdentityResponse>> {
    return this.request<OpenApi.ConsoleOnboardingVerifyWithIdentityResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/verification/identity`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/verification/certificate. */
  uploadCertificate(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOnboardingUploadCertificateResponse>> {
    return this.request<OpenApi.ConsoleOnboardingUploadCertificateResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/verification/certificate`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/verification/authorization. */
  sendAuthorization(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOnboardingSendAuthorizationResponse>> {
    return this.request<OpenApi.ConsoleOnboardingSendAuthorizationResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/verification/authorization`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/verification/challenge. */
  verificationChallenge(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOnboardingVerificationChallengeResponse>> {
    return this.request<OpenApi.ConsoleOnboardingVerificationChallengeResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/verification/challenge`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/verification/card-check. */
  checkCard(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOnboardingCheckCardResponse>> {
    return this.request<OpenApi.ConsoleOnboardingCheckCardResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/verification/card-check`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/verification/attempts. */
  submitVerification(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleOnboardingSubmitVerificationResponse>> {
    return this.request<OpenApi.ConsoleOnboardingSubmitVerificationResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/verification/attempts`,
    });
  }
  /** Sends a GET request to /v1/console/organizations/{organizationId}/founder-change. */
  founderChange(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleFounderChangeFounderChangeResponse>> {
    return this.request<OpenApi.ConsoleFounderChangeFounderChangeResponse>({
      method: 'get',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/founder-change`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/founder-change. */
  requestFounderChange(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleFounderChangeRequestFounderChangeResponse>> {
    return this.request<OpenApi.ConsoleFounderChangeRequestFounderChangeResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/founder-change`,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/founder-change/objection. */
  objectToFounderChange(input: {
    organizationId: string;
    body: OpenApi.ConsoleFounderChangeObjectToFounderChangeInput;
  }): Promise<OctapResponse<OpenApi.ConsoleFounderChangeObjectToFounderChangeResponse>> {
    return this.request<OpenApi.ConsoleFounderChangeObjectToFounderChangeResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/founder-change/objection`,
      data: input.body,
    });
  }
  /** Sends a POST request to /v1/console/organizations/{organizationId}/founder-change/cancel. */
  cancelFounderChange(input: {
    organizationId: string;
  }): Promise<OctapResponse<OpenApi.ConsoleFounderChangeCancelFounderChangeResponse>> {
    return this.request<OpenApi.ConsoleFounderChangeCancelFounderChangeResponse>({
      method: 'post',
      url: `/v1/console/organizations/${encodeURIComponent(input.organizationId)}/founder-change/cancel`,
    });
  }
  /** Sends a GET request to /v1/console/me/verification. */
  personVerification(): Promise<
    OctapResponse<OpenApi.ConsoleFounderChangePersonVerificationResponse>
  > {
    return this.request<OpenApi.ConsoleFounderChangePersonVerificationResponse>({
      method: 'get',
      url: `/v1/console/me/verification`,
    });
  }
  /** Sends a POST request to /v1/console/me/verification/challenge. */
  personVerificationChallenge(
    input: OpenApi.ConsoleFounderChangePersonVerificationChallengeInput,
  ): Promise<OctapResponse<OpenApi.ConsoleFounderChangePersonVerificationChallengeResponse>> {
    return this.request<OpenApi.ConsoleFounderChangePersonVerificationChallengeResponse>({
      method: 'post',
      url: `/v1/console/me/verification/challenge`,
      data: input,
    });
  }
  /** Sends a POST request to /v1/console/me/verification/card-check. */
  personCardCheck(): Promise<OctapResponse<OpenApi.ConsoleFounderChangePersonCardCheckResponse>> {
    return this.request<OpenApi.ConsoleFounderChangePersonCardCheckResponse>({
      method: 'post',
      url: `/v1/console/me/verification/card-check`,
    });
  }
  /** Sends a POST request to /v1/console/me/verification/attempts. */
  submitPersonVerification(): Promise<
    OctapResponse<OpenApi.ConsoleFounderChangeSubmitPersonVerificationResponse>
  > {
    return this.request<OpenApi.ConsoleFounderChangeSubmitPersonVerificationResponse>({
      method: 'post',
      url: `/v1/console/me/verification/attempts`,
    });
  }
}
