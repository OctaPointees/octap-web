/** Types generated from the OctaP OpenAPI document. */
export type AccountNotificationKind =
  | 'APPLICATION_APPROVED'
  | 'APPLICATION_CANCELLED'
  | 'APPLICATION_REJECTED'
  | 'APPLICATION_SENT'
  | 'AUTHORIZATION_SENT'
  | 'CERTIFICATE_SENT'
  | 'DOCUMENTS_RETURNED'
  | 'IDENTITY_FAILED'
  | 'IDENTITY_PASSED'
  | 'ORGANIZATION_CLOSED'
  | 'ORGANIZATION_CLOSURE_CANCELLED'
  | 'ORGANIZATION_CLOSURE_SCHEDULED'
  | 'ORGANIZATION_REINSTATED'
  | 'ORGANIZATION_SUSPENDED'
  | 'ORGANIZATION_SUSPENSION_CANCELLED'
  | 'ORGANIZATION_SUSPENSION_SCHEDULED'
  | 'ORGANIZATION_VERIFIED';

export type AnnouncementSeverity = 'INFO' | 'WARNING';

export type ApiCredentialEnvironment = 'LIVE' | 'SANDBOX';

export type ApiKeyBlockReason = 'KEY_EXPOSED' | 'OTHER' | 'TERMS_VIOLATION' | 'UNUSUAL_TRAFFIC';

export type AssistantPageName =
  | 'api-keys'
  | 'campaigns'
  | 'dashboard'
  | 'insights'
  | 'members'
  | 'request-log'
  | 'settings'
  | 'team'
  | 'transactions'
  | 'vouchers'
  | 'webhooks';

export type AuditActorType = 'CREDENTIAL' | 'MEMBER' | 'SYSTEM' | 'USER';

export type AuthorizationPaperName = 'letter' | 'representative-back' | 'representative-front';

export type BalanceReconciliationStatus = 'MATCH' | 'MISMATCH' | 'PENDING' | 'UNAVAILABLE';

export type CampaignStatus = 'ACTIVE' | 'ARCHIVED' | 'DRAFT' | 'ENDED' | 'PAUSED';

export type CampaignsGetResponse = CampaignDto;

export interface CampaignsListParams {
  live?: 'false' | 'true';
}

export type CampaignsListResponse = Array<CampaignDto>;

export interface ConsoleAnalyticsCampaignsParams {
  from?: string;
  to?: string;
}

export interface ConsoleAnalyticsCampaignsResponse {
  from: string;
  to: string;
  items: Array<CampaignPerformanceRow>;
}

export interface ConsoleAnalyticsMemberActivityParams {
  from?: string;
  to?: string;
}

export interface ConsoleAnalyticsMemberActivityResponse {
  memberId: string;
  from: string;
  to: string;
  points: ProgramCirculation;
  lifetime: ProgramCirculation;
  transactions: {
    earns: number;
    redemptions: number;
  };
  firstActivityAt: null | string;
  lastActivityAt: null | string;
  vouchers: {
    held: number;
    usedInWindow: number;
  };
}

export interface ConsoleAnalyticsMemberSegmentParams {
  segment: MemberSegment;
  from?: string;
  to?: string;
  page?: string;
  limit?: string;
}

export interface ConsoleAnalyticsMemberSegmentResponse {
  from: string;
  to: string;
  segment: MemberSegment;
  items: Array<InsightMember>;
  page: number;
  limit: number;
  total: number;
}

export type ConsoleAnalyticsMembersParams = Record<string, unknown>;

export type ConsoleAnalyticsMembersResponse = MemberSegments;

export interface ConsoleAnalyticsPointsExpiryReportParams {
  from?: string;
  to?: string;
  bucket?: 'DAY' | 'MONTH' | 'WEEK';
}

export interface ConsoleAnalyticsPointsExpiryReportResponse {
  from: string;
  to: string;
  now: string;
  bucket: PointsExpiryBucket;
  timeZone: string;
  series: Array<PointsExpiryPeriod>;
  expires: boolean;
  held: number;
  expiredUnused: number;
  expiringIn30Days: number;
  expiringIn7Days: number;
  unusedAtExpiryPercent: null | number;
}

export interface ConsoleAnalyticsProgramInsightsParams {
  from?: string;
  to?: string;
}

export interface ConsoleAnalyticsProgramInsightsResponse {
  from: string;
  to: string;
  previous: {
    from: string;
    to: string;
  };
  circulation: {
    current: ProgramCirculation;
    previous: ProgramCirculation;
  };
  activeMembers: {
    current: number;
    previous: number;
  };
  vouchers: {
    current: VoucherPerformance;
    previous: VoucherPerformance;
  };
  budget: {
    remaining: number;
    capacity: number;
    earnedPerDay: number;
    daysLeft: null | number;
  } | null;
  expiringSoon: {
    days: number;
    vouchers: number;
  };
  segments: MemberSegments;
  topVouchers: Array<VoucherPerformanceRow>;
  pointsExpiry: PointsExpirySummary;
  signals: Array<ProgramSignal>;
}

export interface ConsoleAnalyticsSummaryParams {
  from?: string;
  to?: string;
}

export interface ConsoleAnalyticsSummaryResponse {
  from: string;
  to: string;
  circulation: ProgramCirculation;
  engagement: ProgramEngagement;
  vouchers: VoucherPerformance;
  dailyTrend: Array<ProgramAnalyticsDay>;
}

export interface ConsoleAnalyticsTopMembersParams {
  metric?: 'balance' | 'earned' | 'redeemed' | 'transactions';
  from?: string;
  to?: string;
  limit?: string;
}

export interface ConsoleAnalyticsTopMembersResponse {
  from: string;
  to: string;
  metric: TopMembersMetric;
  items: Array<TopMember>;
}

export interface ConsoleAnalyticsVoucherPlanInput {
  voucher: VoucherPlanVoucher;
  audience?: 'active' | 'all' | 'dormant' | 'lapsing' | 'never_transacted';
  budget?: string;
}

export interface ConsoleAnalyticsVoucherPlanResponse {
  valid: boolean;
  errors: Array<VoucherPlanIssue>;
  warnings: Array<VoucherPlanIssue>;
  cost: {
    currency: string;
    maxCost: null | string;
    budget: null | string;
    fitsBudget: null | boolean;
    maxSupplyForBudget: null | number;
  };
  audience: {
    segment: VoucherPlanAudience;
    members: number;
    canAffordPointsCost: number;
    activeDays: number;
    dormantDays: number;
  };
  history: {
    days: number;
    claimed: number;
    redeemed: number;
    redeemRate: null | number;
    minClaims: number;
    note: string;
  };
  estimate: {
    usesIfAllClaimed: null | number;
    costIfAllClaimed: null | string;
  };
}

export interface ConsoleAnalyticsVouchersParams {
  campaignId?: string;
  limit?: number;
  from?: string;
  to?: string;
}

export interface ConsoleAnalyticsVouchersResponse {
  from: string;
  to: string;
  items: Array<VoucherPerformanceRow>;
}

export interface ConsoleApiCredentialsIssueInput {
  name: string;
  scope?: 'read' | 'write';
  environment?: 'LIVE' | 'SANDBOX';
}

export interface ConsoleApiCredentialsIssueResponse {
  rawKey: string;
  id: string;
  name: string;
  keyPrefix: string;
  scopes: Array<string>;
  status: string;
  environment: ApiCredentialEnvironment;
  createdAt: string;
  lastUsedAt: null | string;
  blocked: {
    at: string;
    reasonCode: 'KEY_EXPOSED' | 'OTHER' | 'TERMS_VIOLATION' | 'UNUSUAL_TRAFFIC' | null;
  } | null;
}

export type ConsoleApiCredentialsListResponse = Array<ConsoleCredential>;

export interface ConsoleApiCredentialsRenameInput {
  name: string;
}

export type ConsoleApiCredentialsRenameResponse = ConsoleCredential;

export interface ConsoleApiCredentialsRevokeResponse {
  revoked: boolean;
}

export interface ConsoleAssistantChatsDeleteChatResponse {
  id: string;
  deleted: boolean;
}

export interface ConsoleAssistantChatsGetChatResponse {
  turns: Array<AssistantChatTurn>;
  id: string;
  title: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  turnCount: number;
}

export interface ConsoleAssistantChatsListChatsParams {
  limit?: number;
  cursor?: string;
}

export interface ConsoleAssistantChatsListChatsResponse {
  items: Array<AssistantChatSummary>;
  nextCursor: null | string;
}

export interface ConsoleAssistantChatsSaveChatDetailsInput {
  title: string;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ConsoleAssistantChatsSaveChatDetailsResponse = AssistantChatSummary;

export interface ConsoleAssistantChatsSaveChatTurnsInput {
  from: number;
  turns: Array<AssistantChatTurn>;
}

export type ConsoleAssistantChatsSaveChatTurnsResponse = AssistantChatSummary;

export interface ConsoleAssistantCancelConfirmationResponse {
  confirmationId: string;
  cancelled: boolean;
}

export interface ConsoleAssistantConfirmationResponse {
  confirmationId: string;
  method: 'DELETE' | 'PATCH' | 'POST' | 'PUT';
  path: string;
  body: Record_string_unknown;
  summary: string;
  expiresAt: string;
}

export interface ConsoleAssistantMessageInput {
  message: string;
  history?: Array<AssistantTurn>;
  timeZone?: string;
  chatId?: string;
  page?: AssistantPage;
}

export interface ConsoleAssistantUsageAssistantUsageParams {
  from?: string;
  to?: string;
  timeZone?: string;
  userId?: string;
}

export interface ConsoleAssistantUsageAssistantUsageResponse {
  from: string;
  to: string;
  timeZone: string;
  totals: AssistantUsageTotals;
  byDay: Array<AssistantUsageDay>;
  byUser: Array<AssistantUsageUser>;
  byModel: Array<AssistantUsageModel>;
}

export interface ConsoleAuditLogListParams {
  limit?: number;
  cursor?: string;
  from?: string;
  to?: string;
  actorType?: 'CREDENTIAL' | 'MEMBER' | 'SYSTEM' | 'USER';
  actorId?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
}

export interface ConsoleAuditLogListResponse {
  items: Array<AuditLogEntry>;
  nextCursor: null | string;
}

export interface ConsoleCampaignsActivateVouchersInput {
  seen?: Array<VoucherSeen>;
}

export interface ConsoleCampaignsActivateVouchersResponse {
  campaign: CampaignDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export type ConsoleCampaignsActivateResponse = CampaignDto;

export interface ConsoleCampaignsAddVouchersInput {
  voucherIds: Array<string>;
}

export interface ConsoleCampaignsAddVouchersResponse {
  vouchers: Array<VoucherDto>;
  id: string;
  organizationId: string;
  name: string;
  description: null | string;
  status: CampaignStatus;
  startsAt: string;
  endsAt: string;
  multiplierBps: null | number;
  autoApply: boolean;
  metadata: Record_string_string;
  earnBoostLive: boolean;
  createdByUserId: null | string;
  approvedByUserId: null | string;
  approvedAt: null | string;
  createdAt: string;
  updatedAt: string;
}

export interface ConsoleCampaignsArchiveVouchersResponse {
  campaign: CampaignDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export type ConsoleCampaignsArchiveResponse = CampaignDto;

export interface ConsoleCampaignsCreateInput {
  name: string;
  description?: null | string;
  startsAt?: string;
  endsAt: string;
  multiplierBps?: number | null;
  autoApply?: boolean;
  metadata?: Record_string_string;
}

export type ConsoleCampaignsCreateResponse = CampaignDto;

export interface ConsoleCampaignsDetailResponse {
  vouchers: Array<VoucherDto>;
  id: string;
  organizationId: string;
  name: string;
  description: null | string;
  status: CampaignStatus;
  startsAt: string;
  endsAt: string;
  multiplierBps: null | number;
  autoApply: boolean;
  metadata: Record_string_string;
  earnBoostLive: boolean;
  createdByUserId: null | string;
  approvedByUserId: null | string;
  approvedAt: null | string;
  createdAt: string;
  updatedAt: string;
}

export type ConsoleCampaignsEndResponse = CampaignDto;

export interface ConsoleCampaignsListParams {
  includeArchived?: 'false' | 'true';
}

export type ConsoleCampaignsListResponse = Array<CampaignDto>;

export interface ConsoleCampaignsPauseVouchersResponse {
  campaign: CampaignDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export type ConsoleCampaignsPauseResponse = CampaignDto;

export interface ConsoleCampaignsRemoveVouchersInput {
  voucherIds: Array<string>;
}

export interface ConsoleCampaignsRemoveVouchersResponse {
  vouchers: Array<VoucherDto>;
  id: string;
  organizationId: string;
  name: string;
  description: null | string;
  status: CampaignStatus;
  startsAt: string;
  endsAt: string;
  multiplierBps: null | number;
  autoApply: boolean;
  metadata: Record_string_string;
  earnBoostLive: boolean;
  createdByUserId: null | string;
  approvedByUserId: null | string;
  approvedAt: null | string;
  createdAt: string;
  updatedAt: string;
}

export interface ConsoleCampaignsResumeVouchersResponse {
  campaign: CampaignDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export type ConsoleCampaignsResumeResponse = CampaignDto;

export interface ConsoleCampaignsUpdateInput {
  name?: string;
  description?: null | string;
  startsAt?: string;
  endsAt?: string;
  multiplierBps?: number | null;
  autoApply?: boolean;
  metadata?: Record_string_string;
}

export type ConsoleCampaignsUpdateResponse = CampaignDto;

export interface ConsoleChangeRequestsListParams {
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
}

export interface ConsoleChangeRequestsListResponse {
  items: Array<ConsoleChangeRequest>;
  nextCursor: null | string;
}

export interface ConsoleChangeRequestsProposeInput {
  requestType: GovernanceRequestType;
  reason: string;
  payload: {
    name?: string;
    targetUserId?: string;
    amount?: number;
    earnBps?: number;
    pointValueVnd?: number;
    expiryMonths?: null | number;
    expiryDays?: number;
    noticeDays?: number;
    totalBudget?: number;
    budgetCap?: number;
    expectedMonthlySales?: number;
    flagReasons?: ProgramFlagReasons;
    reasonCode?:
      | 'LEGAL_REQUEST'
      | 'OTHER'
      | 'SECURITY_INCIDENT'
      | 'SUSPECTED_FRAUD'
      | 'TERMS_VIOLATION'
      | 'UNPAID_LICENSE';
    immediate?: boolean;
  } & IdentityChangePayload;
  confirmation?: string;
}

export interface ConsoleChangeRequestsProposeResponse {
  id: string;
  status: 'APPROVED' | 'CANCELLED' | 'PENDING' | 'REJECTED';
  createdAt: string;
  updatedAt: string;
  organizationId: null | string;
  reason: null | string;
  requestedById: string;
  reviewedById: null | string;
  requestType:
    | 'BUDGET_TOP_UP'
    | 'CREATE_ORGANIZATION'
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
  payload: unknown;
  reviewReasonCode: null | string;
  reviewNote: null | string;
  reviewedAt: string | null;
}

export interface ConsoleClosureCancelClosureResponse {
  state: 'NONE' | 'PENDING' | 'SCHEDULED';
  changeRequestId: null | string;
  requestedAt: null | string;
  closesAt: null | string;
  paused: boolean;
  canRequest: boolean;
  noticeDays: number;
  refundsPending: number;
  impact: OrganizationClosureImpact;
}

export interface ConsoleClosureClosureResponse {
  state: 'NONE' | 'PENDING' | 'SCHEDULED';
  changeRequestId: null | string;
  requestedAt: null | string;
  closesAt: null | string;
  paused: boolean;
  canRequest: boolean;
  noticeDays: number;
  refundsPending: number;
  impact: OrganizationClosureImpact;
}

export interface ConsoleDisputesCreditInput {
  purchaseAmount: number;
  idempotencyKey: string;
}

export type ConsoleDisputesCreditResponse = ConsoleDispute;

export interface ConsoleDisputesListParams {
  status?: 'CLOSED' | 'OPEN';
}

export interface ConsoleDisputesListResponse {
  items: Array<ConsoleDispute>;
}

export interface ConsoleDisputesReissueInput {
  idempotencyKey: string;
}

export type ConsoleDisputesReissueResponse = ConsoleDispute;

export interface ConsoleDisputesRejectInput {
  reasonCode:
    'AGAINST_TERMS' | 'ALREADY_CREDITED' | 'ORDER_NOT_FOUND' | 'OTHER' | 'SUSPECTED_FRAUD';
  note?: string;
}

export type ConsoleDisputesRejectResponse = ConsoleDispute;

export interface ConsoleDisputesResolveInput {
  note?: string;
}

export type ConsoleDisputesResolveResponse = ConsoleDispute;

export interface ConsoleDisputesReverseInput {
  idempotencyKey: string;
  reasonCode: 'CUSTOMER_RETURN' | 'ORDER_CANCELLED' | 'OTHER' | 'WRONG_ORDER';
  note?: string;
}

export type ConsoleDisputesReverseResponse = ConsoleDispute;

export interface ConsoleEmailCodeSendEmailCodeResponse {
  sentTo: string;
  expiresAt: string;
  resendAfter: string;
}

export interface ConsoleEmailCodeVerifyEmailCodeInput {
  code: string;
}

export interface ConsoleEmailCodeVerifyEmailCodeResponse {
  verifiedUntil: string;
}

export type ConsoleEvidenceBundleResponse = EvidenceBundleV1 | EvidenceBundleV2 | EvidenceBundleV3;

export interface ConsoleEvidenceChooseDriveFolderInput {
  folderId: null | string;
}

export interface ConsoleEvidenceChooseDriveFolderResponse {
  available: boolean;
  state: EvidenceDriveState;
  accountEmail: null | string;
  folderPicker: boolean;
  folderUrl: null | string;
  locationName: null | string;
  inSharedDrive: boolean;
  connectedAt: null | string;
  lastSavedPeriodStart: null | string;
  lastSavedAt: null | string;
  pendingCount: number;
  problem: null | string;
}

export interface ConsoleEvidenceConnectDriveInput {
  returnUrl: string;
}

export interface ConsoleEvidenceConnectDriveResponse {
  url: string;
}

export interface ConsoleEvidenceDetailResponse {
  manifestHash: string;
  previousManifestHash: null | string;
  seal: EvidenceSealReference | null;
  archive: {
    status: EvidenceArchiveStatus;
    walrusBlobId: null | string;
    archivedAt: null | string;
    anchoredIn: {
      periodId: string;
      periodStart: string;
    } | null;
  };
  id: string;
  periodStart: string;
  periodEnd: string;
  ledgerCount: number;
  auditCount: number;
  voucherCount: null | number;
  status: EvidencePeriodStatus;
  archiveStatus: EvidenceArchiveStatus;
  driveSavedAt: null | string;
  checkResult: 'MATCH' | 'MISMATCH' | null;
  checkedAt: null | string;
}

export interface ConsoleEvidenceDisconnectDriveResponse {
  available: boolean;
  state: EvidenceDriveState;
  accountEmail: null | string;
  folderPicker: boolean;
  folderUrl: null | string;
  locationName: null | string;
  inSharedDrive: boolean;
  connectedAt: null | string;
  lastSavedPeriodStart: null | string;
  lastSavedAt: null | string;
  pendingCount: number;
  problem: null | string;
}

export interface ConsoleEvidenceDrivePickerResponse {
  accessToken: string;
  apiKey: string;
  appId: string;
}

export interface ConsoleEvidenceDriveStatusResponse {
  available: boolean;
  state: EvidenceDriveState;
  accountEmail: null | string;
  folderPicker: boolean;
  folderUrl: null | string;
  locationName: null | string;
  inSharedDrive: boolean;
  connectedAt: null | string;
  lastSavedPeriodStart: null | string;
  lastSavedAt: null | string;
  pendingCount: number;
  problem: null | string;
}

export interface ConsoleEvidenceFullHistoryResponse {
  format: string;
  organizationId: string;
  exportedAt: string;
  walrusNetwork: null | string;
  periods: Array<EvidenceHistoryPeriod>;
}

export interface ConsoleEvidenceListParams {
  limit?: number;
  cursor?: string;
}

export interface ConsoleEvidenceListResponse {
  sealedThrough: null | string;
  periodCount: number;
  changedPeriodCount: number;
  lastCheckedAt: null | string;
  items: Array<EvidencePeriodSummary>;
  nextCursor: null | string;
}

export interface ConsoleEvidenceVerificationResponse {
  periodId: string;
  sealedManifest: EvidenceManifest;
  recomputedManifest: EvidenceManifest;
  seal: EvidenceSealReference | null;
  computedAt: string;
}

export interface ConsoleExportJobsCreateExportJobLinkResponse {
  jobId: string;
  url: string;
  expiresAt: string;
}

export type ConsoleExportJobsGetExportJobResponse = ExportJob;

export interface ConsoleExportJobsListExportJobsResponse {
  items: Array<ExportJob>;
}

export interface ConsoleExportJobsStartExportJobInput {
  dataset: ExportDataset;
  from?: string;
  to?: string;
  type?: string;
  status?: string;
  memberId?: string;
  action?: string;
}

export interface ConsoleExportJobsStartExportJobResponse {
  id: string;
  dataset: ExportDataset;
  filters: Record_string_string;
  status: ExportJobStatus;
  rows: number;
  sizeBytes: null | number;
  sha256: null | string;
  filename: string;
  error: null | string;
  requestedBy: {
    id: string;
    name: null | string;
  } | null;
  createdAt: string;
  finishedAt: null | string;
  expiresAt: null | string;
}

export interface ConsoleExportsCreateExportLinkInput {
  dataset: ExportDataset;
  from?: string;
  to?: string;
  type?: string;
  status?: string;
  memberId?: string;
  action?: string;
}

export interface ConsoleExportsCreateExportLinkResponse {
  dataset: ExportDataset;
  url: string;
  expiresAt: string;
  rows: number;
}

export interface ConsoleExportsDownloadExportParams {
  from?: string;
  to?: string;
  type?: string;
  status?: string;
  memberId?: string;
  action?: string;
}

export type ConsoleFounderChangeCancelFounderChangeResponse = FounderChange;

export type ConsoleFounderChangeFounderChangeResponse = FounderChange | null;

export interface ConsoleFounderChangeObjectToFounderChangeInput {
  reason: string;
}

export type ConsoleFounderChangeObjectToFounderChangeResponse = FounderChange;

export interface ConsoleFounderChangePersonCardCheckInput {
  consentVersion: string;
}

export interface ConsoleFounderChangePersonCardCheckResponse {
  readable: boolean;
  issues: Array<string>;
}

export interface ConsoleFounderChangePersonVerificationChallengeInput {
  consentVersion: string;
}

export interface ConsoleFounderChangePersonVerificationChallengeResponse {
  challengeId: string;
  actions: Array<string>;
  expiresAt: string;
  token: string;
}

export interface ConsoleFounderChangePersonVerificationResponse {
  verified: boolean;
  fullName: null | string;
  nationalIdLast4: null | string;
  retryAt: null | string;
  lastAttempt: {
    outcome: VerificationOutcome;
    reasons: Array<string>;
    createdAt: string;
  } | null;
}

export interface ConsoleFounderChangeRequestFounderChangeInput {
  targetUserId: string;
  reason: string;
}

export type ConsoleFounderChangeRequestFounderChangeResponse = FounderChange;

export interface ConsoleFounderChangeSubmitPersonVerificationInput {
  token: string;
  nationalId: string;
  fullName: string;
  mirrored?: string;
}

export interface ConsoleFounderChangeSubmitPersonVerificationResponse {
  verified: boolean;
  fullName: null | string;
  nationalIdLast4: null | string;
  retryAt: null | string;
  lastAttempt: {
    outcome: VerificationOutcome;
    reasons: Array<string>;
    createdAt: string;
  } | null;
}

export interface ConsoleIdentityLoginInput {
  idToken: string;
}

export interface ConsoleIdentityLoginResponse {
  user: {
    id: string;
    email: string;
    fullName: string;
    avatarUrl: null | string;
    systemRole: SystemRole;
  };
  organizations: Array<{
    organizationId: string;
    name: string;
    slug: string;
    persona: OrganizationPersona;
    organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
    representativeName: null | string;
    logoUrl: null | string;
    verificationStatus: OrganizationVerificationStatus;
    verificationRequired: boolean;
    scheduledSuspension?: ScheduledSuspension;
    scheduledClosure?: ScheduledClosure;
  }>;
  suspendedOrganizations: Array<SuspendedOrganization>;
  archivedOrganizations: Array<ArchivedOrganization>;
  expiresAt: string;
}

export interface ConsoleIdentityMeResponse {
  user: {
    id: string;
    email: string;
    fullName: string;
    avatarUrl: null | string;
    systemRole: SystemRole;
  };
  organizations: Array<{
    organizationId: string;
    name: string;
    slug: string;
    persona: OrganizationPersona;
    organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
    representativeName: null | string;
    logoUrl: null | string;
    verificationStatus: OrganizationVerificationStatus;
    verificationRequired: boolean;
    scheduledSuspension?: ScheduledSuspension;
    scheduledClosure?: ScheduledClosure;
  }>;
  suspendedOrganizations: Array<SuspendedOrganization>;
  archivedOrganizations: Array<ArchivedOrganization>;
  expiresAt: string;
}

export interface ConsoleIdentitySignOutResponse {
  signedOut: boolean;
}

export interface ConsoleIssuanceBudgetReadAlertsResponse {
  organizationId: string;
  updatedAt: null | string;
  usedPercents: Array<number>;
  daysLeft: null | number;
  dailyPoints: null | number;
  quietHours: null | number;
  email: boolean;
}

export interface ConsoleIssuanceBudgetReadResponse {
  organizationId: string;
  remaining: number;
  initialBudget: number;
  capacity: number;
  budgetCap: number;
  topUpHeadroom: number;
  warningThreshold: null | number;
  usedPercent: number;
  awaiting: IssuanceBudgetAwaiting;
  shards: Array<IssuanceBudgetShard>;
  recentTopUps: Array<IssuanceBudgetTopUp>;
  observedAt: string;
}

export interface ConsoleIssuanceBudgetUpdateAlertsInput {
  usedPercents: Array<number>;
  daysLeft: null | number;
  dailyPoints: null | number;
  quietHours: null | number;
  email: boolean;
}

export interface ConsoleIssuanceBudgetUpdateAlertsResponse {
  organizationId: string;
  updatedAt: null | string;
  usedPercents: Array<number>;
  daysLeft: null | number;
  dailyPoints: null | number;
  quietHours: null | number;
  email: boolean;
}

export interface ConsoleLedgerProgramRulesReadResponse {
  current: ProgramRulesVersion;
  upcoming: Array<ProgramRulesVersion>;
  history: Array<ProgramRulesVersion>;
}

export interface ConsoleLedgerProgramResponse {
  programId: string;
  status: string;
  programControlId: string;
  earnBps: number;
  expiryMs: number;
  pointValueVnd: number;
  pendingPointValue: {
    vnd: number;
    effectiveAt: string;
  } | null;
  provisionedAt: string;
  policyStatus: 'MATCH' | 'MISMATCH' | 'UNAVAILABLE';
  policy: ProgramPolicyEvidence | null;
}

export interface ConsoleLedgerReconciliationResponse {
  organizationEndUserId: string;
  status: BalanceReconciliationStatus;
  creditAccountId: null | string;
  recordedBalance: number;
  ledgerBalance: null | number;
  difference: null | number;
  checkedAt: string;
}

export interface ConsoleLedgerReverseInput {
  idempotencyKey: string;
  reasonCode: 'CUSTOMER_RETURN' | 'ORDER_CANCELLED' | 'OTHER' | 'WRONG_ORDER';
  note?: string;
}

export interface ConsoleLedgerReverseResponse {
  isSandbox?: boolean;
  reversalTransactionId: string;
  reversedTransactionId: string;
  organizationEndUserId: string;
  pointsAmount: number;
  newBalance: number;
  idempotencyKey: string;
}

export type ConsoleLedgerTransactionResponse = LoyaltyTransactionDto;

export interface ConsoleLedgerTransactionsParams {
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
}

export interface ConsoleLedgerTransactionsResponse {
  items: Array<LoyaltyTransactionDto>;
  nextCursor: null | string;
}

export interface ConsoleLedgerVoucherOwnershipResponse {
  voucherOwnershipId: string;
  voucherId: string;
  organizationEndUserId: string;
  reason?: null | string;
  creditAccountId: null | string;
  termsObjectId: null | string;
  issued: LedgerRecord | null;
  used: LedgerRecord | null;
  refunded: LedgerRecord | null;
}

export interface ConsoleLedgerVoucherTermsResponse {
  voucherId: string;
  termsObjectId: null | string;
  published: LedgerRecord | null;
}

export interface ConsoleLicenseReadResponse {
  organizationId: string;
  license: LicenseDto | null;
  usage: LicenseUsage | null;
}

export type ConsoleLicenseOrdersCancelResponse = LicenseOrderDto;

export type ConsoleLicenseOrdersGetResponse = LicenseOrderDto;

export type ConsoleLicenseOrdersListResponse = Array<LicenseOrderDto>;

export interface ConsoleLicenseOrdersPlaceInput {
  planId: string;
  termMonths: number;
}

export type ConsoleLicenseOrdersPlaceResponse = LicenseOrderDto;

export type ConsoleLicensePlansListResponse = Array<LicensePlanDto>;

export interface ConsoleMcpConfirmationsPrepareInput {
  method: 'DELETE' | 'PATCH' | 'POST' | 'PUT';
  path: string;
  body?: Record_string_unknown;
  summary: string;
}

export interface ConsoleMcpConfirmationsPrepareResponse {
  confirmationId: string;
  method: 'DELETE' | 'PATCH' | 'POST' | 'PUT';
  path: string;
  body: Record_string_unknown;
  summary: string;
  expiresAt: string;
}

export interface ConsoleMcpConfirmationsReadResponse {
  confirmationId: string;
  method: 'DELETE' | 'PATCH' | 'POST' | 'PUT';
  path: string;
  body: Record_string_unknown;
  summary: string;
  expiresAt: string;
}

export interface ConsoleMcpConnectionsListParams {
  organizationId?: string;
}

export interface ConsoleMcpConnectionsListResponse {
  items: Array<McpConnection>;
}

export interface ConsoleMcpConnectionsSignOutAllResponse {
  signedOut: number;
}

export interface ConsoleMcpConnectionsSignOutResponse {
  signedOut: number;
}

export interface ConsoleMcpSettingsGetMcpSettingsResponse {
  enabled: boolean;
  writesEnabled: boolean;
  yourAccess: McpPersonAccess;
}

export interface ConsoleMcpSettingsListMcpPeopleResponse {
  items: Array<McpPerson>;
}

export interface ConsoleMcpSettingsListTeamMcpConnectionsResponse {
  items: Array<McpTeamConnection>;
}

export interface ConsoleMcpSettingsSetMcpPersonAccessInput {
  access: McpPersonAccess;
}

export interface ConsoleMcpSettingsSetMcpPersonAccessResponse {
  access: McpPersonAccess;
  signedOut: number;
}

export interface ConsoleMcpSettingsSignOutTeamMcpConnectionResponse {
  signedOut: number;
}

export interface ConsoleMcpSettingsUpdateMcpSettingsInput {
  enabled?: boolean;
  writesEnabled?: boolean;
}

export interface ConsoleMcpSettingsUpdateMcpSettingsResponse {
  signedOut: number;
  enabled: boolean;
  writesEnabled: boolean;
  yourAccess: McpPersonAccess;
}

export interface ConsoleMcpTokenTokenResponse {
  active: boolean;
  clientId: string;
  scopes: Array<string>;
  userId: string;
  organizationId: string;
  persona: OrganizationPersona;
  resource: string;
  expiresAt: number;
}

export interface ConsoleMcpToolCallsListParams {
  limit?: number;
  cursor?: string;
  from?: string;
  to?: string;
  userId?: string;
  tool?: string;
  outcome?: 'DENIED' | 'ERROR' | 'SUCCESS';
}

export interface ConsoleMcpToolCallsListResponse {
  items: Array<McpToolCallEntry>;
  nextCursor: null | string;
}

export interface ConsoleMcpToolCallsMcpToolCallSummaryParams {
  from?: string;
  to?: string;
}

export interface ConsoleMcpToolCallsMcpToolCallSummaryResponse {
  from: string;
  to: string;
  totals: McpToolCallCounts;
  days: Array<
    McpToolCallCounts & {
      day: string;
    }
  >;
  tools: Array<
    McpToolCallCounts & {
      tool: string;
    }
  >;
  users: Array<
    McpToolCallCounts & {
      id: string;
      label: null | string;
    }
  >;
}

export interface ConsoleMembershipMemberLevelHistoryParams {
  limit?: number;
  cursor?: string;
}

export interface ConsoleMembershipMemberLevelHistoryResponse {
  items: Array<MembershipLevelChangeDto>;
  nextCursor: null | string;
}

export interface ConsoleMembershipMemberLevelResponse {
  mode: MembershipMode;
  level: MembershipCustomerLevel | null;
  progress: {
    rule: MembershipRule;
    total: number;
    countedSince: null | string;
    next: {
      id: string;
      name: string;
      target: number;
      remaining: number;
      multiplierBps: number;
    } | null;
    nextDownCheckAt: null | string;
  } | null;
}

export interface ConsoleMembershipMembershipSettingsResponse {
  mode: MembershipMode;
  rule: 'MANUAL' | 'MONEY_SPENT' | 'POINTS_EARNED' | 'PURCHASE_COUNT' | null;
  downgrade: MembershipDowngrade;
  levels: Array<MembershipLevelDto>;
}

export type ConsoleMembershipMembershipTemplatesResponse = Array<MembershipTemplateDto>;

export interface ConsoleMembershipPreviewMembershipInput {
  mode: MembershipMode;
  rule: 'MANUAL' | 'MONEY_SPENT' | 'POINTS_EARNED' | 'PURCHASE_COUNT' | null;
  downgrade: MembershipDowngrade;
  levels: Array<MembershipLevelInput>;
  removed?: Array<{
    levelId: string;
    moveToLevelId?: string | null;
  }>;
}

export interface ConsoleMembershipPreviewMembershipResponse {
  levels: Array<{
    name: string;
    customers: number;
  }>;
  withoutLevel: number;
}

export interface ConsoleMembershipRemoveManualLevelResponse {
  mode: MembershipMode;
  level: MembershipCustomerLevel | null;
  progress: {
    rule: MembershipRule;
    total: number;
    countedSince: null | string;
    next: {
      id: string;
      name: string;
      target: number;
      remaining: number;
      multiplierBps: number;
    } | null;
    nextDownCheckAt: null | string;
  } | null;
}

export interface ConsoleMembershipSetMemberLevelInput {
  levelId: string | null;
  reason?: string;
}

export interface ConsoleMembershipSetMemberLevelResponse {
  mode: MembershipMode;
  level: MembershipCustomerLevel | null;
  progress: {
    rule: MembershipRule;
    total: number;
    countedSince: null | string;
    next: {
      id: string;
      name: string;
      target: number;
      remaining: number;
      multiplierBps: number;
    } | null;
    nextDownCheckAt: null | string;
  } | null;
}

export interface ConsoleMembershipUpdateMembershipInput {
  mode: MembershipMode;
  rule: 'MANUAL' | 'MONEY_SPENT' | 'POINTS_EARNED' | 'PURCHASE_COUNT' | null;
  downgrade: MembershipDowngrade;
  levels: Array<MembershipLevelInput>;
  removed?: Array<{
    levelId: string;
    moveToLevelId?: string | null;
  }>;
}

export interface ConsoleMembershipUpdateMembershipResponse {
  mode: MembershipMode;
  rule: 'MANUAL' | 'MONEY_SPENT' | 'POINTS_EARNED' | 'PURCHASE_COUNT' | null;
  downgrade: MembershipDowngrade;
  levels: Array<MembershipLevelDto>;
}

export interface ConsoleNotificationsListParams {
  beforeSequence?: number;
  limit?: number;
  earlier?: boolean;
}

export interface ConsoleNotificationsListResponse {
  items: Array<Notification>;
  nextBeforeSequence: null | number;
  hasEarlier: boolean;
}

export interface ConsoleNotificationsMarkReadInput {
  upToSequence: number;
}

export interface ConsoleNotificationsMarkReadResponse {
  lastReadSequence: number;
}

export interface ConsoleNotificationsOpenItemsResponse {
  items: Array<OpenItem>;
}

export interface ConsoleNotificationsSummaryResponse {
  unread: number;
  openItems: OpenItemCounts;
  lastReadSequence: number;
}

export interface ConsoleOnboardingApplicationCheckInput {
  website: string;
  termsUrl: string;
  taxId?: string;
  nationalId?: string;
}

export interface ConsoleOnboardingApplicationCheckResponse {
  ok: boolean;
}

export interface ConsoleOnboardingCheckCardResponse {
  readable: boolean;
  issues: Array<string>;
}

export interface ConsoleOnboardingMarkNotificationsReadResponse {
  readAt: string;
}

export interface ConsoleOnboardingNotificationsResponse {
  items: Array<AccountNotification>;
  unreadCount: number;
  readAt: null | string;
}

export interface ConsoleOnboardingOnboardingStepInput {
  step: OnboardingWizardStep;
  organizationId?: string;
}

export interface ConsoleOnboardingOnboardingStepResponse {
  ok: boolean;
}

export interface ConsoleOnboardingOnboardingResponse {
  firstName: null | string;
  lastName: null | string;
  phoneNumber: null | string;
  phoneVerifiedAt: null | string;
  verifiedIdentity: {
    fullName: null | string;
    nationalIdLast4: string;
  } | null;
  organizationCount: number;
  organizationLimit: number;
}

export interface ConsoleOnboardingRegisteredBusinessResponse {
  taxId: string;
  name: string;
  internationalName: null | string;
  shortName: null | string;
  address: null | string;
  status: null | string;
}

export interface ConsoleOnboardingSendAuthorizationInput {
  representativeName: string;
  representativeNationalId: string;
}

export interface ConsoleOnboardingSendAuthorizationResponse {
  organizationId: string;
  organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
  nationalIdOnFile: boolean;
  verifiedIdentity: {
    fullName: null | string;
    nationalIdLast4: string;
  } | null;
  organizationStatus: string;
  verificationStatus: OrganizationVerificationStatus;
  verifiedAt: null | string;
  retryAt: null | string;
  latest: VerificationAttempt | null;
  certificate: RegistrationCertificate | null;
  reviewReason: null | string;
  authorization: AuthorizationPapers | null;
  consents: {
    BIOMETRIC_CHECK: IdentityConsent | null;
    REVIEW_PHOTOS: IdentityConsent | null;
    CERTIFICATE: IdentityConsent | null;
  };
}

export interface ConsoleOnboardingSendPhoneCodeInput {
  phoneNumber: string;
}

export interface ConsoleOnboardingSendPhoneCodeResponse {
  phoneNumber: string;
  expiresAt: string;
  resendAfter: string;
}

export interface ConsoleOnboardingSetConsentsInput {
  version: string;
  BIOMETRIC_CHECK?: boolean;
  REVIEW_PHOTOS?: boolean;
  CERTIFICATE?: boolean;
}

export interface ConsoleOnboardingSetConsentsResponse {
  organizationId: string;
  organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
  nationalIdOnFile: boolean;
  verifiedIdentity: {
    fullName: null | string;
    nationalIdLast4: string;
  } | null;
  organizationStatus: string;
  verificationStatus: OrganizationVerificationStatus;
  verifiedAt: null | string;
  retryAt: null | string;
  latest: VerificationAttempt | null;
  certificate: RegistrationCertificate | null;
  reviewReason: null | string;
  authorization: AuthorizationPapers | null;
  consents: {
    BIOMETRIC_CHECK: IdentityConsent | null;
    REVIEW_PHOTOS: IdentityConsent | null;
    CERTIFICATE: IdentityConsent | null;
  };
}

export interface ConsoleOnboardingSetProfileInput {
  firstName: string;
  lastName: string;
}

export interface ConsoleOnboardingSetProfileResponse {
  firstName: string;
  lastName: string;
  fullName: string;
}

export interface ConsoleOnboardingSubmitVerificationInput {
  token: string;
  mirrored?: string;
  nationalId?: string;
}

export interface ConsoleOnboardingSubmitVerificationResponse {
  organizationId: string;
  organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
  nationalIdOnFile: boolean;
  verifiedIdentity: {
    fullName: null | string;
    nationalIdLast4: string;
  } | null;
  organizationStatus: string;
  verificationStatus: OrganizationVerificationStatus;
  verifiedAt: null | string;
  retryAt: null | string;
  latest: VerificationAttempt | null;
  certificate: RegistrationCertificate | null;
  reviewReason: null | string;
  authorization: AuthorizationPapers | null;
  consents: {
    BIOMETRIC_CHECK: IdentityConsent | null;
    REVIEW_PHOTOS: IdentityConsent | null;
    CERTIFICATE: IdentityConsent | null;
  };
}

export interface ConsoleOnboardingUploadCertificateResponse {
  organizationId: string;
  organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
  nationalIdOnFile: boolean;
  verifiedIdentity: {
    fullName: null | string;
    nationalIdLast4: string;
  } | null;
  organizationStatus: string;
  verificationStatus: OrganizationVerificationStatus;
  verifiedAt: null | string;
  retryAt: null | string;
  latest: VerificationAttempt | null;
  certificate: RegistrationCertificate | null;
  reviewReason: null | string;
  authorization: AuthorizationPapers | null;
  consents: {
    BIOMETRIC_CHECK: IdentityConsent | null;
    REVIEW_PHOTOS: IdentityConsent | null;
    CERTIFICATE: IdentityConsent | null;
  };
}

export interface ConsoleOnboardingVerificationChallengeResponse {
  challengeId: string;
  actions: Array<string>;
  expiresAt: string;
  token: string;
}

export interface ConsoleOnboardingVerificationStateResponse {
  organizationId: string;
  organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
  nationalIdOnFile: boolean;
  verifiedIdentity: {
    fullName: null | string;
    nationalIdLast4: string;
  } | null;
  organizationStatus: string;
  verificationStatus: OrganizationVerificationStatus;
  verifiedAt: null | string;
  retryAt: null | string;
  latest: VerificationAttempt | null;
  certificate: RegistrationCertificate | null;
  reviewReason: null | string;
  authorization: AuthorizationPapers | null;
  consents: {
    BIOMETRIC_CHECK: IdentityConsent | null;
    REVIEW_PHOTOS: IdentityConsent | null;
    CERTIFICATE: IdentityConsent | null;
  };
}

export interface ConsoleOnboardingVerifyPhoneInput {
  phoneNumber: string;
  code: string;
}

export interface ConsoleOnboardingVerifyPhoneResponse {
  phoneNumber: string;
  phoneVerifiedAt: string;
}

export interface ConsoleOnboardingVerifyWithIdentityResponse {
  organizationId: string;
  organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
  nationalIdOnFile: boolean;
  verifiedIdentity: {
    fullName: null | string;
    nationalIdLast4: string;
  } | null;
  organizationStatus: string;
  verificationStatus: OrganizationVerificationStatus;
  verifiedAt: null | string;
  retryAt: null | string;
  latest: VerificationAttempt | null;
  certificate: RegistrationCertificate | null;
  reviewReason: null | string;
  authorization: AuthorizationPapers | null;
  consents: {
    BIOMETRIC_CHECK: IdentityConsent | null;
    REVIEW_PHOTOS: IdentityConsent | null;
    CERTIFICATE: IdentityConsent | null;
  };
}

export interface ConsoleOrganizationSlugsCheckSlugParams {
  slug?: string;
  name?: string;
}

export interface ConsoleOrganizationSlugsCheckSlugResponse {
  slug: null | string;
  available: boolean;
  reason: 'INVALID' | 'RESERVED' | 'TAKEN' | null;
  suggestions: Array<string>;
}

export interface ConsoleOrganizationsAcceptResponse {
  organizationId: string;
}

export type ConsoleOrganizationsApplicationsResponse = Array<{
  reason: null | string;
  slug: string;
  editable?: boolean;
  priorRejections?: Array<PriorRejection>;
  requestedById: string;
  id: string;
  organizationId: string;
  name: string;
  status: 'APPROVED' | 'CANCELLED' | 'PENDING' | 'REJECTED';
  createdAt: string;
  applicantEmail: string;
  organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
  representativeName: null | string;
  legalName: null | string;
  taxId: null | string;
  nationalIdLast4: null | string;
  verificationStatus: 'IN_REVIEW' | 'NOT_VERIFIED' | 'REJECTED' | 'VERIFIED';
  termsUrl: null | string;
  description: null | string;
  address: null | string;
  website: null | string;
  initialOwnerName: null | string;
  initialOwnerEmail: null | string;
}>;

export interface ConsoleOrganizationsApplyInput {
  name: string;
  slug: string;
  organizationType: OrganizationType;
  termsUrl: string;
  description: string;
  website: string;
  address?: string;
  legalName?: string;
  taxId?: string;
  representativeName?: string;
  nationalId?: string;
}

export interface ConsoleOrganizationsApplyResponse {
  id: string;
  organizationId: string;
  verificationStatus: 'IN_REVIEW' | 'NOT_VERIFIED' | 'REJECTED' | 'VERIFIED';
}

export interface ConsoleOrganizationsChangeSlugInput {
  slug: string;
}

export interface ConsoleOrganizationsChangeSlugResponse {
  slug: string;
  previousSlug: string;
  redirectUntil: string;
}

export interface ConsoleOrganizationsEditApplicationInput {
  name: string;
  slug: string;
  organizationType: OrganizationType;
  termsUrl: string;
  description: string;
  website: string;
  address?: string;
  legalName?: string;
  taxId?: string;
  representativeName?: string;
  nationalId?: string;
}

export interface ConsoleOrganizationsEditApplicationResponse {
  id: string;
  organizationId: string;
  verificationStatus: 'NOT_VERIFIED' | 'VERIFIED';
}

export type ConsoleOrganizationsInvitationsResponse = Array<ConsoleInvitation>;

export interface ConsoleOrganizationsInviteInput {
  email: string;
  persona?: 'BUSINESS_DEVELOPER' | 'BUSINESS_OWNER';
}

export interface ConsoleOrganizationsInviteResponse {
  token: string;
  id: string;
  email: string;
  persona: 'BUSINESS_DEVELOPER' | 'BUSINESS_OWNER';
  status: 'ACCEPTED' | 'EXPIRED' | 'PENDING' | 'REVOKED';
  expiresAt: string;
  emailDelivery: 'FAILED' | 'SENDING' | 'SENT' | null;
}

export interface ConsoleOrganizationsOrganizationResponse {
  status: 'ACTIVE' | 'ARCHIVED' | 'PENDING_APPROVAL' | 'SUSPENDED';
  persona: 'BUSINESS_DEVELOPER' | 'BUSINESS_OWNER';
  program: ProgramTerms | null;
  nationalIdLast4?: string;
  id: string;
  name: string;
  slug: string;
  legalName: null | string;
  taxId: null | string;
  organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
  representativeName: null | string;
  logoUrl: null | string;
  termsUrl: null | string;
  description: null | string;
  address: null | string;
  website: null | string;
  verificationStatus: 'IN_REVIEW' | 'NOT_VERIFIED' | 'REJECTED' | 'VERIFIED';
  voucherApprovalRequired: boolean;
  timeZone: string;
  currency: string;
}

export interface ConsoleOrganizationsProfileInput {
  name?: string;
  logoUrl?: null | string;
  termsUrl?: string;
  description?: string;
  website?: string;
}

export interface ConsoleOrganizationsProfileResponse {
  updated: boolean;
}

export interface ConsoleOrganizationsResendInvitationResponse {
  token: string;
  id: string;
  email: string;
  persona: 'BUSINESS_DEVELOPER' | 'BUSINESS_OWNER';
  status: 'ACCEPTED' | 'EXPIRED' | 'PENDING' | 'REVOKED';
  expiresAt: string;
  emailDelivery: 'FAILED' | 'SENDING' | 'SENT' | null;
}

export interface ConsoleOrganizationsRevokeResponse {
  revoked: boolean;
}

export interface ConsoleOrganizationsSetSignInOriginsInput {
  origins: Array<string>;
}

export interface ConsoleOrganizationsSetSignInOriginsResponse {
  origins: Array<string>;
}

export interface ConsoleOrganizationsSetSignInProfileFieldsInput {
  fields: Array<
    | 'ADDRESS'
    | 'DATE_OF_BIRTH'
    | 'GENDER'
    | 'MARITAL_STATUS'
    | 'MARKETING_EMAIL'
    | 'MARKETING_SMS'
    | 'MARKETING_ZALO'
    | 'MONTHLY_INCOME'
    | 'OCCUPATION'
  >;
}

export interface ConsoleOrganizationsSetSignInProfileFieldsResponse {
  fields: Array<
    | 'ADDRESS'
    | 'DATE_OF_BIRTH'
    | 'GENDER'
    | 'MARITAL_STATUS'
    | 'MARKETING_EMAIL'
    | 'MARKETING_SMS'
    | 'MARKETING_ZALO'
    | 'MONTHLY_INCOME'
    | 'OCCUPATION'
  >;
}

export interface ConsoleOrganizationsSettingsInput {
  voucherApprovalRequired?: boolean;
  timeZone?: string;
  currency?: string;
}

export interface ConsoleOrganizationsSettingsResponse {
  updated: boolean;
}

export interface ConsoleOrganizationsSetupSummaryResponse {
  items: Array<ConsoleSetupItem>;
}

export interface ConsoleOrganizationsSignInOriginsResponse {
  origins: Array<string>;
}

export interface ConsoleOrganizationsSignInProfileFieldsResponse {
  fields: Array<
    | 'ADDRESS'
    | 'DATE_OF_BIRTH'
    | 'GENDER'
    | 'MARITAL_STATUS'
    | 'MARKETING_EMAIL'
    | 'MARKETING_SMS'
    | 'MARKETING_ZALO'
    | 'MONTHLY_INCOME'
    | 'OCCUPATION'
  >;
}

export interface ConsoleOrganizationsStaffAccessInput {
  status?: 'ACTIVE' | 'SUSPENDED';
  persona?: 'BUSINESS_DEVELOPER' | 'BUSINESS_OWNER';
}

export interface ConsoleOrganizationsStaffAccessResponse {
  updated: boolean;
}

export type ConsoleOrganizationsStaffResponse = Array<{
  persona: 'BUSINESS_DEVELOPER' | 'BUSINESS_OWNER';
  founder: boolean;
  id: string;
  fullName: string;
  email: string;
  status: string;
}>;

export interface ConsoleOrganizationsWithdrawApplicationResponse {
  id: string;
  organizationId: string;
  status: string;
}

export interface ConsoleRefundPolicyCurrentResponse {
  reason: string;
  createdByUserId: null | string;
  createdByCredentialId: null | string;
  createdAt: null | string;
  version: number;
  allowUnused: boolean;
  allowExpired: boolean;
  allowRedeemed: boolean;
  restockUnused: boolean;
  refundWindowDays: null | number;
}

export interface ConsoleRefundPolicyHistoryParams {
  limit?: number;
  beforeVersion?: number;
}

export type ConsoleRefundPolicyHistoryResponse = Array<VoucherRefundPolicyDto>;

export interface ConsoleRefundPolicyPublishInput {
  reason: string;
  allowUnused: boolean;
  allowExpired: boolean;
  allowRedeemed: boolean;
  restockUnused: boolean;
  refundWindowDays: null | number;
}

export type ConsoleRefundPolicyPublishResponse = VoucherRefundPolicyDto;

export interface ConsoleRequestLogsDetailResponse {
  errorBody: unknown;
  transactions: Array<TransactionNow>;
  requestId: string;
  method: string;
  route: string;
  path: string;
  statusCode: number;
  latencyMs: number;
  category: RequestLogCategory;
  errorCode: null | string;
  errorMessage: null | string;
  credential: RequestLogCredentialRef;
  userAgent: null | string;
  createdAt: string;
}

export interface ConsoleRequestLogsErrorsParams {
  from?: string;
  to?: string;
  credentialId?: string;
  environment?: 'LIVE' | 'SANDBOX';
  category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
  method?: string;
  status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
  route?: string;
}

export type ConsoleRequestLogsErrorsResponse = Array<RequestLogErrorGroup>;

export interface ConsoleRequestLogsListParams {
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
}

export interface ConsoleRequestLogsListResponse {
  items: Array<RequestLogEntry>;
  page: number;
  limit: number;
  total: number;
}

export interface ConsoleRequestLogsSummaryParams {
  from?: string;
  to?: string;
  credentialId?: string;
  environment?: 'LIVE' | 'SANDBOX';
  category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
  method?: string;
  status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
  route?: string;
}

export interface ConsoleRequestLogsSummaryResponse {
  from: string;
  to: string;
  totals: RequestLogStats;
  byCategory: Array<
    RequestLogStats & {
      category: RequestLogCategory;
    }
  >;
  byRoute: Array<
    RequestLogStats & {
      method: string;
      route: string;
    }
  >;
  byCredential: Array<
    RequestLogStats & {
      credential: RequestLogCredentialRef;
    }
  >;
}

export interface ConsoleRequestLogsTailParams {
  cursor?: string;
  environment?: 'LIVE' | 'SANDBOX';
  method?: string;
  status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
  credentialId?: string;
  category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
  route?: string;
}

export interface ConsoleRequestLogsTailResponse {
  items: Array<RequestLogEntry>;
  cursor: string;
}

export interface ConsoleRequestLogsTimeseriesParams {
  interval?: '15m' | '1d' | '1h' | '1m' | '5m';
  from?: string;
  to?: string;
  credentialId?: string;
  environment?: 'LIVE' | 'SANDBOX';
  category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
  method?: string;
  status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
  route?: string;
}

export interface ConsoleRequestLogsTimeseriesResponse {
  from: string;
  to: string;
  interval: RequestLogInterval;
  buckets: Array<RequestLogBucket>;
}

export interface ConsoleRewardsApproveInput {
  approvalRequestId: string;
}

export type ConsoleRewardsApproveResponse = VoucherDto;

export interface ConsoleRewardsCopiesParams {
  status?: string;
  serial?: string;
  limit?: number;
  cursor?: string;
}

export interface ConsoleRewardsCopiesResponse {
  items: Array<VoucherCopyDto>;
  nextCursor: null | string;
}

export interface ConsoleRewardsCreateInput {
  pointsCost: number;
  status?: string;
  code: string;
  metadata?: Record_string_unknown;
  title: string;
  campaignId?: string;
  description?: string;
  discountType?: 'FIXED_AMOUNT' | 'FREE_ITEM' | 'PERCENTAGE';
  discountValue?: string;
  terms?: Record_string_unknown;
  totalSupply?: number | null;
  perMemberLimit?: number | null;
  startsAt?: null | string;
  expiresAt?: null | string;
  validForDays?: null | number;
}

export type ConsoleRewardsCreateResponse = VoucherDto;

export type ConsoleRewardsDetailResponse = VoucherDto;

export interface ConsoleRewardsEndInput {
  refundUnused?: boolean;
  dryRun?: boolean;
}

export interface ConsoleRewardsEndResponse {
  dryRun: boolean;
  voucher: VoucherDto;
  copies: VoucherEndCopies;
  refunded: number;
  notRefunded: Array<VoucherEndNotRefunded>;
}

export interface ConsoleRewardsGiveInput {
  organizationEndUserId: string;
  reason: string;
  idempotencyKey: string;
}

export interface ConsoleRewardsGiveResponse {
  isSandbox?: boolean;
  refundPolicy?: VoucherRefundPolicySnapshot;
  voucherOwnershipId: string;
  voucherId: string;
  organizationEndUserId: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  pointsDeducted: number;
  pointsCost?: number;
  transactionId?: null | string;
  digest?: null | string;
  transactionBytes?: null | string;
  claimedAt: string;
  expiresAt?: null | string;
  reissuedFromOwnershipId?: null | string;
}

export type ConsoleRewardsListResponse = Array<VoucherDto>;

export interface ConsoleRewardsRejectInput {
  approvalRequestId: string;
  reason: string;
}

export type ConsoleRewardsRejectResponse = VoucherDto;

export type ConsoleRewardsSubmitResponse = VoucherDto;

export interface ConsoleRewardsUpdateInput {
  code?: string;
  metadata?: Record_string_unknown;
  title?: string;
  description?: string;
  pointsCost?: number;
  discountType?: 'FIXED_AMOUNT' | 'FREE_ITEM' | 'PERCENTAGE';
  discountValue?: string;
  terms?: Record_string_unknown;
  totalSupply?: number | null;
  perMemberLimit?: number | null;
  startsAt?: null | string;
  expiresAt?: null | string;
  validForDays?: null | number;
  status?: 'ACTIVE' | 'DRAFT' | 'PAUSED';
  expectedUpdatedAt?: string;
}

export type ConsoleRewardsUpdateResponse = VoucherDto;

export type ConsoleRewardsWithdrawResponse = VoucherDto;

export interface ConsoleSandboxBalanceResponse {
  isSandbox?: boolean;
  organizationEndUserId: string;
  confirmedBalance: number;
  pendingEarn: number;
  pendingRedemption: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  asOfCheckpoint: null | string;
  observedAt: string;
  stale: boolean;
  creditAccountId: null | string;
}

export interface ConsoleSandboxEarnInput {
  purchaseAmount: number;
  campaignId?: string;
  idempotencyKey?: string;
  credentialId?: string;
}

export interface ConsoleSandboxEarnResponse {
  isSandbox?: boolean;
  transactionId: string;
  organizationEndUserId: string;
  purchaseAmount: null | number;
  estimatedPoints: null | number;
  pointsEarned: null | number;
  newBalance: number;
  status: LoyaltyTxStatus;
  idempotencyKey: string;
  multiplierBps?: number;
  level?: LoyaltyTransactionLevel | null;
}

export interface ConsoleSandboxRedeemInput {
  pointsAmount: number;
  discountAmount: number;
  currency: string;
  orderReference?: string;
  idempotencyKey?: string;
  credentialId?: string;
}

export interface ConsoleSandboxRedeemResponse {
  isSandbox?: boolean;
  transactionId: string;
  organizationEndUserId: string;
  pointsRedeemed: number;
  newBalance: number;
  status: LoyaltyTxStatus;
  blockchainDigest: string;
}

export interface ConsoleSandboxResetResponse {
  isSandbox: boolean;
  balancesCleared: number;
  transactionsCleared: number;
  vouchersCleared: number;
}

export interface ConsoleSandboxTransactionsParams {
  limit?: string;
  cursor?: string;
  type?: 'ADJUSTMENT' | 'EARN' | 'EXPIRY' | 'REDEEM' | 'REVERSAL' | 'TRANSFER';
  status?: 'AWAITING_BUDGET' | 'CONFIRMED' | 'FAILED' | 'PENDING' | 'REVERSED';
  memberId?: string;
  credentialId?: string;
  receiptReference?: string;
  from?: string;
  to?: string;
}

export interface ConsoleSandboxTransactionsResponse {
  items: Array<LoyaltyTransactionDto>;
  nextCursor: null | string;
}

export type ConsoleSetupItemKey =
  | 'apiKey'
  | 'campaign'
  | 'membershipLevels'
  | 'pointsRules'
  | 'signInOrigin'
  | 'team'
  | 'voucher'
  | 'webhook';

export interface ConsoleTraceTraceParams {
  key: string;
}

export type ConsoleTraceTraceResponse =
  | {
      status: string;
      key: string;
    }
  | {
      status: string;
      key: string;
      matchedAs: TraceKeyKind;
      choices: Array<TraceChoice>;
    }
  | {
      status: string;
      key: string;
      matchedAs: TraceKeyKind;
      trace: Trace;
    };

export interface ConsoleVoucherBatchesActivateInput {
  seen?: Array<VoucherSeen>;
}

export interface ConsoleVoucherBatchesActivateResponse {
  batch: VoucherBatchDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export interface ConsoleVoucherBatchesArchiveResponse {
  batch: VoucherBatchDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export interface ConsoleVoucherBatchesCreateInput {
  name?: string;
  items: Array<VoucherBatchItem>;
  dryRun?: boolean;
  campaignId?: string;
}

export interface ConsoleVoucherBatchesCreateResponse {
  dryRun: boolean;
  batch: VoucherBatchDto | null;
  items: Array<VoucherBatchItemResult>;
}

export interface ConsoleVoucherBatchesDetailResponse {
  vouchers: Array<VoucherDto>;
  id: string;
  organizationId: string;
  name: null | string;
  source: VoucherBatchSource;
  createdBy: {
    type: 'API_CREDENTIAL' | 'USER';
    id: string;
  } | null;
  createdAt: string;
  archivedAt: null | string;
  statusCounts: VoucherBatchStatusCounts;
}

export interface ConsoleVoucherBatchesListParams {
  includeArchived?: 'false' | 'true';
}

export type ConsoleVoucherBatchesListResponse = Array<VoucherBatchDto>;

export interface ConsoleVoucherBatchesPauseResponse {
  batch: VoucherBatchDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export interface ConsoleVoucherBatchesResumeResponse {
  batch: VoucherBatchDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export interface ConsoleWebhooksChangeEndpointUrlInput {
  url: string;
}

export interface ConsoleWebhooksChangeEndpointUrlResponse {
  id: string;
  organizationId: string;
  url: string;
  description: null | string;
  status: 'ACTIVE' | 'DISABLED';
  eventTypes: Array<string> | null;
  disabledReason: string | null;
  failingSince: string | null;
  previousSecretExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConsoleWebhooksDeleteEndpointResponse {
  id: string;
  deleted: boolean;
}

export interface ConsoleWebhooksDisableEndpointResponse {
  id: string;
  organizationId: string;
  url: string;
  description: null | string;
  status: 'ACTIVE' | 'DISABLED';
  eventTypes: Array<string> | null;
  disabledReason: string | null;
  failingSince: string | null;
  previousSecretExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConsoleWebhooksEnableEndpointResponse {
  id: string;
  organizationId: string;
  url: string;
  description: null | string;
  status: 'ACTIVE' | 'DISABLED';
  eventTypes: Array<string> | null;
  disabledReason: string | null;
  failingSince: string | null;
  previousSecretExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ConsoleWebhooksListAttemptsResponse = Array<{
  id: string;
  deliveryId: string;
  attemptNumber: number;
  attemptedAt: string;
  responseStatus: null | number;
  durationMs: number;
  responseBody: null | string;
  error: null | string;
}>;

export interface ConsoleWebhooksListDeliveriesParams {
  endpointId?: string;
  eventType?: string;
  status?: string;
  limit?: string;
}

export type ConsoleWebhooksListDeliveriesResponse = Array<WebhookDeliveryWithEvent>;

export type ConsoleWebhooksListEndpointsResponse = Array<{
  id: string;
  organizationId: string;
  url: string;
  description: null | string;
  status: 'ACTIVE' | 'DISABLED';
  eventTypes: Array<string> | null;
  disabledReason: string | null;
  failingSince: string | null;
  previousSecretExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}>;

export interface ConsoleWebhooksRegisterEndpointInput {
  url: string;
  description?: string;
  eventTypes?: Array<string> | null;
}

export interface ConsoleWebhooksRegisterEndpointResponse {
  secret: string;
  id: string;
  organizationId: string;
  url: string;
  description: null | string;
  status: 'ACTIVE' | 'DISABLED';
  eventTypes: Array<string> | null;
  disabledReason: string | null;
  failingSince: string | null;
  previousSecretExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConsoleWebhooksReplayDeliveriesInput {
  since: string;
}

export interface ConsoleWebhooksReplayDeliveriesResponse {
  replayed: number;
  more: boolean;
}

export type ConsoleWebhooksReplayDeliveryResponse = WebhookDeliveryWithEvent;

export interface ConsoleWebhooksRotateSecretResponse {
  secret: string;
  id: string;
  organizationId: string;
  url: string;
  description: null | string;
  status: 'ACTIVE' | 'DISABLED';
  eventTypes: Array<string> | null;
  disabledReason: string | null;
  failingSince: string | null;
  previousSecretExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConsoleWebhooksSendTestEventInput {
  message: string;
}

export interface ConsoleWebhooksSendTestEventResponse {
  endpointId: string;
  eventType: string;
  status: string;
  eventId: string;
  deliveryId: string;
}

export interface ConsoleWebhooksUpdateEndpointInput {
  eventTypes?: Array<unknown> | null;
  description?: string | null;
}

export interface ConsoleWebhooksUpdateEndpointResponse {
  id: string;
  organizationId: string;
  url: string;
  description: null | string;
  status: 'ACTIVE' | 'DISABLED';
  eventTypes: Array<string> | null;
  disabledReason: string | null;
  failingSince: string | null;
  previousSecretExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreditsCancelRedemptionResponse {
  isSandbox?: boolean;
  transactionId: string;
  idempotencyKey: string;
  status: string;
  failureCode: string;
}

export interface CreditsEarnInput {
  organizationEndUserId: string;
  purchaseAmount: number;
  idempotencyKey: string;
  receiptReference?: string;
  metadata?: Record_string_unknown;
  campaignId?: string;
}

export interface CreditsEarnResponse {
  isSandbox?: boolean;
  transactionId: string;
  organizationEndUserId: string;
  purchaseAmount: null | number;
  estimatedPoints: null | number;
  pointsEarned: null | number;
  newBalance: number;
  status: LoyaltyTxStatus;
  idempotencyKey: string;
  multiplierBps?: number;
  level?: LoyaltyTransactionLevel | null;
}

export interface CreditsFinalizePosRedemptionInput {
  digest: string;
  signature: string;
}

export interface CreditsFinalizePosRedemptionResponse {
  isSandbox?: boolean;
  transactionId: string;
  organizationEndUserId: string;
  pointsRedeemed: number;
  newBalance: number;
  status: LoyaltyTxStatus;
  blockchainDigest: string;
}

export interface CreditsGetBalanceParams {
  programId?: string;
}

export interface CreditsGetBalanceResponse {
  isSandbox?: boolean;
  organizationEndUserId: string;
  confirmedBalance: number;
  pendingEarn: number;
  pendingRedemption: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  asOfCheckpoint: null | string;
  observedAt: string;
  stale: boolean;
  creditAccountId: null | string;
}

export interface CreditsGetBudgetResponse {
  organizationId: string;
  remaining: number;
  initialBudget: number;
  capacity: number;
  budgetCap: number;
  topUpHeadroom: number;
  warningThreshold: null | number;
  usedPercent: number;
  awaiting: IssuanceBudgetAwaiting;
  shards: Array<IssuanceBudgetShard>;
  recentTopUps: Array<IssuanceBudgetTopUp>;
  observedAt: string;
}

export interface CreditsGetOrganizationTransactionsParams {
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
}

export interface CreditsGetOrganizationTransactionsResponse {
  items: Array<LoyaltyTransactionDto>;
  nextCursor: null | string;
}

export interface CreditsGetProgramRulesResponse {
  current: ProgramRulesVersion;
  upcoming: Array<ProgramRulesVersion>;
  history: Array<ProgramRulesVersion>;
}

export interface CreditsGetProgramResponse {
  programId: string;
  status: string;
  programControlId: string;
  earnBps: number;
  expiryMs: number;
  pointValueVnd: number;
  pendingPointValue: {
    vnd: number;
    effectiveAt: string;
  } | null;
  provisionedAt: string;
  policyStatus: 'MATCH' | 'MISMATCH' | 'UNAVAILABLE';
  policy: ProgramPolicyEvidence | null;
}

export interface CreditsGetReconciliationResponse {
  organizationEndUserId: string;
  status: BalanceReconciliationStatus;
  creditAccountId: null | string;
  recordedBalance: number;
  ledgerBalance: null | number;
  difference: null | number;
  checkedAt: string;
}

export interface CreditsGetTransactionsParams {
  limit?: string;
  cursor?: string;
  from?: string;
  to?: string;
}

export interface CreditsGetTransactionsResponse {
  items: Array<LoyaltyTransactionDto>;
  nextCursor: null | string;
}

export interface CreditsReservePosRedemptionInput {
  organizationEndUserId: string;
  pointsAmount: number;
  idempotencyKey: string;
  orderReference: string;
  discountAmount: number;
  currency: string;
}

export interface CreditsReservePosRedemptionResponse {
  isSandbox?: boolean;
  transactionId: string;
  digest: null | string;
  transactionBytes: null | string;
  status: LoyaltyTxStatus;
  idempotencyKey: string;
}

export interface CreditsReverseTransactionInput {
  idempotencyKey: string;
  reason: string;
}

export interface CreditsReverseTransactionResponse {
  isSandbox?: boolean;
  reversalTransactionId: string;
  reversedTransactionId: string;
  organizationEndUserId: string;
  pointsAmount: number;
  newBalance: number;
  idempotencyKey: string;
}

export interface CustomerPhoneConfirmInput {
  customerToken: string;
  phoneNumber: string;
  code: string;
}

export interface CustomerPhoneConfirmResponse {
  phoneNumber: string;
  phoneVerifiedAt: string;
}

export interface CustomerPhoneSendInput {
  customerToken: string;
  phoneNumber: string;
  consent: boolean;
}

export interface CustomerPhoneSendResponse {
  phoneNumber: string;
  expiresAt: string;
  resendAfter: string;
}

export interface CustomerVerificationVerifyInput {
  idToken: string;
}

export interface CustomerVerificationVerifyResponse {
  endUserId: null | string;
  suiAddress: string;
  memberId: null | string;
  active: boolean;
}

export type DisputeKind = 'NOT_CREDITED' | 'NOT_ME' | 'RETURNED' | 'VOUCHER_BROKEN';

export type DisputeStatus = 'OPEN' | 'REJECTED' | 'RESOLVED';

export interface EventsListParams {
  after?: string;
  limit?: string;
}

export type EventsListResponse =
  | {
      items: Array<{
        id: string;
        sequence: number;
        type: string;
        data: unknown;
        occurredAt: string;
      }>;
      nextAfter: null | number;
    }
  | {
      items: Array<{
        id: string;
        sequence: number;
        type: string;
        data: unknown;
        occurredAt: string;
      }>;
      nextAfter: null;
      isSandbox: boolean;
    };

export type EvidenceArchiveStatus = 'ARCHIVED' | 'DISABLED' | 'MISMATCH' | 'PENDING' | 'SKIPPED';

export interface EvidenceDriveCallbackParams {
  code: string;
  state: string;
  error: string;
}

export type EvidenceDriveState = 'BROKEN' | 'CHOOSING_FOLDER' | 'CONNECTED' | 'NOT_CONNECTED';

export type EvidencePeriodStatus = 'SEALED' | 'SEALING';

export type EvidenceVoucherFactKind = 'CLAIM' | 'GRANT' | 'REFUND' | 'USE';

export type Exclude = 'EXPIRED' | 'GRACE';

export type ExportDataset =
  'audit-log' | 'members' | 'program-report' | 'transactions' | 'vouchers';

export type ExportJobStatus = 'EXPIRED' | 'FAILED' | 'QUEUED' | 'READY' | 'RUNNING';

export type Extract = 'MATCHED' | 'UNMATCHED';

export type FounderChangeState =
  'APPLIED' | 'AWAITING_VERIFICATION' | 'CANCELLED' | 'PENDING' | 'REJECTED';

export type GovernanceRequestStatus = 'APPROVED' | 'CANCELLED' | 'PENDING' | 'REJECTED';

export type GovernanceRequestType =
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

export interface HealthCheckResponse {
  status: HealthStatus;
  checkedAt: string;
  checks: HealthChecks;
}

export type HealthStatus = 'degraded' | 'down' | 'ok';

export interface IdentityCompleteInput {
  requestId: string;
  credential: string;
}

export type IdentityCompleteResponse = CustomerSignInResult | CustomerSignInPhoneRequired;

export interface IdentityPageParams {
  organizationId: string;
  origin: string;
  ephemeralPublicKey: string;
}

export type IdentityPageResponse = string;

export interface IdentitySendPhoneCodeInput {
  requestId: string;
  phoneNumber: string;
  consent: boolean;
  displayName?: string;
  dateOfBirth?: string;
  gender?: 'FEMALE' | 'MALE' | 'OTHER';
  address?: string;
  occupation?: string;
  monthlyIncome?:
    'FROM_10M_TO_20M' | 'FROM_20M_TO_50M' | 'FROM_5M_TO_10M' | 'OVER_50M' | 'UNDER_5M';
  maritalStatus?: 'DIVORCED' | 'MARRIED' | 'SINGLE' | 'WIDOWED';
  marketingEmail?: boolean;
  marketingSms?: boolean;
  marketingZalo?: boolean;
}

export interface IdentitySendPhoneCodeResponse {
  phoneNumber: string;
  expiresAt: string;
  resendAfter: string;
}

export interface IdentityVerifyPhoneInput {
  requestId: string;
  code: string;
}

export type IdentityVerifyPhoneResponse = CustomerSignInResult;

export type LedgerRecordStatus = 'CONFIRMED' | 'FAILED' | 'PENDING';

export interface LicenseReadResponse {
  organizationId: string;
  license: LicenseDto | null;
  usage: LicenseUsage | null;
}

export type LicenseOrderState = 'CANCELED' | 'EXPIRED' | 'PAID' | 'PENDING';

export type LicenseSource = 'ADMIN' | 'MIGRATION' | 'PURCHASE' | 'TRIAL';

export type LicenseState = 'ACTIVE' | 'EXPIRED' | 'GRACE';

export type LicenseTier = 'ENTERPRISE' | 'GROWTH' | 'STARTER' | 'TRIAL';

export type LoyaltyTxStatus = 'AWAITING_BUDGET' | 'CONFIRMED' | 'FAILED' | 'PENDING' | 'REVERSED';

export type LoyaltyTxType = 'ADJUSTMENT' | 'EARN' | 'EXPIRY' | 'REDEEM' | 'REVERSAL' | 'TRANSFER';

export interface McpOAuthAuthorizeParams {
  response_type?: unknown;
  client_id?: unknown;
  redirect_uri?: unknown;
  code_challenge?: unknown;
  code_challenge_method?: unknown;
  state?: unknown;
  scope?: unknown;
  resource?: unknown;
}

export type McpOAuthAuthorizeResponse = string;

export interface McpOAuthGoogleInput {
  requestId?: string;
  credential?: string;
}

export type McpOAuthGoogleResponse =
  | {
      redirectTo: string;
    }
  | {
      organizations: Array<{
        organizationId: string;
        name: string;
        persona: OrganizationPersona;
      }>;
    };

export interface McpOAuthMetadataResponse {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint: string;
  revocation_endpoint: string;
  response_types_supported: Array<string>;
  grant_types_supported: Array<string>;
  code_challenge_methods_supported: Array<string>;
  token_endpoint_auth_methods_supported: Array<string>;
  revocation_endpoint_auth_methods_supported: Array<string>;
  scopes_supported: Array<string>;
}

export interface McpOAuthOrganizationInput {
  requestId?: string;
  organizationId?: string;
  allowWrite?: boolean;
}

export type McpOAuthOrganizationResponse =
  | {
      redirectTo: string;
    }
  | {
      organizations: Array<{
        organizationId: string;
        name: string;
        persona: OrganizationPersona;
      }>;
    };

export type McpOAuthRegisterInput = Record_string_unknown;

export interface McpOAuthRegisterResponse {
  client_id: string;
  client_id_issued_at: number;
  client_name: string;
  redirect_uris: Array<string>;
  grant_types: Array<string>;
  response_types: Array<string>;
  token_endpoint_auth_method: string;
}

export type McpOAuthRevokeInput = Record_string_unknown;

export type McpOAuthRevokeResponse = Record<string, never>;

export type McpOAuthTokenInput = Record_string_unknown;

export interface McpOAuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

export type McpPersonAccess = 'ALLOWED' | 'BLOCKED' | 'READ_ONLY';

export type McpToolCallOutcome = 'DENIED' | 'ERROR' | 'SUCCESS';

export interface MemberPortalActivityParams {
  before: unknown;
  limit: unknown;
}

export interface MemberPortalActivityResponse {
  items: Array<MemberPortalActivity>;
  nextCursor: null | string;
}

export interface MemberPortalDisputeEvidenceResponse {
  disputeId: string;
  steps: Array<MemberDisputeEvidenceStep>;
}

export interface MemberPortalFileDisputeInput {
  kind: 'NOT_CREDITED' | 'NOT_ME' | 'RETURNED' | 'VOUCHER_BROKEN';
  transactionId?: string;
  voucherOwnershipId?: string;
  orderReference?: string;
  purchasedOn?: string;
  purchaseAmount?: number;
  note?: string;
}

export type MemberPortalFileDisputeResponse = MemberPortalDispute;

export interface MemberPortalListDisputesResponse {
  disputes: Array<MemberPortalDispute>;
}

export interface MemberPortalProfileResponse {
  displayName: null | string;
  email: null | string;
  avatarUrl: null | string;
  phoneNumber: null | string;
}

export interface MemberPortalProgramsResponse {
  programs: Array<MemberPortalProgram>;
}

export interface MemberPortalSetMarketingInput {
  channel: 'EMAIL' | 'SMS' | 'ZALO';
  consent: boolean;
}

export interface MemberPortalSetMarketingResponse {
  membershipId: string;
  marketing: {
    email: boolean;
    sms: boolean;
    zalo: boolean;
    channels: Array<MarketingChannel>;
  };
}

export interface MemberPortalStopSharingPhoneResponse {
  membershipId: string;
  sharesPhone: boolean;
}

export interface MemberPortalVouchersResponse {
  vouchers: Array<MemberPortalVoucher>;
}

export interface MemberPortalSignInCompleteInput {
  requestId: string;
  credential: string;
}

export interface MemberPortalSignInCompleteResponse {
  token: null | string;
  expiresAt: null | number;
}

export interface MemberPortalSignInPageParams {
  origin: unknown;
}

export type MemberPortalSignInPageResponse = string;

export type MemberSegment = 'inactive' | 'never_redeemed' | 'new';

export type MembersApiProfileResponse = MemberProfile;

export interface MembersDetailResponse {
  balance: CreditBalanceSnapshot;
  id: string;
  endUserId: string;
  displayName: null | string;
  email: null | string;
  phoneNumber: null | string;
  phoneVerifiedAt: null | string;
  dateOfBirth: null | string;
  gender: 'FEMALE' | 'MALE' | 'OTHER' | null;
  address: null | string;
  occupation: null | string;
  monthlyIncome:
    'FROM_10M_TO_20M' | 'FROM_20M_TO_50M' | 'FROM_5M_TO_10M' | 'OVER_50M' | 'UNDER_5M' | null;
  maritalStatus: 'DIVORCED' | 'MARRIED' | 'SINGLE' | 'WIDOWED' | null;
  marketingConsent: {
    email: null | string;
    sms: null | string;
    zalo: null | string;
  };
  status: string;
  metadata: unknown;
  joinedAt: string;
  level: MembershipCustomerLevel | null;
}

export interface MembersListParams {
  limit?: number;
  cursor?: string;
  q?: string;
  status?: 'ACTIVE' | 'BLOCKED';
  levelId?: string;
}

export interface MembersListResponse {
  items: Array<MemberProfile>;
  nextCursor: null | string;
}

export interface MembersPatchInput {
  status?: 'ACTIVE' | 'BLOCKED';
  metadata?: Record_string_unknown;
}

export interface MembersPatchResponse {
  updated: boolean;
}

export interface MembersTransactionsParams {
  limit?: number;
  cursor?: string;
  from?: string;
  to?: string;
}

export interface MembersTransactionsResponse {
  items: Array<LoyaltyTransactionDto>;
  nextCursor: null | string;
}

export type MembersVouchersResponse = Array<VoucherOwnershipDto>;

export type MembershipChangeCause =
  'LEVEL_REMOVED' | 'MANUAL_REMOVED' | 'MOVED_DOWN' | 'MOVED_UP' | 'SET_BY_OWNER' | 'SET_BY_SERVER';

export interface MembershipProgressResponse {
  mode: MembershipMode;
  level: MembershipCustomerLevel | null;
  progress: {
    rule: MembershipRule;
    total: number;
    countedSince: null | string;
    next: {
      id: string;
      name: string;
      target: number;
      remaining: number;
      multiplierBps: number;
    } | null;
    nextDownCheckAt: null | string;
  } | null;
}

export interface MembershipSetLevelInput {
  levelId: string | null;
  reason?: string;
}

export interface MembershipSetLevelResponse {
  mode: MembershipMode;
  level: MembershipCustomerLevel | null;
  progress: {
    rule: MembershipRule;
    total: number;
    countedSince: null | string;
    next: {
      id: string;
      name: string;
      target: number;
      remaining: number;
      multiplierBps: number;
    } | null;
    nextDownCheckAt: null | string;
  } | null;
}

export interface MembershipSettingsResponse {
  mode: MembershipMode;
  rule: 'MANUAL' | 'MONEY_SPENT' | 'POINTS_EARNED' | 'PURCHASE_COUNT' | null;
  downgrade: MembershipDowngrade;
  levels: Array<MembershipLevelDto>;
}

export type MembershipDowngrade = 'NEVER' | 'YEARLY';

export type MembershipLevelSource = 'AUTOMATIC' | 'MANUAL' | 'OWN_CODE';

export type MembershipMode = 'OCTAP' | 'OFF' | 'OWN_CODE';

export type MembershipRule = 'MANUAL' | 'MONEY_SPENT' | 'POINTS_EARNED' | 'PURCHASE_COUNT';

export interface MyMembershipMyMembershipInput {
  organizationId: string;
  idToken: string;
}

export interface MyMembershipMyMembershipResponse {
  mode: MembershipMode;
  level: MembershipCustomerLevel | null;
  progress: {
    rule: MembershipRule;
    total: number;
    countedSince: null | string;
    next: {
      id: string;
      name: string;
      target: number;
      remaining: number;
      multiplierBps: number;
    } | null;
    nextDownCheckAt: null | string;
  } | null;
}

export type NotificationSeverity = 'ACTION' | 'INFO' | 'WARNING';

export type OnboardingFunnelStep =
  | 'APPLIED'
  | 'DETAILS_PASSED'
  | 'EKYC_ATTEMPTED'
  | 'EKYC_PASSED'
  | 'EKYC_STARTED'
  | 'PHONE_CODE_SENT'
  | 'PHONE_VERIFIED'
  | 'SIGNED_IN'
  | 'VERIFIED'
  | 'VERIFY_OPENED'
  | 'WIZARD_DETAILS'
  | 'WIZARD_REVIEW'
  | 'WIZARD_TYPE';

export type OnboardingWizardStep = 'DETAILS' | 'REVIEW' | 'TYPE' | 'VERIFY';

export type OneTimeCodeChannel = 'EMAIL' | 'SMS';

export type OneTimeCodePurpose =
  'CONSOLE_PHONE_VERIFY' | 'PHONE_VERIFY' | 'SENSITIVE_CHANGE' | 'TEST';

export type OrganizationEventType =
  | 'activity.unrecognised'
  | 'budget.issuance_unusual'
  | 'budget.low'
  | 'budget.top_up.failed'
  | 'budget.topped_up'
  | 'credits.earn.awaiting_budget'
  | 'credits.earn.confirmed'
  | 'credits.earn.failed'
  | 'credits.earned'
  | 'credits.redemption.confirmed'
  | 'credits.redemption.failed'
  | 'credits.reversed'
  | 'license.activated'
  | 'license.expiry_notice'
  | 'license.limit_refused'
  | 'license.payment_needs_attention'
  | 'license.renewed'
  | 'license.upgraded'
  | 'license.usage_threshold'
  | 'member.created'
  | 'member.dispute.opened'
  | 'member.dispute.resolved'
  | 'membership.level.changed'
  | 'membership.settings.changed'
  | 'organization.change_request.decided'
  | 'organization.closed'
  | 'organization.closure_cancelled'
  | 'organization.closure_scheduled'
  | 'organization.reinstated'
  | 'organization.suspended'
  | 'organization.suspension_cancelled'
  | 'organization.suspension_scheduled'
  | 'platform.announcement'
  | 'points.expiring'
  | 'program.earn_rate.changed'
  | 'program.earn_rate.failed'
  | 'program.provision.failed'
  | 'program.provisioned'
  | 'program.rules.changed'
  | 'program.rules.failed'
  | 'program.rules.scheduled'
  | 'signer.refused_repeatedly'
  | 'voucher.activated'
  | 'voucher.archived'
  | 'voucher.created'
  | 'voucher.expired'
  | 'voucher.granted'
  | 'voucher.member_expired'
  | 'voucher.member_expiring'
  | 'voucher.paused'
  | 'voucher.publish.failed'
  | 'voucher.redeemed'
  | 'voucher.returned'
  | 'voucher.submitted'
  | 'webhook.endpoint.auto_disabled'
  | 'webhook.test';

export type OrganizationPersona = 'BUSINESS_DEVELOPER' | 'BUSINESS_OWNER';

export interface OrganizationResolutionResolveResponse {
  organizationId: string;
  name: string;
  slug: string;
  redirectTo?: string;
}

export type OrganizationSuspensionReason =
  | 'LEGAL_REQUEST'
  | 'OTHER'
  | 'SECURITY_INCIDENT'
  | 'SUSPECTED_FRAUD'
  | 'TERMS_VIOLATION'
  | 'UNPAID_LICENSE';

export type OrganizationType = 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD';

export type OrganizationVerificationStatus = 'IN_REVIEW' | 'NOT_VERIFIED' | 'REJECTED' | 'VERIFIED';

export type PaymentTransferAction = 'IGNORE' | 'PAY' | 'REFUND';

export type PaymentTransferSource = 'RECONCILE' | 'WEBHOOK';

export type PaymentTransferStatus = 'IGNORED' | 'MATCHED' | 'RECEIVED' | 'REFUNDED' | 'UNMATCHED';

export interface PlatformAccountLimitsFindParams {
  email: string;
}

export interface PlatformAccountLimitsFindResponse {
  userId: string;
  email: string;
  fullName: string;
  organizationCount: number;
  organizationLimit: number;
  customLimit: null | number;
  defaultLimit: number;
  history: Array<{
    from: null | number;
    to: null | number;
    reason: string;
    changedBy: null | string;
    changedAt: string;
  }>;
}

export interface PlatformAccountLimitsSetLimitInput {
  limit: null | number;
  reason: string;
}

export interface PlatformAccountLimitsSetLimitResponse {
  userId: string;
  email: string;
  fullName: string;
  organizationCount: number;
  organizationLimit: number;
  customLimit: null | number;
  defaultLimit: number;
  history: Array<{
    from: null | number;
    to: null | number;
    reason: string;
    changedBy: null | string;
    changedAt: string;
  }>;
}

export interface PlatformAnnouncementsListParams {
  cursor?: string;
  limit?: number;
}

export interface PlatformAnnouncementsListResponse {
  items: Array<Announcement>;
  nextCursor: null | string;
}

export interface PlatformAnnouncementsSendAnnouncementInput {
  title: string;
  body?: null | string;
  link?: null | string;
  severity?: 'INFO' | 'WARNING';
  organizationIds?: Array<string>;
  allOrganizations?: boolean;
}

export interface PlatformAnnouncementsSendAnnouncementResponse {
  id: string;
  title: string;
  body: null | string;
  link: null | string;
  severity: AnnouncementSeverity;
  allOrganizations: boolean;
  targetCount: number;
  sentBy: {
    id: string;
    name: null | string;
  };
  sentAt: string;
}

export interface PlatformApiCredentialsBlockInput {
  reasonCode: ReasonInput_C;
  note?: string;
}

export type PlatformApiCredentialsBlockResponse = PlatformApiCredential;

export type PlatformApiCredentialsListResponse = Array<PlatformApiCredential>;

export interface PlatformApiCredentialsUnblockInput {
  note?: string;
}

export type PlatformApiCredentialsUnblockResponse = PlatformApiCredential;

export interface PlatformChangeRequestsApproveInput {
  reason: string;
}

export interface PlatformChangeRequestsApproveResponse {
  organizationId: string;
}

export interface PlatformChangeRequestsCancelSuspensionInput {
  reason: string;
}

export interface PlatformChangeRequestsCancelSuspensionResponse {
  organizationId: string;
  status: string;
  changeRequestId: string;
}

export interface PlatformChangeRequestsListParams {
  limit?: number;
  cursor?: string;
  status?: 'APPROVED' | 'CANCELLED' | 'PENDING' | 'REJECTED';
  organizationId?: string;
}

export interface PlatformChangeRequestsListResponse {
  items: Array<
    | ({
        organizationName: null | string;
        verificationStatus: 'IN_REVIEW' | 'NOT_VERIFIED' | 'REJECTED' | 'VERIFIED' | null;
        requesterEmail: string;
        reviewerEmail: null | string;
        id: string;
        organizationId: null | string;
        requestedById: string;
        reviewedById: null | string;
        requestType:
          | 'BUDGET_TOP_UP'
          | 'CREATE_ORGANIZATION'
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
        status: 'APPROVED' | 'CANCELLED' | 'PENDING' | 'REJECTED';
        payload: unknown;
        reason: null | string;
        reviewReasonCode: null | string;
        reviewNote: null | string;
        reviewedAt: string | null;
        createdAt: string;
        updatedAt: string;
      } & {
        initialOwnerName: null | string;
        initialOwnerEmail: null | string;
      })
    | {
        priorRejections: Array<PriorRejection>;
        organizationName: null | string;
        verificationStatus: 'IN_REVIEW' | 'NOT_VERIFIED' | 'REJECTED' | 'VERIFIED' | null;
        requesterEmail: string;
        reviewerEmail: null | string;
        id: string;
        organizationId: null | string;
        requestedById: string;
        reviewedById: null | string;
        requestType:
          | 'BUDGET_TOP_UP'
          | 'CREATE_ORGANIZATION'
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
        status: 'APPROVED' | 'CANCELLED' | 'PENDING' | 'REJECTED';
        payload: unknown;
        reason: null | string;
        reviewReasonCode: null | string;
        reviewNote: null | string;
        reviewedAt: string | null;
        createdAt: string;
        updatedAt: string;
        initialOwnerName: null | string;
        initialOwnerEmail: null | string;
      }
  >;
  nextCursor: null | string;
}

export interface PlatformChangeRequestsProposeInput {
  requestType: GovernanceRequestType;
  reason: string;
  payload: {
    name?: string;
    targetUserId?: string;
    amount?: number;
    earnBps?: number;
    pointValueVnd?: number;
    expiryMonths?: null | number;
    expiryDays?: number;
    noticeDays?: number;
    totalBudget?: number;
    budgetCap?: number;
    expectedMonthlySales?: number;
    flagReasons?: ProgramFlagReasons;
    reasonCode?:
      | 'LEGAL_REQUEST'
      | 'OTHER'
      | 'SECURITY_INCIDENT'
      | 'SUSPECTED_FRAUD'
      | 'TERMS_VIOLATION'
      | 'UNPAID_LICENSE';
    immediate?: boolean;
  } & IdentityChangePayload;
  confirmation?: string;
}

export interface PlatformChangeRequestsProposeResponse {
  id: string;
  status: 'APPROVED' | 'CANCELLED' | 'PENDING' | 'REJECTED';
  createdAt: string;
  updatedAt: string;
  organizationId: null | string;
  reason: null | string;
  requestedById: string;
  reviewedById: null | string;
  requestType:
    | 'BUDGET_TOP_UP'
    | 'CREATE_ORGANIZATION'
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
  payload: unknown;
  reviewReasonCode: null | string;
  reviewNote: null | string;
  reviewedAt: string | null;
}

export interface PlatformChangeRequestsReinstateInput {
  reason: string;
}

export interface PlatformChangeRequestsReinstateResponse {
  organizationId: string;
  status: string;
  changeRequestId: string;
  changedAt: string;
}

export interface PlatformChangeRequestsRejectInput {
  reasonCode?: 'AGAINST_RULES' | 'DOCUMENTS_MISMATCH' | 'INCOMPLETE' | 'OTHER' | 'SUSPECTED_FRAUD';
  note?: string;
  reason?: string;
}

export interface PlatformChangeRequestsRejectResponse {
  organizationId: string;
}

export interface PlatformChangeRequestsSuspendInput {
  reasonCode: OrganizationSuspensionReason;
  reason: string;
  notice?: string;
  noticeDays?: number;
}

export interface PlatformChangeRequestsSuspendResponse {
  organizationId: string;
  status: 'ACTIVE' | 'SUSPENDED';
  changeRequestId: string;
  effectiveAt: string;
}

export interface PlatformChangeRequestsSuspensionImpactResponse {
  organizationId: string;
  name: string;
  status: string;
  customers: {
    total: number;
    activeLast30Days: number;
  };
  points: {
    held: number;
    valueVnd: number;
  };
  vouchers: {
    live: number;
    heldUnused: number;
  };
  campaigns: {
    active: number;
  };
  money: {
    openLicenseOrders: number;
    openLicenseOrdersVnd: number;
    licenseEndsAt: null | string;
  };
  integrations: {
    activeApiKeys: number;
    activeWebhookEndpoints: number;
  };
  scheduledSuspension: {
    changeRequestId: string;
    effectiveAt: string;
  } | null;
}

export interface PlatformDisputesListParams {
  status?: 'CLOSED' | 'OPEN';
}

export interface PlatformDisputesListResponse {
  items: Array<ConsoleDispute>;
}

export interface PlatformHealthReportResponse {
  workerLag: WorkerLag | null;
  status: HealthStatus;
  checkedAt: string;
  checks: HealthChecks;
}

export interface PlatformIdentityAccessIdentityAccessParams {
  days?: number;
}

export interface PlatformIdentityAccessIdentityAccessResponse {
  from: string;
  to: string;
  byActor: Array<{
    actorEmail: null | string;
    photos: number;
    certificates: number;
    organizations: number;
  }>;
  reads: Array<{
    at: string;
    actorEmail: null | string;
    organizationId: string;
    organizationName: null | string;
    file: 'certificate' | 'national_id' | 'photo';
    name: null | string;
  }>;
  openAlerts: Array<IdentityDataAlert>;
  resolvedAlerts: Array<IdentityDataAlert>;
  overdue: {
    photos: number;
    certificates: number;
  };
}

export interface PlatformIdentityAccessResolveIdentityAlertInput {
  resolution: string;
}

export type PlatformIdentityAccessResolveIdentityAlertResponse = IdentityDataAlert;

export interface PlatformIssuanceBudgetReadResponse {
  organizationId: string;
  remaining: number;
  initialBudget: number;
  capacity: number;
  budgetCap: number;
  topUpHeadroom: number;
  warningThreshold: null | number;
  usedPercent: number;
  awaiting: IssuanceBudgetAwaiting;
  shards: Array<IssuanceBudgetShard>;
  recentTopUps: Array<IssuanceBudgetTopUp>;
  observedAt: string;
}

export interface PlatformLedgerProgramResponse {
  programId: string;
  status: string;
  programControlId: string;
  earnBps: number;
  expiryMs: number;
  pointValueVnd: number;
  pendingPointValue: {
    vnd: number;
    effectiveAt: string;
  } | null;
  provisionedAt: string;
  policyStatus: 'MATCH' | 'MISMATCH' | 'UNAVAILABLE';
  policy: ProgramPolicyEvidence | null;
}

export interface PlatformLicenseOrdersListPendingParams {
  organizationId?: string;
}

export type PlatformLicenseOrdersListPendingResponse = Array<LicenseOrderDto>;

export interface PlatformLicensePlansCreateInput {
  tier: LicenseTier;
  name: string;
  monthlyPriceVnd: number;
  listPriceVnd?: null | number;
  termMonthsAllowed?: Array<number>;
  durationDays?: null | number;
  entitlements: LicenseEntitlements;
  purchasable?: boolean;
  active?: boolean;
}

export type PlatformLicensePlansCreateResponse = LicensePlanDto;

export type PlatformLicensePlansListResponse = Array<LicensePlanDto>;

export interface PlatformLicensePlansUpdateInput {
  name?: string;
  monthlyPriceVnd?: number;
  listPriceVnd?: null | number;
  termMonthsAllowed?: Array<number>;
  durationDays?: null | number;
  entitlements?: LicenseEntitlements;
  purchasable?: boolean;
  active?: boolean;
}

export type PlatformLicensePlansUpdateResponse = LicensePlanDto;

export type PlatformLicenseState = 'ACTIVE' | 'EXPIRED' | 'GRACE' | 'NONE';

export interface PlatformLicensesListParams {
  state?: 'ACTIVE' | 'EXPIRED' | 'GRACE' | 'NONE';
  tier?: 'ENTERPRISE' | 'GROWTH' | 'STARTER' | 'TRIAL';
  expiresWithinDays?: number;
  minUsagePercent?: number;
  sort?: 'daysLeft' | 'usage';
  limit?: number;
  offset?: number;
}

export interface PlatformLicensesListResponse {
  items: Array<PlatformLicenseListItem>;
  total: number;
  limit: number;
  offset: number;
}

export interface PlatformMembersDetailResponse {
  balance: CreditBalanceSnapshot;
  id: string;
  endUserId: string;
  displayName: null | string;
  email: null | string;
  phoneNumber: null | string;
  phoneVerifiedAt: null | string;
  dateOfBirth: null | string;
  gender: 'FEMALE' | 'MALE' | 'OTHER' | null;
  address: null | string;
  occupation: null | string;
  monthlyIncome:
    'FROM_10M_TO_20M' | 'FROM_20M_TO_50M' | 'FROM_5M_TO_10M' | 'OVER_50M' | 'UNDER_5M' | null;
  maritalStatus: 'DIVORCED' | 'MARRIED' | 'SINGLE' | 'WIDOWED' | null;
  marketingConsent: {
    email: null | string;
    sms: null | string;
    zalo: null | string;
  };
  status: string;
  metadata: unknown;
  joinedAt: string;
  level: MembershipCustomerLevel | null;
}

export interface PlatformMembersListParams {
  limit?: number;
  cursor?: string;
  q?: string;
  status?: 'ACTIVE' | 'BLOCKED';
  levelId?: string;
}

export interface PlatformMembersListResponse {
  items: Array<MemberProfile>;
  nextCursor: null | string;
}

export interface PlatformMembersTransactionsParams {
  limit?: number;
  cursor?: string;
  from?: string;
  to?: string;
}

export interface PlatformMembersTransactionsResponse {
  items: Array<LoyaltyTransactionDto>;
  nextCursor: null | string;
}

export interface PlatformNotificationsListParams {
  organizationId?: string;
  severity?: 'ACTION' | 'INFO' | 'WARNING';
  beforeSequence?: number;
  limit?: number;
  earlier?: boolean;
}

export interface PlatformNotificationsListResponse {
  items: Array<Notification>;
  nextBeforeSequence: null | number;
  hasEarlier: boolean;
}

export interface PlatformNotificationsMarkReadInput {
  upToSequence: number;
}

export interface PlatformNotificationsMarkReadResponse {
  lastReadSequence: number;
}

export interface PlatformNotificationsOpenItemsParams {
  organizationId?: string;
}

export interface PlatformNotificationsOpenItemsResponse {
  groups: Array<PlatformOpenItemGroup>;
}

export interface PlatformNotificationsSummaryResponse {
  organizations: Array<{
    organizationId: null | string;
    organizationName: null | string;
    openItems: number;
  }>;
  unread: number;
  openItems: OpenItemCounts;
  lastReadSequence: number;
}

export interface PlatformObservabilityOrganizationAuditLogParams {
  limit?: number;
  cursor?: string;
  from?: string;
  to?: string;
  actorType?: 'CREDENTIAL' | 'MEMBER' | 'SYSTEM' | 'USER';
  actorId?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
}

export interface PlatformObservabilityOrganizationAuditLogResponse {
  items: Array<AuditLogEntry>;
  nextCursor: null | string;
}

export interface PlatformObservabilityOrganizationFiguresParams {
  page?: number;
  limit?: number;
  sort?: 'activeMembers' | 'earned' | 'enrolledMembers' | 'name' | 'redeemed';
  from?: string;
  to?: string;
}

export interface PlatformObservabilityOrganizationFiguresResponse {
  from: string;
  to: string;
  items: Array<PlatformOrganizationAnalytics>;
  page: number;
  limit: number;
  total: number;
}

export interface PlatformObservabilityOrganizationSummaryParams {
  from?: string;
  to?: string;
}

export interface PlatformObservabilityOrganizationSummaryResponse {
  from: string;
  to: string;
  circulation: ProgramCirculation;
  engagement: ProgramEngagement;
  vouchers: VoucherPerformance;
  dailyTrend: Array<ProgramAnalyticsDay>;
}

export interface PlatformObservabilityPlatformAuditLogParams {
  limit?: number;
  cursor?: string;
  from?: string;
  to?: string;
  actorType?: 'CREDENTIAL' | 'MEMBER' | 'SYSTEM' | 'USER';
  actorId?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
}

export interface PlatformObservabilityPlatformAuditLogResponse {
  items: Array<AuditLogEntry>;
  nextCursor: null | string;
}

export interface PlatformObservabilityPlatformSummaryParams {
  from?: string;
  to?: string;
}

export interface PlatformObservabilityPlatformSummaryResponse {
  activeOrganizations: number;
  from: string;
  to: string;
  circulation: ProgramCirculation;
  engagement: ProgramEngagement;
  vouchers: VoucherPerformance;
  dailyTrend: Array<ProgramAnalyticsDay>;
}

export interface PlatformObservabilityRequestLogErrorsParams {
  organizationId?: string;
  from?: string;
  to?: string;
  credentialId?: string;
  environment?: 'LIVE' | 'SANDBOX';
  category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
  method?: string;
  status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
  route?: string;
}

export type PlatformObservabilityRequestLogErrorsResponse = Array<PlatformRequestLogErrorGroup>;

export interface PlatformObservabilityRequestLogListParams {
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
}

export interface PlatformObservabilityRequestLogListResponse {
  items: Array<PlatformRequestLogEntry>;
  page: number;
  limit: number;
  total: number;
}

export interface PlatformObservabilityRequestLogSummaryParams {
  organizationId?: string;
  from?: string;
  to?: string;
  credentialId?: string;
  environment?: 'LIVE' | 'SANDBOX';
  category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
  method?: string;
  status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
  route?: string;
}

export interface PlatformObservabilityRequestLogSummaryResponse {
  byCredential: Array<
    RequestLogStats & {
      credential: RequestLogCredentialRef;
    } & PlatformOrganizationRef
  >;
  byOrganization: Array<RequestLogStats & PlatformOrganizationRef>;
  from: string;
  to: string;
  totals: RequestLogStats;
  byCategory: Array<
    RequestLogStats & {
      category: RequestLogCategory;
    }
  >;
  byRoute: Array<
    RequestLogStats & {
      method: string;
      route: string;
    }
  >;
}

export interface PlatformObservabilityRequestLogTailParams {
  organizationId?: string;
  cursor?: string;
  environment?: 'LIVE' | 'SANDBOX';
  method?: string;
  status?: string | '2xx' | '3xx' | '4xx' | '5xx' | 'failed' | 'succeeded';
  credentialId?: string;
  category?: 'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';
  route?: string;
}

export interface PlatformObservabilityRequestLogTailResponse {
  items: Array<PlatformRequestLogEntry>;
  cursor: string;
}

export interface PlatformObservabilityRequestLogTimeseriesParams {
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
}

export interface PlatformObservabilityRequestLogTimeseriesResponse {
  from: string;
  to: string;
  interval: RequestLogInterval;
  buckets: Array<RequestLogBucket>;
}

export type PlatformObservabilityRequestLogResponse = RequestLogDetail & PlatformOrganizationRef;

export interface PlatformOnboardingMetricsParams {
  days?: number;
}

export interface PlatformOnboardingMetricsResponse {
  since: string;
  until: string;
  funnel: Array<{
    step: OnboardingFunnelStep;
    accounts: number;
  }>;
  detailsRefusals: Array<OnboardingCount>;
  ekyc: {
    started: number;
    attempts: number;
    passed: number;
    review: number;
    failed: number;
    firstTryPassRate: null | number;
    averageAttemptsToPass: null | number;
    reasons: Array<OnboardingCount>;
    scores: Array<{
      outcome: 'FAILED' | 'PASSED' | 'REVIEW';
      faceMatch: null | number;
      liveness: null | number;
    }>;
    service: {
      calls: number;
      errors: number;
      averageMs: null | number;
      p95Ms: null | number;
    };
  };
  reviews: {
    waiting: number;
    oldestWaitingSince: null | string;
    approved: number;
    rejected: number;
    averageHoursToDecision: null | number;
  };
  certificates: {
    pending: number;
    accepted: number;
    rejected: number;
    replaced: number;
  };
  daily: Array<{
    day: string;
    signedIn: number;
    applied: number;
    ekycPassed: number;
    ekycFailed: number;
  }>;
  stuck: Array<{
    userId: string;
    email: string;
    name: string;
    lastStep: OnboardingFunnelStep;
    since: string;
  }>;
}

export interface PlatformOrganizationLicenseHistoryResponse {
  organizationId: string;
  licenses: Array<LicenseHistoryEntry>;
}

export interface PlatformOrganizationLicenseReadResponse {
  organizationId: string;
  license: LicenseDto | null;
  usage: LicenseUsage | null;
}

export interface PlatformOrganizationLicenseRenewInput {
  planId: string;
  months: number;
}

export interface PlatformOrganizationLicenseRenewResponse {
  organizationId: string;
  license: LicenseDto | null;
  usage: LicenseUsage | null;
}

export interface PlatformOrganizationOwnersBootstrapInput {
  systemUserId: string;
}

export interface PlatformOrganizationOwnersBootstrapResponse {
  created: boolean;
}

export interface PlatformOrganizationOwnersFillFromRegisterResponse {
  legalName: string;
  address: null | string;
}

export interface PlatformOrganizationRequestsApproveInput {
  reason: string;
}

export interface PlatformOrganizationRequestsApproveResponse {
  organizationId: string;
}

export interface PlatformOrganizationRequestsListParams {
  applicant?: string;
}

export type PlatformOrganizationRequestsListResponse = Array<{
  reason: null | string;
  slug: string;
  editable?: boolean;
  priorRejections?: Array<PriorRejection>;
  requestedById: string;
  id: string;
  organizationId: string;
  name: string;
  status: 'APPROVED' | 'CANCELLED' | 'PENDING' | 'REJECTED';
  createdAt: string;
  applicantEmail: string;
  organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
  representativeName: null | string;
  legalName: null | string;
  taxId: null | string;
  nationalIdLast4: null | string;
  verificationStatus: 'IN_REVIEW' | 'NOT_VERIFIED' | 'REJECTED' | 'VERIFIED';
  termsUrl: null | string;
  description: null | string;
  address: null | string;
  website: null | string;
  initialOwnerName: null | string;
  initialOwnerEmail: null | string;
}>;

export interface PlatformOrganizationRequestsRejectInput {
  reason: string;
}

export interface PlatformOrganizationRequestsRejectResponse {
  organizationId: string;
}

export interface PlatformOrganizationsCreateInput {
  ownerUserId: string;
  name: string;
  slug: string;
  organizationType: OrganizationType;
  termsUrl: string;
  description: string;
  website: string;
  address?: string;
  legalName?: string;
  taxId?: string;
  representativeName?: string;
  nationalId?: string;
}

export interface PlatformOrganizationsCreateResponse {
  id: string;
  organizationId: string;
  verificationStatus: 'IN_REVIEW' | 'NOT_VERIFIED' | 'REJECTED' | 'VERIFIED';
}

export interface PlatformOrganizationsDetailResponse {
  provisioning: {
    tenantId: string;
    operationId: string;
    status: string;
    errorMessage: null | string;
    updatedAt: string;
  };
  openDisputes: {
    count: number;
    oldestOpenedAt: null | string;
  };
  id: string;
  name: string;
  slug: string;
  organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
  representativeName: null | string;
  legalName: null | string;
  taxId: null | string;
  address: null | string;
  website: null | string;
  logoUrl: null | string;
  termsUrl: null | string;
  description: null | string;
  status: 'ACTIVE' | 'ARCHIVED' | 'PENDING_APPROVAL' | 'SUSPENDED';
  verificationStatus: 'IN_REVIEW' | 'NOT_VERIFIED' | 'REJECTED' | 'VERIFIED';
  verifiedAt: string | null;
  createdAt: string;
  nationalIdLast4: null | string;
  programControlId: null | string;
  programStatus: null | string;
  program: ProgramTerms | null;
}

export interface PlatformOrganizationsListParams {
  limit?: number;
  cursor?: string;
  status?: 'ACTIVE' | 'ARCHIVED' | 'PENDING_APPROVAL' | 'SUSPENDED';
  q?: string;
}

export interface PlatformOrganizationsListResponse {
  items: Array<{
    provisioning: {
      tenantId: string;
      operationId: string;
      status: string;
      errorMessage: null | string;
      updatedAt: string;
    } | null;
    openDisputes: {
      count: number;
      oldestOpenedAt: null | string;
    };
    id: string;
    name: string;
    slug: string;
    organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
    representativeName: null | string;
    legalName: null | string;
    taxId: null | string;
    logoUrl: null | string;
    status: 'ACTIVE' | 'ARCHIVED' | 'PENDING_APPROVAL' | 'SUSPENDED';
    createdAt: string;
    programControlId: null | string;
    programStatus: null | string;
    program: ProgramTerms | null;
  }>;
  nextCursor: null | string;
}

export interface PlatformOrganizationsOwnersParams {
  q?: string;
}

export type PlatformOrganizationsOwnersResponse = Array<{
  id: string;
  email: string;
  fullName: string;
}>;

export interface PlatformPaymentTransfersGetResponse {
  raw: Record_string_unknown;
  actions: Array<PaymentTransferActionDto>;
  id: string;
  source: PaymentTransferSource;
  sepayId: null | number;
  sepayTransactionId: null | string;
  gateway: string;
  accountNumber: string;
  transferType: 'in' | 'out';
  amountVnd: number;
  code: null | string;
  content: string;
  referenceCode: null | string;
  transactionAt: string;
  status: PaymentTransferStatus;
  reason: null | string;
  organizationId: null | string;
  orderId: null | string;
  overpaidVnd: number;
  refundedVnd: number;
  receivedAt: string;
  processedAt: null | string;
}

export interface PlatformPaymentTransfersIgnoreInput {
  reason: string;
}

export interface PlatformPaymentTransfersIgnoreResponse {
  raw: Record_string_unknown;
  actions: Array<PaymentTransferActionDto>;
  id: string;
  source: PaymentTransferSource;
  sepayId: null | number;
  sepayTransactionId: null | string;
  gateway: string;
  accountNumber: string;
  transferType: 'in' | 'out';
  amountVnd: number;
  code: null | string;
  content: string;
  referenceCode: null | string;
  transactionAt: string;
  status: PaymentTransferStatus;
  reason: null | string;
  organizationId: null | string;
  orderId: null | string;
  overpaidVnd: number;
  refundedVnd: number;
  receivedAt: string;
  processedAt: null | string;
}

export interface PlatformPaymentTransfersListParams {
  status?: 'ALL' | 'IGNORED' | 'MATCHED' | 'RECEIVED' | 'REFUNDED' | 'UNMATCHED';
  cursor?: string;
  limit?: number;
}

export interface PlatformPaymentTransfersListResponse {
  items: Array<PaymentTransferDto>;
  nextCursor: null | string;
}

export interface PlatformPaymentTransfersPayInput {
  orderId?: string;
  reason: string;
}

export interface PlatformPaymentTransfersPayResponse {
  raw: Record_string_unknown;
  actions: Array<PaymentTransferActionDto>;
  id: string;
  source: PaymentTransferSource;
  sepayId: null | number;
  sepayTransactionId: null | string;
  gateway: string;
  accountNumber: string;
  transferType: 'in' | 'out';
  amountVnd: number;
  code: null | string;
  content: string;
  referenceCode: null | string;
  transactionAt: string;
  status: PaymentTransferStatus;
  reason: null | string;
  organizationId: null | string;
  orderId: null | string;
  overpaidVnd: number;
  refundedVnd: number;
  receivedAt: string;
  processedAt: null | string;
}

export interface PlatformPaymentTransfersRefundInput {
  amountVnd: number;
  reason: string;
  bankReference?: string;
}

export interface PlatformPaymentTransfersRefundResponse {
  raw: Record_string_unknown;
  actions: Array<PaymentTransferActionDto>;
  id: string;
  source: PaymentTransferSource;
  sepayId: null | number;
  sepayTransactionId: null | string;
  gateway: string;
  accountNumber: string;
  transferType: 'in' | 'out';
  amountVnd: number;
  code: null | string;
  content: string;
  referenceCode: null | string;
  transactionAt: string;
  status: PaymentTransferStatus;
  reason: null | string;
  organizationId: null | string;
  orderId: null | string;
  overpaidVnd: number;
  refundedVnd: number;
  receivedAt: string;
  processedAt: null | string;
}

export interface PlatformPeopleFindPeopleParams {
  q: unknown;
}

export interface PlatformPeopleFindPeopleResponse {
  people: Array<PlatformPerson>;
}

export interface PlatformTestMessagesListParams {
  channel?: 'EMAIL' | 'SMS';
  destination?: string;
  limit?: number;
  cursor?: string;
}

export interface PlatformTestMessagesListResponse {
  items: Array<TestMessage>;
  nextCursor: null | string;
}

export interface PlatformTestMessagesSendTestCodeInput {
  channel: OneTimeCodeChannel;
  destination: string;
}

export interface PlatformTestMessagesSendTestCodeResponse {
  id: string;
  channel: OneTimeCodeChannel;
  destination: string;
  expiresAt: string;
  resendAfter: string;
}

export interface PlatformTestMessagesTestMessagesStatusResponse {
  delivery: 'mock' | 'off' | 'smtp';
}

export interface PlatformTestMessagesVerifyTestCodeInput {
  channel: OneTimeCodeChannel;
  destination: string;
  code: string;
}

export interface PlatformTestMessagesVerifyTestCodeResponse {
  valid: boolean;
}

export interface PlatformTraceTraceParams {
  key: string;
}

export type PlatformTraceTraceResponse =
  | {
      status: string;
      key: string;
    }
  | {
      status: string;
      key: string;
      matchedAs: TraceKeyKind;
      choices: Array<TraceChoice>;
    }
  | {
      status: string;
      key: string;
      matchedAs: TraceKeyKind;
      trace: Trace;
    };

export interface PlatformVerificationsApproveInput {
  reason: string;
}

export interface PlatformVerificationsApproveResponse {
  organizationId: string;
  verificationStatus: 'NOT_VERIFIED' | 'REJECTED' | 'VERIFIED';
}

export interface PlatformVerificationsDetailResponse {
  organizationId: string;
  verificationStatus: OrganizationVerificationStatus;
  verifiedAt: null | string;
  check: PlatformVerification | null;
  history: Array<VerificationAttempt>;
  reviews: Array<{
    approved: boolean;
    reason: string;
    reviewerEmail: null | string;
    decidedAt: string;
  }>;
}

export type PlatformVerificationsListResponse = Array<PlatformVerification>;

export interface PlatformVerificationsNationalIdResponse {
  nationalId: string;
}

export interface PlatformVerificationsRejectInput {
  reason: string;
}

export interface PlatformVerificationsRejectResponse {
  organizationId: string;
  verificationStatus: 'NOT_VERIFIED' | 'REJECTED' | 'VERIFIED';
}

export type PointsExpiryBucket = 'DAY' | 'MONTH' | 'WEEK';

export type ProgramRuleChange =
  'EARN_RATE' | 'NOTICE_PERIOD' | 'POINT_EXPIRY' | 'POINT_VALUE' | 'SET_UP';

export type ProgramSignalCode =
  | 'BUDGET_LOW'
  | 'EARN_DOWN'
  | 'EARN_UP'
  | 'MEMBERS_LAPSING'
  | 'POINTS_EXPIRING'
  | 'REVERSALS_HIGH'
  | 'VOUCHERS_EXPIRING';

export type PublicLicensePlansListResponse = Array<PublicLicensePlanDto>;

export interface PublicReceiptsTransactionResponse {
  kind: string;
  issuer: ReceiptIssuer;
  chain: ReceiptChain;
  transactionType: LoyaltyTxType;
  step: ReceiptStep;
}

export interface PublicReceiptsVoucherResponse {
  kind: string;
  issuer: ReceiptIssuer;
  chain: ReceiptChain;
  voucher: {
    title: string;
    description: null | string;
    discountType: null | string;
    discountValue: null | number;
    status: ReceiptVoucherStatus;
    expiresAt: null | string;
    termsObjectId: null | string;
  };
  steps: Array<ReceiptStep>;
}

export type ReasonInput_C = 'KEY_EXPOSED' | 'OTHER' | 'TERMS_VIOLATION' | 'UNUSUAL_TRAFFIC';

export type ReceiptStepKind =
  | 'POINTS_ADJUSTED'
  | 'POINTS_EARNED'
  | 'POINTS_EXPIRED'
  | 'POINTS_RETURNED'
  | 'POINTS_RETURNED_BY_OCTAP'
  | 'POINTS_SPENT'
  | 'POINTS_SPENT_UNPREPARED'
  | 'POINTS_TAKEN_BACK'
  | 'VOUCHER_CANCELLED'
  | 'VOUCHER_CLAIMED'
  | 'VOUCHER_GRANTED'
  | 'VOUCHER_USED';

export type ReceiptVoucherStatus =
  'AVAILABLE' | 'CANCELLED' | 'EXPIRED' | 'IN_USE' | 'ISSUING' | 'USED';

export type Record_string_string = Record<string, unknown>;

export type Record_string_unknown = Record<string, unknown>;

export type RequestLogCategory =
  'credits' | 'organizations' | 'other' | 'refund-policy' | 'vouchers' | 'webhooks';

export type RequestLogInterval = '15m' | '1d' | '1h' | '1m' | '5m';

export interface RewardsCancelVoucherUseInput {
  idempotencyKey: string;
}

export interface RewardsCancelVoucherUseResponse {
  isSandbox?: boolean;
  idempotencyKey: string;
  status: string;
}

export interface RewardsClaimVoucherInput {
  organizationEndUserId: string;
  idempotencyKey: string;
}

export interface RewardsClaimVoucherResponse {
  isSandbox?: boolean;
  refundPolicy?: VoucherRefundPolicySnapshot;
  voucherOwnershipId: string;
  voucherId: string;
  organizationEndUserId: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  pointsDeducted: number;
  pointsCost?: number;
  transactionId?: null | string;
  digest?: null | string;
  transactionBytes?: null | string;
  claimedAt: string;
  expiresAt?: null | string;
  reissuedFromOwnershipId?: null | string;
}

export interface RewardsCreateVoucherInput {
  code: string;
  title: string;
  description?: string;
  pointsCost?: number;
  discountType?: 'FIXED_AMOUNT' | 'FREE_ITEM' | 'PERCENTAGE';
  discountValue?: string;
  terms?: Record_string_unknown;
  totalSupply?: number | null;
  perMemberLimit?: number | null;
  startsAt?: null | string;
  expiresAt?: null | string;
  validForDays?: null | number;
  metadata?: Record_string_unknown;
  status?: 'ACTIVE' | 'DRAFT' | 'PAUSED';
  campaignId?: string;
}

export type RewardsCreateVoucherResponse = VoucherDto;

export interface RewardsFinalizeVoucherUseInput {
  digest: string;
  signature: string;
}

export type RewardsFinalizeVoucherUseResponse = RedeemVouchersResponse | RedeemVoucherResponse;

export interface RewardsGetClaimResponse {
  isSandbox?: boolean;
  refundPolicy?: VoucherRefundPolicySnapshot;
  voucherOwnershipId: string;
  voucherId: string;
  organizationEndUserId: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  pointsDeducted: number;
  pointsCost?: number;
  transactionId?: null | string;
  digest?: null | string;
  transactionBytes?: null | string;
  claimedAt: string;
  expiresAt?: null | string;
  reissuedFromOwnershipId?: null | string;
}

export interface RewardsGetRefundPolicyHistoryParams {
  limit?: number;
  beforeVersion?: number;
}

export type RewardsGetRefundPolicyHistoryResponse = Array<VoucherRefundPolicyDto>;

export type RewardsGetRefundPolicyResponse = VoucherRefundPolicyDto;

export interface RewardsGetVoucherOwnershipLedgerResponse {
  voucherOwnershipId: string;
  voucherId: string;
  organizationEndUserId: string;
  reason?: null | string;
  creditAccountId: null | string;
  termsObjectId: null | string;
  issued: LedgerRecord | null;
  used: LedgerRecord | null;
  refunded: LedgerRecord | null;
}

export interface RewardsGetVoucherTermsLedgerResponse {
  voucherId: string;
  termsObjectId: null | string;
  published: LedgerRecord | null;
}

export type RewardsGetVoucherResponse = VoucherDto;

export interface RewardsGrantVoucherInput {
  organizationEndUserId: string;
  idempotencyKey: string;
}

export interface RewardsGrantVoucherResponse {
  isSandbox?: boolean;
  refundPolicy?: VoucherRefundPolicySnapshot;
  voucherOwnershipId: string;
  voucherId: string;
  organizationEndUserId: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  pointsDeducted: number;
  pointsCost?: number;
  transactionId?: null | string;
  digest?: null | string;
  transactionBytes?: null | string;
  claimedAt: string;
  expiresAt?: null | string;
  reissuedFromOwnershipId?: null | string;
}

export type RewardsListMemberVouchersResponse = Array<VoucherOwnershipDto>;

export interface RewardsListVoucherCopiesParams {
  status?: string;
  serial?: string;
  limit?: number;
  cursor?: string;
}

export interface RewardsListVoucherCopiesResponse {
  items: Array<VoucherCopyDto>;
  nextCursor: null | string;
}

export type RewardsListVouchersResponse = Array<VoucherDto>;

export type RewardsPrepareVoucherUseInput = PrepareVoucherUseRequest | PrepareVoucherUsesRequest;

export type RewardsPrepareVoucherUseResponse =
  PrepareVoucherUsesResponse | PrepareVoucherUseResponse;

export interface RewardsReissueVoucherInput {
  idempotencyKey: string;
  reason: string;
}

export interface RewardsReissueVoucherResponse {
  isSandbox?: boolean;
  refundPolicy?: VoucherRefundPolicySnapshot;
  voucherOwnershipId: string;
  voucherId: string;
  organizationEndUserId: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  pointsDeducted: number;
  pointsCost?: number;
  transactionId?: null | string;
  digest?: null | string;
  transactionBytes?: null | string;
  claimedAt: string;
  expiresAt?: null | string;
  reissuedFromOwnershipId?: null | string;
}

export interface RewardsUpdateVoucherInput {
  code?: string;
  metadata?: Record_string_unknown;
  title?: string;
  description?: string;
  pointsCost?: number;
  discountType?: 'FIXED_AMOUNT' | 'FREE_ITEM' | 'PERCENTAGE';
  discountValue?: string;
  terms?: Record_string_unknown;
  totalSupply?: number | null;
  perMemberLimit?: number | null;
  startsAt?: null | string;
  expiresAt?: null | string;
  validForDays?: null | number;
  status?: 'ACTIVE' | 'DRAFT' | 'PAUSED';
}

export type RewardsUpdateVoucherResponse = VoucherDto;

export type SepayWebhookReceiveInput = unknown;

export interface SepayWebhookReceiveResponse {
  success: boolean;
}

export interface SignerApproveInput {
  organizationId?: unknown;
  transactionBytes?: unknown;
  origin?: unknown;
}

export interface SignerApproveResponse {
  signingDigest: string;
  summary: SignerSummary;
}

export interface SignerDeclineInput {
  organizationId?: unknown;
  transactionBytes?: unknown;
}

export interface SignerDeclineResponse {
  status: string;
}

export interface SignerPageParams {
  organizationId: unknown;
}

export type SignerPageResponse = string;

export type SystemRole = 'SYSTEM_ADMIN' | 'SYSTEM_USER';

export type TestMessageStatus = 'EXPIRED' | 'LOCKED' | 'REPLACED' | 'USED' | 'WAITING';

export type TopMembersMetric = 'balance' | 'earned' | 'redeemed' | 'transactions';

export type TraceKeyKind =
  'digest' | 'orderReference' | 'requestId' | 'serial' | 'transactionId' | 'voucherCopyId';

export type TraceMomentKind =
  | 'ACCEPTED'
  | 'ASKED'
  | 'CANCELLED'
  | 'CONFIRMED'
  | 'FAILED'
  | 'HELD'
  | 'RELEASED'
  | 'SENT'
  | 'SIGNED';

export type TraceStep =
  | 'adjustment'
  | 'claim'
  | 'earn'
  | 'expiry'
  | 'grant'
  | 'redeem'
  | 'refund'
  | 'reversal'
  | 'transfer'
  | 'use';

export type VerificationOutcome = 'FAILED' | 'PASSED' | 'REVIEW';

export type VoucherApprovalStatus = 'APPROVED' | 'PENDING' | 'REJECTED' | 'WITHDRAWN';

export type VoucherBatchItemErrorCode = 'DUPLICATE_IN_BATCH' | 'INVALID';

export type VoucherBatchOutcome =
  'archived' | 'failed' | 'paused' | 'pendingApproval' | 'publishing' | 'resumed' | 'skipped';

export type VoucherBatchSource = 'API' | 'CONSOLE';

export interface VoucherBatchesActivateResponse {
  batch: VoucherBatchDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export interface VoucherBatchesArchiveResponse {
  batch: VoucherBatchDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export interface VoucherBatchesCreateInput {
  name?: string;
  items: Array<VoucherBatchItem>;
  dryRun?: boolean;
  campaignId?: string;
}

export interface VoucherBatchesCreateResponse {
  dryRun: boolean;
  batch: VoucherBatchDto | null;
  items: Array<VoucherBatchItemResult>;
}

export interface VoucherBatchesDetailResponse {
  vouchers: Array<VoucherDto>;
  id: string;
  organizationId: string;
  name: null | string;
  source: VoucherBatchSource;
  createdBy: {
    type: 'API_CREDENTIAL' | 'USER';
    id: string;
  } | null;
  createdAt: string;
  archivedAt: null | string;
  statusCounts: VoucherBatchStatusCounts;
}

export interface VoucherBatchesListParams {
  includeArchived?: 'false' | 'true';
}

export type VoucherBatchesListResponse = Array<VoucherBatchDto>;

export interface VoucherBatchesPauseResponse {
  batch: VoucherBatchDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export interface VoucherBatchesResumeResponse {
  batch: VoucherBatchDto;
  vouchers: Array<VoucherBatchActionResult>;
}

export type VoucherOwnershipStatus =
  'AVAILABLE' | 'CANCELLED' | 'EXPIRED' | 'REDEEMED' | 'RESERVED';

export type VoucherPlanAudience = 'active' | 'all' | 'dormant' | 'lapsing' | 'never_transacted';

export type VoucherPublishStatus = 'FAILED' | 'NOT_PUBLISHED' | 'PUBLISHED' | 'PUBLISHING';

export type VoucherStatus =
  'ACTIVE' | 'ARCHIVED' | 'DEPLETED' | 'DRAFT' | 'EXPIRED' | 'PAUSED' | 'PENDING_APPROVAL';

export type WebhookDeliveryStatus = 'DEAD_LETTER' | 'DELIVERED' | 'PENDING';

export type WebhooksListDeliveriesResponse = Array<WebhookDeliveryWithEvent>;

export type WebhooksListEndpointsResponse = Array<{
  id: string;
  organizationId: string;
  url: string;
  description: null | string;
  status: 'ACTIVE' | 'DISABLED';
  eventTypes: Array<string> | null;
  disabledReason: string | null;
  failingSince: string | null;
  previousSecretExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}>;

export interface WebhookDeliveryWithEvent {
  id: string;
  organizationId: string;
  endpointId: string;
  eventId: string;
  eventType: string;
  payload: unknown;
  eventSequence: number;
  occurredAt: string;
  status: 'DEAD_LETTER' | 'DELIVERED' | 'PENDING';
  attemptCount: number;
  nextAttemptAt: string;
  lastResponseStatus: null | number;
  lastError: null | string;
  createdAt: string;
  updatedAt: string;
}

export interface DependencyCheck {
  status: 'down' | 'up';
  latencyMs: number;
  error?: string;
}

export interface HealthChecks {
  database: DependencyCheck;
  redis: DependencyCheck;
  sui: DependencyCheck;
}

export interface IndexerLag {
  streamName: string;
  lastCheckpoint: null | string;
  caughtUpCheckpoint: null | string;
  chainCheckpoint: null | string;
  checkpointsBehind: null | string;
  sinceUpdateSeconds: number;
}

export interface OperationLag {
  commandType: string;
  status: string;
  count: number;
  oldestAgeSeconds: number;
  awaitingCustomer: boolean;
}

export interface WorkerLag {
  operations: {
    oldestWorkerOwedAgeSeconds: null | number;
    byCommandType: Array<OperationLag>;
  };
  webhookDeliveries: {
    pending: number;
    due: number;
    oldestDueAgeSeconds: null | number;
    deadLettered: number;
  };
  indexer: Array<IndexerLag>;
}

export interface CampaignPerformanceRow {
  campaignId: string;
  name: string;
  status: string;
  startsAt: string;
  endsAt: string;
  boostedEarns: number;
  boostedPoints: number;
  vouchersClaimed: number;
  vouchersRedeemed: number;
}

export interface MemberSegments {
  asOf: string;
  active: number;
  lapsing: number;
  dormant: number;
  neverTransacted: number;
  enrolled: number;
  activeDays: number;
  dormantDays: number;
}

export interface PointsExpiryPeriod {
  start: string;
  expired: number;
  expiring: number;
}

export interface PointsExpirySummary {
  expires: boolean;
  held: number;
  expiredUnused: number;
  expiringIn30Days: number;
  expiringIn7Days: number;
  unusedAtExpiryPercent: null | number;
}

export interface ProgramAnalyticsDay {
  start: string;
  earned: number;
  redeemed: number;
}

export interface ProgramCirculation {
  earned: number;
  redeemed: number;
  reversed: number;
  net: number;
}

export interface ProgramEngagement {
  activeMembers: number;
  enrolledMembers: number;
}

export interface ProgramSignal {
  code: ProgramSignalCode;
  value: number;
}

export interface VoucherPerformance {
  claimed: number;
  redeemed: number;
  expiredUnused: number;
}

export interface VoucherPerformanceRow {
  voucherId: string;
  code: string;
  title: string;
  status: string;
  campaignId: null | string;
  claimed: number;
  redeemed: number;
  expiredUnused: number;
}

export interface Announcement {
  id: string;
  title: string;
  body: null | string;
  link: null | string;
  severity: AnnouncementSeverity;
  allOrganizations: boolean;
  targetCount: number;
  sentBy: {
    id: string;
    name: null | string;
  };
  sentAt: string;
}

export interface AssistantPage {
  name: AssistantPageName;
  showing?: string;
}

export interface AssistantTurn {
  role: 'assistant' | 'user';
  text: string;
}

export interface AssistantChatSummary {
  id: string;
  title: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  turnCount: number;
}

export interface AssistantChatTurn {
  role: 'assistant' | 'user';
  text: string;
  tools?: Array<unknown>;
  confirmations?: Array<unknown>;
  at?: number;
  startedAt?: number;
  durationMs?: number;
}

export interface AssistantUsageDay {
  date: string;
  turns: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  modelCalls: number;
  partialTurns: number;
}

export interface AssistantUsageModel {
  model: string;
  turns: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  modelCalls: number;
  partialTurns: number;
}

export interface AssistantUsageTotals {
  turns: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  modelCalls: number;
  partialTurns: number;
}

export interface AssistantUsageUser {
  user: {
    id: string;
    label: null | string;
  };
  turns: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  modelCalls: number;
  partialTurns: number;
}

export interface AuditActorRef {
  type: AuditActorType;
  id: null | string;
  label: null | string;
}

export interface AuditLogEntry {
  id: string;
  occurredAt: string;
  actor: AuditActorRef;
  action: string;
  target: {
    type: string;
    id: null | string;
  };
  requestId: null | string;
  changes: Record_string_unknown | null;
  transactionNow: TransactionNow | null;
}

export interface CampaignDto {
  id: string;
  organizationId: string;
  name: string;
  description: null | string;
  status: CampaignStatus;
  startsAt: string;
  endsAt: string;
  multiplierBps: null | number;
  autoApply: boolean;
  metadata: Record_string_string;
  earnBoostLive: boolean;
  createdByUserId: null | string;
  approvedByUserId: null | string;
  approvedAt: null | string;
  createdAt: string;
  updatedAt: string;
}

export interface ConsoleCredential {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: Array<string>;
  status: string;
  environment: ApiCredentialEnvironment;
  createdAt: string;
  lastUsedAt: null | string;
  blocked: {
    at: string;
    reasonCode: 'KEY_EXPOSED' | 'OTHER' | 'TERMS_VIOLATION' | 'UNUSUAL_TRAFFIC' | null;
  } | null;
}

export interface ConsoleInvitation {
  id: string;
  email: string;
  persona: 'BUSINESS_DEVELOPER' | 'BUSINESS_OWNER';
  status: 'ACCEPTED' | 'EXPIRED' | 'PENDING' | 'REVOKED';
  expiresAt: string;
  emailDelivery: 'FAILED' | 'SENDING' | 'SENT' | null;
}

export interface PriorRejection {
  requestId: string;
  organizationId: string;
  organizationName: string;
  rejectedAt: null | string;
  reason: null | string;
  matchedBy: Array<'NATIONAL_ID' | 'TAX_ID'>;
}

export interface VoucherEndCopies {
  paidUnused: number;
  freeUnused: number;
  used: number;
  pending: number;
}

export interface VoucherEndNotRefunded {
  voucherOwnershipId: string;
  serialCode: string;
  reason: string;
}

export interface ConsoleDispute {
  organizationEndUserId: string;
  memberName: null | string;
  rejectReason:
    'AGAINST_TERMS' | 'ALREADY_CREDITED' | 'ORDER_NOT_FOUND' | 'OTHER' | 'SUSPECTED_FRAUD' | null;
  rejectNote: null | string;
  resolveNote: null | string;
  resultTransactionId: null | string;
  resultVoucherOwnershipId: null | string;
  resultTransactionStatus:
    'AWAITING_BUDGET' | 'CONFIRMED' | 'FAILED' | 'PENDING' | 'REVERSED' | null;
  closedBy: null | string;
  closedByName: null | string;
  transaction: ConsoleDisputeTransaction | null;
  voucher: ConsoleDisputeVoucher | null;
  orderEarn: ConsoleDisputeOrderEarn | null;
  resolution: 'CREDITED' | 'HANDLED' | 'REISSUED' | 'REVERSED' | null;
  status: DisputeStatus;
  transactionId: null | string;
  orderReference: null | string;
  id: string;
  kind: DisputeKind;
  voucherOwnershipId: null | string;
  purchasedOn: null | string;
  purchaseAmount: null | number;
  note: null | string;
  createdAt: string;
  closedAt: null | string;
}

export interface ConsoleDisputeOrderEarn {
  transactionId: string;
  organizationEndUserId: string;
  memberName: null | string;
  sameMember: boolean;
  status: 'AWAITING_BUDGET' | 'CONFIRMED' | 'FAILED' | 'PENDING' | 'REVERSED';
  pointsAmount: number;
  receiptReference: string;
  createdAt: string;
}

export interface ConsoleDisputeTransaction {
  id: string;
  pointsAmount: number;
  status: 'AWAITING_BUDGET' | 'CONFIRMED' | 'FAILED' | 'PENDING' | 'REVERSED';
  receiptReference: null | string;
  voucherTitle: null | string;
  createdAt: string;
}

export interface ConsoleDisputeVoucher {
  id: string;
  title: string;
  serialCode: string;
  status: 'AVAILABLE' | 'CANCELLED' | 'EXPIRED' | 'REDEEMED' | 'RESERVED';
  redeemedAt: null | string;
  reissuedOwnershipId: null | string;
}

export interface MemberDisputeEvidenceStep {
  step: TraceStep;
  timeline: Array<TraceMoment>;
  channel: 'AI_APP' | 'OCTAP' | 'SHOP_TEAM' | 'STORE_SYSTEM' | 'YOU' | null;
  verified: boolean;
}

export interface MemberPortalDispute {
  id: string;
  kind: DisputeKind;
  status: DisputeStatus;
  transactionId: null | string;
  voucherOwnershipId: null | string;
  orderReference: null | string;
  purchasedOn: null | string;
  purchaseAmount: null | number;
  note: null | string;
  resolution: 'CREDITED' | 'HANDLED' | 'REISSUED' | 'REVERSED' | null;
  rejectReason:
    'AGAINST_TERMS' | 'ALREADY_CREDITED' | 'ORDER_NOT_FOUND' | 'OTHER' | 'SUSPECTED_FRAUD' | null;
  createdAt: string;
  closedAt: null | string;
}

export interface EvidenceArchiveAnchor {
  periodStart: string;
  walrusBlobId: string;
}

export interface EvidenceAuditFact {
  id: string;
  occurredAt: string;
  actorType: string;
  actorId: null | string;
  action: string;
  targetType: string;
  targetId: null | string;
  requestId: null | string;
  changes: Record_string_unknown | null;
}

export interface EvidenceBundleV1 {
  format: string;
  manifest: EvidenceManifestV1;
  manifestHash: string;
  seal: EvidenceSealReference;
  ledger: Array<EvidenceLedgerFact>;
  audit: Array<EvidenceAuditFact>;
}

export interface EvidenceBundleV2 {
  format: string;
  manifest: EvidenceManifestV2;
  vouchers: Array<EvidenceVoucherFact>;
  ledger: Array<EvidenceLedgerFact>;
  audit: Array<EvidenceAuditFact>;
  manifestHash: string;
  seal: EvidenceSealReference;
}

export interface EvidenceBundleV3 {
  format: string;
  manifest: EvidenceManifestV3;
  ledger: Array<EvidenceLedgerFact>;
  audit: Array<EvidenceAuditFact>;
  vouchers: Array<EvidenceVoucherFact>;
  manifestHash: string;
  seal: EvidenceSealReference;
}

export interface EvidenceHistoryPeriod {
  manifest: EvidenceManifest;
  manifestHash: string;
  seal: EvidenceSealReference;
  archive: {
    status: EvidenceArchiveStatus;
    walrusBlobId: null | string;
  };
}

export interface EvidenceLedgerFact {
  id: string;
  type: string;
  pointsAmount: number;
  purchaseAmount: null | number;
  memberId: string;
  receiptReference: null | string;
  reversesTransactionId: null | string;
  digest: string;
  confirmedAt: string;
}

export type EvidenceManifest = EvidenceManifestV1 | EvidenceManifestV2 | EvidenceManifestV3;

export interface EvidenceManifestV1 {
  format: string;
  organizationId: string;
  periodStart: string;
  periodEnd: string;
  ledger: EvidenceSection;
  audit: EvidenceSection;
  previousManifestHash: null | string;
}

export interface EvidenceManifestV2 {
  format: string;
  vouchers: EvidenceSection;
  organizationId: string;
  periodStart: string;
  periodEnd: string;
  ledger: EvidenceSection;
  audit: EvidenceSection;
  previousManifestHash: null | string;
}

export interface EvidenceManifestV3 {
  format: string;
  archives: Array<EvidenceArchiveAnchor>;
  organizationId: string;
  periodStart: string;
  periodEnd: string;
  ledger: EvidenceSection;
  audit: EvidenceSection;
  previousManifestHash: null | string;
  vouchers: EvidenceSection;
}

export interface EvidencePeriodSummary {
  id: string;
  periodStart: string;
  periodEnd: string;
  ledgerCount: number;
  auditCount: number;
  voucherCount: null | number;
  status: EvidencePeriodStatus;
  archiveStatus: EvidenceArchiveStatus;
  driveSavedAt: null | string;
  checkResult: 'MATCH' | 'MISMATCH' | null;
  checkedAt: null | string;
}

export interface EvidenceSealReference {
  network: string;
  packageId: string;
  sealObjectId: string;
  transactionDigest: string;
  sealedAt: string;
}

export interface EvidenceSection {
  count: number;
  sha256: string;
}

export interface EvidenceVoucherFact {
  kind: EvidenceVoucherFactKind;
  voucherCopyId: string;
  voucherId: string;
  memberId: string;
  transactionId: null | string;
  digest: string;
  confirmedAt: string;
}

export interface ExportJob {
  id: string;
  dataset: ExportDataset;
  filters: Record_string_string;
  status: ExportJobStatus;
  rows: number;
  sizeBytes: null | number;
  sha256: null | string;
  filename: string;
  error: null | string;
  requestedBy: {
    id: string;
    name: null | string;
  } | null;
  createdAt: string;
  finishedAt: null | string;
  expiresAt: null | string;
}

export interface FounderChange {
  id: string;
  state: FounderChangeState;
  requestedBy: FounderChangePerson;
  previousFounder: FounderChangePerson | null;
  newFounder: FounderChangePerson;
  requestedByFounder: boolean;
  reason: string;
  objection: {
    reason: string;
    at: string;
  } | null;
  newFounderVerified: boolean;
  documents: Array<FounderChangeDocument>;
  reviewReason: null | string;
  createdAt: string;
  decidedAt: null | string;
  appliedAt: null | string;
}

export interface FounderChangeDocument {
  id: string;
  mimetype: string;
  size: number;
  available: boolean;
}

export interface FounderChangePerson {
  id: string;
  email: string;
  fullName: null | string;
}

export interface ChangeRequestCommand {
  operationId: string;
  status: 'FAILED' | 'PENDING' | 'PROCESSING' | 'SUBMITTED' | 'UNKNOWN';
  errorMessage: null | string;
  updatedAt: string;
}

export interface ConsoleChangeRequest {
  id: string;
  requestType:
    | 'BUDGET_TOP_UP'
    | 'CREATE_ORGANIZATION'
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
  status: GovernanceRequestStatus;
  payload: unknown;
  requestedById: string;
  requestReason: null | string;
  reviewReason: null | string;
  reviewReasonCode?:
    'AGAINST_RULES' | 'DOCUMENTS_MISMATCH' | 'INCOMPLETE' | 'OTHER' | 'SUSPECTED_FRAUD' | null;
  reviewedAt: null | string;
  appliedWithoutReview: boolean;
  createdAt: string;
  command: ChangeRequestCommand | null;
}

export interface IdentityChangePayload {
  organizationType?: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD';
  legalName?: string;
  taxId?: string;
  representativeName?: string;
  nationalId?: string;
}

export interface OrganizationClosureImpact {
  name: string;
  organizationId: string;
  vouchers: {
    live: number;
    heldUnused: number;
  };
  status: string;
  customers: {
    total: number;
    activeLast30Days: number;
  };
  points: {
    held: number;
    valueVnd: number;
  };
  campaigns: {
    active: number;
  };
  money: {
    openLicenseOrders: number;
    openLicenseOrdersVnd: number;
    licenseEndsAt: null | string;
  };
  integrations: {
    activeApiKeys: number;
    activeWebhookEndpoints: number;
  };
}

export interface CustomerSignInPhoneRequired {
  phoneRequired: boolean;
  displayName: null | string;
}

export interface CustomerSignInResult {
  customerToken: string;
  user: {
    endUserId: string;
    memberId: string;
    suiAddress: string;
  };
  signer: {
    proof: ZkLoginProofInputs;
    maxEpoch: number;
    expiresAt: number;
  };
}

export type MarketingChannel = 'EMAIL' | 'SMS' | 'ZALO';

export interface SignerSummary {
  kind: 'POINTS_REDEMPTION' | 'VOUCHER_CLAIM' | 'VOUCHER_USE';
  organizationName: string;
  pointsAmount: number;
  vouchers: Array<SignerSummaryVoucher>;
}

export interface SignerSummaryVoucher {
  title: string;
  code: null | string;
}

export interface ZkLoginProofInputs {
  proofPoints: {
    a: Array<string>;
    b: Array<Array<string>>;
    c: Array<string>;
  };
  issBase64Details: {
    value: string;
    indexMod4: number;
  };
  headerBase64: string;
  addressSeed: string;
}

export interface LedgerRecord {
  status: LedgerRecordStatus;
  digest: null | string;
  confirmedAt: null | string;
  waiting?:
    | {
        reason: string;
        since: string;
        confirmBy: null | string;
        releasableFrom: string;
      }
    | {
        reason: string;
        since: string;
      }
    | {
        reason: string;
        since: string;
        until: string;
      }
    | null;
}

export interface LicenseDto {
  id: string;
  organizationId: string;
  planId: string;
  tier: LicenseTier;
  planName: string;
  entitlements: LicenseEntitlements;
  source: LicenseSource;
  startsAt: string;
  endsAt: string;
  graceEndsAt: string;
  state: LicenseState;
  daysLeft: number;
}

export interface LicenseEntitlements {
  features: Array<LicenseFeature>;
  limits: LicenseLimits;
}

export type LicenseFeature =
  | 'assistant'
  | 'mcp'
  | 'membership.levels'
  | 'sandbox'
  | 'voucher.approval'
  | 'voucher.batches'
  | 'webhooks';

export interface LicenseHistoryEntry {
  id: string;
  planId: string;
  tier: LicenseTier;
  planName: string;
  source: LicenseSource;
  entitlements: LicenseEntitlements;
  startsAt: string;
  endsAt: string;
  state: LicenseState;
  replacedByLicenseId: null | string;
  months: Array<LicenseHistoryMonth>;
}

export interface LicenseHistoryMonth {
  periodStart: string;
  periodEnd: string;
  transactions: number;
  warned80At: null | string;
  warned100At: null | string;
  refused: LicenseRefusalCounts;
  lastRefusedAt: null | string;
}

export interface LicenseLimitUsage {
  used: number;
  allowed: null | number;
  percent: null | number;
}

export interface LicenseLimits {
  transactionsMonthly: null | number;
  members: null | number;
  apiKeys: null | number;
  teamMembers: null | number;
  assistantTokensMonthly: null | number;
}

export interface LicenseOrderDto {
  id: string;
  organizationId: string;
  planId: string;
  tier: LicenseTier;
  planName: string;
  termMonths: number;
  amountVnd: number;
  paymentCode: string;
  state: LicenseOrderState;
  qrUrl: string;
  bankAccount: string;
  bankCode: string;
  expiresAt: string;
  paidAt: null | string;
  createdAt: string;
}

export interface LicensePlanDto {
  id: string;
  tier: LicenseTier;
  name: string;
  monthlyPriceVnd: number;
  listPriceVnd: null | number;
  termMonthsAllowed: Array<number>;
  durationDays: null | number;
  entitlements: LicenseEntitlements;
  purchasable: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LicenseRefusalCounts {
  transactions: number;
  resources: number;
}

export interface LicenseUsage {
  periodStart: string;
  periodEnd: string;
  transactionsMonthly: number;
  members: number;
  apiKeys: number;
  teamMembers: number;
  assistantTokensMonthly: number;
}

export interface PaymentTransferActionDto {
  id: string;
  action: PaymentTransferAction;
  reason: string;
  amountVnd: null | number;
  orderId: null | string;
  bankReference: null | string;
  actorId: null | string;
  createdAt: string;
}

export interface PaymentTransferDto {
  id: string;
  source: PaymentTransferSource;
  sepayId: null | number;
  sepayTransactionId: null | string;
  gateway: string;
  accountNumber: string;
  transferType: 'in' | 'out';
  amountVnd: number;
  code: null | string;
  content: string;
  referenceCode: null | string;
  transactionAt: string;
  status: PaymentTransferStatus;
  reason: null | string;
  organizationId: null | string;
  orderId: null | string;
  overpaidVnd: number;
  refundedVnd: number;
  receivedAt: string;
  processedAt: null | string;
}

export interface PlatformLicenseListItem {
  organizationId: string;
  organizationName: string;
  license: PlatformLicenseSummary | null;
  state: PlatformLicenseState;
  periodStart: null | string;
  periodEnd: null | string;
  usage: PlatformLicenseUsage;
  usagePercent: null | number;
  refusedThisMonth: LicenseRefusalCounts;
}

export interface PlatformLicenseSummary {
  id: string;
  planId: string;
  tier: LicenseTier;
  planName: string;
  source: LicenseSource;
  startsAt: string;
  endsAt: string;
  graceEndsAt: string;
  daysLeft: number;
}

export interface PlatformLicenseUsage {
  transactionsMonthly: LicenseLimitUsage;
  members: LicenseLimitUsage;
  apiKeys: LicenseLimitUsage;
  teamMembers: LicenseLimitUsage;
  assistantTokensMonthly: LicenseLimitUsage;
}

export interface PublicLicensePlanDto {
  tier: LicenseTier;
  name: string;
  monthlyPriceVnd: number;
  termMonthsAllowed: Array<number>;
  durationDays: null | number;
  entitlements: LicenseEntitlements;
  purchasable: boolean;
}

export interface CreditBalanceSnapshot {
  isSandbox?: boolean;
  organizationEndUserId: string;
  confirmedBalance: number;
  pendingEarn: number;
  pendingRedemption: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  asOfCheckpoint: null | string;
  observedAt: string;
  stale: boolean;
  creditAccountId: null | string;
}

export interface IssuanceBudgetAwaiting {
  earns: number;
  points: number;
  topUpNeeded: number;
  capRaiseNeeded: number;
  oldestExpiresAt: null | string;
}

export interface IssuanceBudgetShard {
  shardId: string;
  remaining: number;
}

export interface IssuanceBudgetTopUp {
  operationId: string;
  amount: number;
  status: string;
  ledger: LedgerRecord;
  createdAt: string;
}

export interface LoyaltyTransactionDto {
  isSandbox?: boolean;
  id: string;
  organizationId: string;
  organizationEndUserId: string;
  createdByMembershipId?: null | string;
  blockchainTransactionId?: null | string;
  blockchainDigest?: null | string;
  confirmedAt?: null | string;
  transactionType: LoyaltyTxType;
  pointsAmount: null | number;
  purchaseAmount?: null | number;
  estimatedPoints?: null | number;
  idempotencyKey: string;
  receiptReference?: null | string;
  status: LoyaltyTxStatus;
  failureCode: 'BUDGET_EXHAUSTED' | 'CANCELLED' | 'NOT_SIGNED' | 'REJECTED' | null;
  ledger: LedgerRecord | null;
  metadata?: Record_string_unknown | null;
  campaignId?: null | string;
  campaignAutoApplied?: boolean;
  multiplierBps?: number;
  level?: LoyaltyTransactionLevel | null;
  createdAt: string;
  updatedAt: string;
}

export interface LoyaltyTransactionLevel {
  id: string;
  name: string;
  multiplierBps: number;
}

export interface ProgramPolicyEvidence {
  policyVersionId: string;
  version: number;
  earnBps: number;
  expiryMs: number;
  publishedDigest: null | string;
  publishedAt: null | string;
}

export interface TransactionNow {
  transactionId: string;
  transactionType: LoyaltyTxType;
  status: LoyaltyTxStatus;
  failureCode: 'BUDGET_EXHAUSTED' | 'CANCELLED' | 'NOT_SIGNED' | 'REJECTED' | null;
  waiting:
    | {
        reason: string;
        since: string;
        confirmBy: null | string;
        releasableFrom: string;
      }
    | {
        reason: string;
        since: string;
      }
    | {
        reason: string;
        since: string;
        until: string;
      }
    | null;
}

export interface McpConnection {
  id: string;
  clientName: string;
  organization: {
    id: string;
    name: string;
  };
  persona: OrganizationPersona;
  canMakeChanges: boolean;
  signedInAt: string;
  expiresAt: string;
}

export interface McpPerson {
  user: {
    id: string;
    label: string;
  };
  persona: OrganizationPersona;
  access: McpPersonAccess;
  connections: number;
}

export interface McpTeamConnection {
  user: {
    id: string;
    label: null | string;
  };
  expiresAt: string;
  id: string;
  clientName: string;
  persona: OrganizationPersona;
  canMakeChanges: boolean;
  signedInAt: string;
}

export interface McpToolCallCounts {
  total: number;
  success: number;
  denied: number;
  error: number;
}

export interface McpToolCallEntry {
  callId: string;
  occurredAt: string;
  user: {
    id: string;
    label: null | string;
  };
  clientId: string;
  clientName: string;
  persona: OrganizationPersona;
  tool: string;
  outcome: McpToolCallOutcome;
  httpStatus: number;
  requestId: null | string;
  durationMs: number;
  write: {
    targetType: null | string;
    targetId: null | string;
    confirmationId: null | string;
    idempotencyKey: null | string;
  } | null;
}

export interface InsightMember {
  memberId: string;
  name: null | string;
  status: string;
  balance: number;
  joinedAt: string;
}

export interface TopMember {
  earned: number;
  redeemed: number;
  transactions: number;
  memberId: string;
  name: null | string;
  status: string;
  balance: number;
  joinedAt: string;
}

export interface MemberPortalActivity {
  transactionId?: string;
  disputable?: boolean;
  kind: ReceiptStepKind;
  points: null | number;
  at: string;
  purchaseVnd: null | number;
  orderReference: null | string;
  levelBonus: {
    levelName: string;
    points: number;
  } | null;
  reversalReason?: 'CUSTOMER_RETURN' | 'ORDER_CANCELLED' | 'OTHER' | 'WRONG_ORDER' | null;
  ledger: LedgerRecord | null;
  awaitingBudget?: boolean;
  receiptPath: null | string;
}

export interface MemberPortalExpiring {
  points: number;
  expiresAt: string;
}

export interface MemberPortalProgram {
  membershipId: string;
  shop: MemberPortalShop;
  points: number;
  pointsOnTheWay: number;
  pointValueVnd: number;
  levelName: null | string;
  expiring: Array<MemberPortalExpiring>;
  sharesPhone: boolean;
  marketing: {
    email: boolean;
    sms: boolean;
    zalo: boolean;
    channels: Array<MarketingChannel>;
  };
  lastActivityAt: string;
  chain: ReceiptChain;
  rules?: MemberPortalProgramRules | null;
}

export interface MemberPortalProgramRules {
  current: MemberPortalRules;
  upcoming: Array<
    MemberPortalRules & {
      effectiveAt: string;
    }
  >;
}

export interface MemberPortalRules {
  earnBps: number;
  pointValueVnd: number;
  expiryMonths: null | number;
  expiryDays: null | number;
}

export interface MemberPortalShop {
  name: string;
  logoUrl: null | string;
  verifiedBusiness: boolean;
  websiteUrl: null | string;
  status: 'ACTIVE' | 'CLOSED' | 'PAUSED';
  closesAt: null | string;
}

export interface MemberPortalVoucher {
  voucherOwnershipId?: string;
  disputable?: boolean;
  membershipId: string;
  shopName: string;
  title: string;
  description: null | string;
  status: ReceiptVoucherStatus;
  expiresAt: null | string;
  serialCode: string;
  receiptPath: string;
}

export interface MemberProfile {
  id: string;
  endUserId: string;
  displayName: null | string;
  email: null | string;
  phoneNumber: null | string;
  phoneVerifiedAt: null | string;
  dateOfBirth: null | string;
  gender: 'FEMALE' | 'MALE' | 'OTHER' | null;
  address: null | string;
  occupation: null | string;
  monthlyIncome:
    'FROM_10M_TO_20M' | 'FROM_20M_TO_50M' | 'FROM_5M_TO_10M' | 'OVER_50M' | 'UNDER_5M' | null;
  maritalStatus: 'DIVORCED' | 'MARRIED' | 'SINGLE' | 'WIDOWED' | null;
  marketingConsent: {
    email: null | string;
    sms: null | string;
    zalo: null | string;
  };
  status: string;
  metadata: unknown;
  joinedAt: string;
  level: MembershipCustomerLevel | null;
}

export interface PlatformPerson {
  customerId: string;
  email: null | string;
  status: string;
  createdAt: string;
  memberships: Array<PlatformPersonMembership>;
}

export interface PlatformPersonMembership {
  organizationId: string;
  organizationName: string;
  organizationStatus: string;
  memberId: string;
  displayName: null | string;
  status: string;
  joinedAt: string;
}

export interface MembershipCustomerLevel {
  id: string;
  name: string;
  source: MembershipLevelSource;
  reachedAt: null | string;
  multiplierBps: number;
}

export interface MembershipLevelChangeDto {
  id: string;
  from: {
    id: string;
    name: string;
  } | null;
  to: {
    id: string;
    name: string;
  } | null;
  cause: MembershipChangeCause;
  actorType: 'CREDENTIAL' | 'MEMBER' | 'SYSTEM' | 'USER';
  actorId: null | string;
  reason: null | string;
  rule: {
    rule: MembershipRule;
    total: number;
    target: null | number;
    countedSince: null | string;
    reversedTransactionId?: string;
  } | null;
  createdAt: string;
}

export interface MembershipLevelDto {
  id: string;
  name: string;
  target: number | null;
  multiplierBps: number;
  customers: number;
}

export interface MembershipLevelInput {
  id?: string;
  name: string;
  target?: number | null;
  multiplierBps?: number;
}

export interface MembershipTemplateDto {
  rule: MembershipRule;
  downgrade: MembershipDowngrade;
  levels: Array<{
    name: string;
    target: null | number;
    multiplierBps: number;
  }>;
}

export interface Notification {
  id: string;
  sequence: number;
  type: OrganizationEventType;
  severity: NotificationSeverity;
  organizationId: string;
  count: number;
  firstAt: string;
  lastAt: string;
  data: Record_string_unknown;
  unread: boolean;
}

export type OpenItem =
  | {
      kind: string;
      id: string;
      organizationId: string;
      createdAt: string;
      voucherId: string;
      voucherCode: string;
      voucherTitle: string;
    }
  | {
      kind: string;
      id: string;
      organizationId: string;
      createdAt: string;
      campaignName: string;
      startsAt: string;
      endsAt: string;
    }
  | {
      kind: string;
      id: string;
      organizationId: string;
      createdAt: string;
      voucherCode: string;
      voucherTitle: string;
    }
  | {
      kind: string;
      id: string;
      organizationId: string;
      createdAt: string;
      state: Exclude;
      tier: LicenseTier;
      planName: string;
      endsAt: string;
      graceEndsAt: string;
    }
  | {
      kind: string;
      id: string;
      organizationId: string;
      createdAt: string;
      paymentCode: string;
      expectedVnd: number;
      receivedVnd: number;
      orderExpiresAt: string;
    }
  | {
      kind: string;
      id: string;
      organizationId: string;
      createdAt: string;
      disputeKind: DisputeKind;
      memberName: null | string;
    }
  | {
      kind: string;
      id: string;
      organizationId: string;
      createdAt: string;
      organizationName: string;
    }
  | {
      kind: string;
      id: string;
      organizationId: string;
      createdAt: string;
      requestType: GovernanceRequestType;
    }
  | {
      kind: string;
      id: string;
      organizationId: null | string;
      createdAt: string;
      status: Extract;
      reason: null | string;
      amountVnd: number;
      owedRefundVnd: number;
    }
  | {
      kind: string;
      id: string;
      organizationId: null | string;
      createdAt: string;
      alertKind: 'MANY_READS' | 'READ_OUTSIDE_REVIEW';
      actorEmail: null | string;
    }
  | {
      kind: string;
      id: string;
      organizationId: null;
      createdAt: string;
      photos: number;
      certificates: number;
    };

export interface OpenItemCounts {
  total: number;
  byKind: OpenItemCountsByKind;
}

export interface OpenItemCountsByKind {
  voucherApproval?: number;
  campaignApproval?: number;
  voucherPublishFailed?: number;
  licenseRenewal?: number;
  paymentUnderpaid?: number;
  memberDispute?: number;
  organizationApplication?: number;
  changeRequest?: number;
  paymentTransfer?: number;
  identityDataAlert?: number;
  identityRetentionOverdue?: number;
}

export interface PlatformOpenItemGroup {
  organizationId: null | string;
  organizationName: null | string;
  items: Array<OpenItem>;
}

export interface AccountNotification {
  id: string;
  kind: AccountNotificationKind;
  organizationId: string;
  organizationName: string;
  organizationSlug: null | string;
  occurredAt: string;
  reason: null | string;
}

export interface AuthorizationPapers {
  status: 'ACCEPTED' | 'PENDING' | 'REJECTED';
  representativeName: string;
  representativeNationalIdLast4: string;
  sentAt: string;
  reason: null | string;
}

export interface ConsoleSetupItem {
  key: ConsoleSetupItemKey;
  done: boolean;
  included: boolean;
  upgradeTo: 'ENTERPRISE' | 'GROWTH' | 'STARTER' | 'TRIAL' | null;
}

export interface IdentityConsent {
  version: string;
  givenAt: string;
}

export interface IdentityDataAlert {
  id: string;
  kind: 'MANY_READS' | 'READ_OUTSIDE_REVIEW';
  organizationId: null | string;
  organizationName: null | string;
  actorEmail: null | string;
  detail: Record_string_unknown;
  createdAt: string;
  resolvedAt: null | string;
  resolvedByEmail: null | string;
  resolution: null | string;
}

export interface OnboardingCount {
  reason: string;
  count: number;
}

export interface PlatformVerification {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  organizationStatus: string;
  organizationType: 'COMPANY' | 'INDIVIDUAL_HOUSEHOLD' | null;
  legalName: null | string;
  taxId: null | string;
  representativeName: null | string;
  nationalIdLast4: null | string;
  verificationStatus: OrganizationVerificationStatus;
  claimConflict: 'NATIONAL_ID' | 'TAX_ID' | null;
  applicantName: string;
  applicantEmail: string;
  attempt: VerificationAttempt | null;
  certificate:
    | (RegistrationCertificate & {
        mimetype: string;
        fileExpiresAt: null | string;
        fileDeletedAt: null | string;
      })
    | null;
  authorization:
    | (AuthorizationPapers & {
        files: Array<{
          name: AuthorizationPaperName;
          mimetype: string;
        }>;
        filesDeletedAt: null | string;
        authorizedPerson: {
          fullName: null | string;
          nationalIdLast4: null | string;
        };
        certificateRead: {
          taxId: null | string;
          companyName: null | string;
          representatives: Array<{
            fullName: string;
            nationalIdLast4: null | string;
          }>;
        } | null;
      })
    | null;
  photos: Array<string>;
  actions: Array<string>;
  photosExpireAt: null | string;
  attempts: number;
}

export interface RegistrationCertificate {
  status: 'ACCEPTED' | 'PENDING' | 'REJECTED';
  taxId: string;
  representativeName: string;
  nationalIdLast4: string;
  uploadedAt: string;
  reason: null | string;
}

export interface VerificationAttempt {
  id: string;
  outcome: VerificationOutcome;
  reasons: Array<string>;
  idCard: VerificationIdCard | null;
  faceMatchScore: null | number;
  liveScore: null | number;
  createdAt: string;
}

export interface VerificationIdCard {
  nationalIdLast4: null | string;
  fullName: null | string;
  dateOfBirth: null | string;
  expiryDate: null | string;
  sources: Array<string>;
  conflicts: Array<string>;
}

export interface TestMessage {
  id: string;
  channel: OneTimeCodeChannel;
  destination: string;
  purpose: OneTimeCodePurpose;
  body: string;
  code: string;
  emailed: boolean;
  status: TestMessageStatus;
  attempts: number;
  createdAt: string;
  expiresAt: string;
  usedAt: null | string;
}

export interface ProgramTerms {
  status: string;
  earnBps: number;
  pointValueVnd: number;
  pendingPointValue: {
    vnd: number;
    effectiveAt: string;
  } | null;
  noticeDays: number;
  expiryMonths: null | number;
  expiryDays: null | number;
  initialBudget: number;
  budgetCap: number;
  policyVersion: number;
}

export interface PlatformApiCredential {
  id: string;
  name: string;
  keyPrefix: string;
  status: string;
  environment: ApiCredentialEnvironment;
  createdAt: string;
  lastUsedAt: null | string;
  blocked: {
    at: string;
    reasonCode: ApiKeyBlockReason;
    note: null | string;
  } | null;
}

export interface PlatformOrganizationAnalytics {
  organizationId: string;
  name: string;
  slug: string;
  status: string;
  earned: number;
  redeemed: number;
  activeMembers: number;
  enrolledMembers: number;
}

export interface PlatformOrganizationRef {
  organizationId: string;
  organizationName: string;
}

export type PlatformRequestLogEntry = RequestLogEntry & PlatformOrganizationRef;

export type PlatformRequestLogErrorGroup = RequestLogErrorGroup & PlatformOrganizationRef;

export interface ProgramFlagReasons {
  EARN_RATE_HIGH?: string;
  TOP_LEVEL_EARN_RATE_HIGH?: string;
  POINT_EXPIRY_SHORT?: string;
  BUDGET_UNDER_A_WEEK?: string;
  BUDGET_OVER_3_MONTHS?: string;
  BUDGET_CAP_OVER_24_MONTHS?: string;
}

export interface ProgramRulesVersion {
  version: number;
  change: ProgramRuleChange;
  earnBps: number;
  pointValueVnd: number;
  expiryMonths: null | number;
  expiryDays: null | number;
  noticeDays: number;
  announcedAt: string;
  effectiveAt: string;
  favourable: boolean;
}

export interface ReceiptChain {
  network: 'mainnet' | 'testnet';
  creditAccountId: null | string;
}

export interface ReceiptIssuer {
  name: string;
  logoUrl: null | string;
  verifiedBusiness: boolean;
}

export interface ReceiptStep {
  kind: ReceiptStepKind;
  points: null | number;
  signedBy: 'CUSTOMER' | 'OCTAP_FOR_BUSINESS' | null;
  at: string;
  ledger: LedgerRecord | null;
}

export interface LatencyPercentiles {
  p50: null | number;
  p95: null | number;
  p99: null | number;
}

export interface RequestLogBucket {
  start: string;
  requests: number;
  succeeded: number;
  clientErrors: number;
  serverErrors: number;
  p95LatencyMs: null | number;
}

export interface RequestLogCredentialRef {
  id: string;
  name: string;
  keyPrefix: string;
}

export interface RequestLogDetail {
  errorBody: unknown;
  transactions: Array<TransactionNow>;
  requestId: string;
  method: string;
  route: string;
  path: string;
  statusCode: number;
  latencyMs: number;
  category: RequestLogCategory;
  errorCode: null | string;
  errorMessage: null | string;
  credential: RequestLogCredentialRef;
  userAgent: null | string;
  createdAt: string;
}

export interface RequestLogEntry {
  requestId: string;
  method: string;
  route: string;
  path: string;
  statusCode: number;
  latencyMs: number;
  category: RequestLogCategory;
  errorCode: null | string;
  errorMessage: null | string;
  credential: RequestLogCredentialRef;
  userAgent: null | string;
  createdAt: string;
}

export interface RequestLogErrorGroup {
  method: string;
  route: string;
  statusCode: number;
  errorCode: null | string;
  errorMessage: null | string;
  count: number;
  firstSeenAt: string;
  lastSeenAt: string;
  lastRequestId: string;
}

export interface RequestLogStats {
  requests: number;
  succeeded: number;
  clientErrors: number;
  serverErrors: number;
  errorRate: number;
  latencyMs: LatencyPercentiles;
}

export interface PrepareVoucherUseRequest {
  serialCode: string;
  idempotencyKey: string;
  orderReference?: string;
}

export interface PrepareVoucherUseResponse {
  voucherOwnershipId: string;
  voucherId: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  voucherTitle: string;
  discountType?: null | string;
  discountValue?: null | string;
  isSandbox?: boolean;
  vouchers: Array<VoucherUseItem>;
  digest: null | string;
  transactionBytes: null | string;
  orderReference: null | string;
}

export interface PrepareVoucherUsesRequest {
  serialCodes: Array<string>;
  idempotencyKey: string;
  orderReference?: string;
}

export interface PrepareVoucherUsesResponse {
  isSandbox?: boolean;
  vouchers: Array<VoucherUseItem>;
  digest: null | string;
  transactionBytes: null | string;
  orderReference: null | string;
}

export interface RedeemVoucherResponse {
  voucherOwnershipId: string;
  voucherId: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  redeemedAt: string;
  voucherTitle: string;
  discountType?: null | string;
  discountValue?: null | string;
  blockchainDigest: string;
  isSandbox?: boolean;
  vouchers: Array<RedeemedVoucher>;
  orderReference: null | string;
}

export interface RedeemVouchersResponse {
  isSandbox?: boolean;
  vouchers: Array<RedeemedVoucher>;
  blockchainDigest: string;
  orderReference: null | string;
}

export interface RedeemedVoucher {
  voucherOwnershipId: string;
  voucherId: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  redeemedAt: string;
  voucherTitle: string;
  discountType?: null | string;
  discountValue?: null | string;
  blockchainDigest: string;
}

export type VoucherActorRef = {
  type: 'API_CREDENTIAL' | 'USER';
  id: string;
} | null;

export interface VoucherApprovalDto {
  id: string;
  status: VoucherApprovalStatus;
  submittedBy: {
    type: 'API_CREDENTIAL' | 'USER';
    id: string;
  } | null;
  submittedAt: string;
  reviewedById: null | string;
  reviewedAt: null | string;
  reason: null | string;
  snapshot: VoucherApprovalSnapshot | null;
}

export interface VoucherApprovalSnapshot {
  code: string;
  title: string;
  description: null | string;
  pointsCost: number;
  discountType: null | string;
  discountValue: null | string;
  terms: Record_string_unknown | null;
  totalSupply: null | number;
  perMemberLimit: null | number;
  startsAt: null | string;
  expiresAt: null | string;
  validForDays: null | number;
}

export interface VoucherBatchActionResult {
  voucherId: string;
  code: string;
  outcome: VoucherBatchOutcome;
  status: VoucherStatus;
  reason: null | string;
}

export interface VoucherBatchDto {
  id: string;
  organizationId: string;
  name: null | string;
  source: VoucherBatchSource;
  createdBy: {
    type: 'API_CREDENTIAL' | 'USER';
    id: string;
  } | null;
  createdAt: string;
  archivedAt: null | string;
  statusCounts: VoucherBatchStatusCounts;
}

export interface VoucherBatchItem {
  code: string;
  metadata?: Record_string_unknown;
  title: string;
  campaignId?: string;
  description?: string;
  pointsCost?: number;
  discountType?: 'FIXED_AMOUNT' | 'FREE_ITEM' | 'PERCENTAGE';
  discountValue?: string;
  terms?: Record_string_unknown;
  totalSupply?: number | null;
  perMemberLimit?: number | null;
  startsAt?: null | string;
  expiresAt?: null | string;
  validForDays?: null | number;
}

export type VoucherBatchItemResult =
  | {
      index: number;
      code: string;
      status: string;
      voucherId: null | string;
    }
  | {
      index: number;
      code: string;
      status: string;
      voucherId: string;
      movedToBatch: boolean;
    }
  | {
      index: number;
      code: string;
      status: string;
      voucherId: string;
      differences: Array<VoucherFieldDifference>;
    }
  | {
      index: number;
      code: string;
      status: string;
      voucherId: null | string;
      differences: Array<VoucherFieldDifference>;
    }
  | {
      index: number;
      code: null | string;
      status: string;
      error: {
        code: VoucherBatchItemErrorCode;
        field: null | string;
        message: string;
      };
    };

export interface VoucherBatchStatusCounts {
  DRAFT?: number;
  PENDING_APPROVAL?: number;
  ACTIVE?: number;
  PAUSED?: number;
  EXPIRED?: number;
  DEPLETED?: number;
  ARCHIVED?: number;
}

export interface VoucherCopyCounts {
  reserved: number;
  available: number;
  redeemed: number;
  expired: number;
  cancelled: number;
  paid: number;
  expiringSoon: number;
}

export interface VoucherCopyDto {
  id: string;
  voucherId: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  refundPolicy: VoucherRefundPolicySnapshot;
  claimedAt: string;
  redeemedAt: null | string;
  expiresAt: null | string;
  reissuedFromOwnershipId: null | string;
  member: {
    id: string;
    displayName: null | string;
  };
  issuedVia: 'FREE_CLAIM' | 'GRANT' | 'PAID_CLAIM' | 'REISSUE' | null;
  pointsPaid: number;
  orderReference: null | string;
  claimDigest: null | string;
  useDigest: null | string;
  reason: null | string;
}

export interface VoucherDto {
  id: string;
  organizationId: string;
  code: string;
  title: string;
  description?: null | string;
  pointsCost: number;
  discountType?: null | string;
  discountValue?: null | string;
  terms?: Record_string_unknown | null;
  publishStatus: VoucherPublishStatus;
  suiTermsId?: null | string;
  refundPolicy?: VoucherRefundPolicySnapshot | null;
  totalSupply?: null | number;
  perMemberLimit: null | number;
  claimedCount: number;
  status: VoucherStatus;
  startsAt?: null | string;
  expiresAt?: null | string;
  validForDays: null | number;
  metadata?: Record_string_unknown | null;
  approval?: VoucherApprovalDto | null;
  batchId?: null | string;
  campaignId?: null | string;
  createdBy: VoucherActorRef;
  activatedBy: VoucherActorRef;
  activatedAt: null | string;
  endedEarly: VoucherEndedEarly | null;
  createdAt: string;
  updatedAt: string;
  copyCounts?: VoucherCopyCounts;
}

export interface VoucherEndedEarly {
  endedAt: string;
  endedBy: VoucherActorRef;
}

export interface VoucherFieldDifference {
  field: string;
  stored: unknown;
  sent: unknown;
}

export interface VoucherOwnershipDto {
  isSandbox?: boolean;
  refundPolicy?: VoucherRefundPolicySnapshot;
  id: string;
  voucherId: string;
  organizationEndUserId: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  claimedAt: string;
  redeemedAt?: null | string;
  expiresAt?: null | string;
  reissuedFromOwnershipId?: null | string;
  voucher?: VoucherDto;
}

export interface VoucherSeen {
  voucherId: string;
  updatedAt: string;
}

export interface VoucherUseItem {
  voucherOwnershipId: string;
  voucherId: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  voucherTitle: string;
  discountType?: null | string;
  discountValue?: null | string;
}

export interface ArchivedOrganization {
  organizationId: string;
  name: string;
  slug: string;
  closedAt: string;
}

export interface ScheduledClosure {
  closesAt: null | string;
  paused: boolean;
}

export interface ScheduledSuspension {
  effectiveAt: string;
  notice: null | string;
  contactEmail: null | string;
}

export interface SuspendedOrganization {
  organizationId: string;
  name: string;
  slug: string;
  persona: OrganizationPersona;
  suspendedAt: string;
  notice: null | string;
  contactEmail: null | string;
  scheduledClosure?: ScheduledClosure;
}

export interface Trace {
  subject: TraceSubject;
  transaction: TraceTransaction | null;
  voucherCopy: TraceVoucherCopy | null;
  ledger: Array<TraceWrite>;
  deliveries: Array<TraceDelivery>;
  deliveriesAbsent: string | null;
}

export interface TraceActor {
  id: string;
  label: null | string;
}

export interface TraceChoice {
  subject: TraceSubject;
  at: string;
  summary: string;
}

export interface TraceDelivery {
  id: string;
  endpointId: string;
  eventType: string;
  status: WebhookDeliveryStatus;
  attemptCount: number;
  lastResponseStatus: null | number;
  createdAt: string;
}

export interface TraceExpiredRequest {
  requestId: string;
  credential: {
    id: string;
    name: string;
    keyPrefix: string;
  };
  occurredAt: string;
}

export interface TraceMoment {
  kind: TraceMomentKind;
  at: string;
  by?: 'BUSINESS' | 'CUSTOMER';
}

export interface TraceRequest {
  requestId: string;
  method: string;
  path: string;
  statusCode: number;
  latencyMs: number;
  credential: {
    id: string;
    name: string;
    keyPrefix: string;
  };
  createdAt: string;
}

export interface TraceSealedIn {
  periodId: string;
  periodStart: string;
  periodEnd: string;
  status: EvidencePeriodStatus;
}

export type TraceSubject =
  | {
      type: string;
      id: string;
    }
  | {
      type: string;
      id: string;
      voucherId: string;
    };

export interface TraceTransaction {
  id: string;
  organizationEndUserId: string;
  transactionType: LoyaltyTxType;
  pointsAmount: number;
  status: LoyaltyTxStatus;
  receiptReference: null | string;
  createdAt: string;
}

export interface TraceVia {
  clientName: string;
  tool: string;
  user: TraceActor;
}

export interface TraceVoucherCopy {
  id: string;
  voucherId: string;
  voucherTitle: string;
  serialCode: string;
  status: VoucherOwnershipStatus;
  organizationEndUserId: string;
  claimedAt: string;
}

export interface TraceWrite {
  step: TraceStep;
  timeline: Array<TraceMoment>;
  record: LedgerRecord | null;
  failureCode: 'BUDGET_EXHAUSTED' | 'CANCELLED' | 'NOT_SIGNED' | 'REJECTED' | null;
  request: TraceRequest | null;
  requestAbsent: 'CONSOLE' | 'EXPIRED' | 'MCP' | 'NOT_LOGGED' | 'PORTAL' | 'WORKER' | null;
  expiredRequest: TraceExpiredRequest | null;
  actor: TraceActor | null;
  via: TraceVia | null;
  sealedIn: TraceSealedIn | null;
  sealedAbsent: 'NOT_CONFIRMED' | 'NOT_IN_LEDGER' | 'NOT_SEALED_YET' | null;
}

export interface VoucherPlanIssue {
  field: null | string;
  message: string;
}

export interface VoucherPlanVoucher {
  code?: string;
  title: string;
  description?: string;
  pointsCost: number;
  discountType: 'FIXED_AMOUNT' | 'FREE_ITEM' | 'PERCENTAGE';
  discountValue?: string;
  totalSupply?: null | number;
  perMemberLimit?: null | number;
  startsAt?: null | string;
  expiresAt?: null | string;
  validForDays?: null | number;
  campaignId?: string;
}

export interface VoucherRefundPolicyDto {
  reason: string;
  createdByUserId: null | string;
  createdByCredentialId: null | string;
  createdAt: null | string;
  version: number;
  allowUnused: boolean;
  allowExpired: boolean;
  allowRedeemed: boolean;
  restockUnused: boolean;
  refundWindowDays: null | number;
}

export interface VoucherRefundPolicySnapshot {
  version: number;
  allowUnused: boolean;
  allowExpired: boolean;
  allowRedeemed: boolean;
  restockUnused: boolean;
  refundWindowDays: null | number;
}

export interface ErrorResponse {
  statusCode: number;
  message: string | Array<string>;
  error?: string;
}
