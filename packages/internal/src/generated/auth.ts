import type { OctapResponse } from '../types.js';
import { ApiGroup } from '../lib/api-group.js';
import type { HttpClient } from '../lib/http.js';
import type * as OpenApi from './openapi.js';

/** OpenAPI endpoint methods for the auth API group. */
export class AuthApi extends ApiGroup {
  constructor(http: HttpClient) {
    super(http);
  }
  /** Sends a GET request to /v1/identity/signer. */
  page(input: { organizationId: string }): Promise<OctapResponse<OpenApi.SignerPageResponse>> {
    return this.request<OpenApi.SignerPageResponse>({
      method: 'get',
      url: `/v1/identity/signer`,
      params: {
        organizationId: input.organizationId,
      },
    });
  }
  /** Sends a POST request to /v1/identity/signer/approve. */
  approve(
    input: OpenApi.SignerApproveInput,
  ): Promise<OctapResponse<OpenApi.SignerApproveResponse>> {
    return this.request<OpenApi.SignerApproveResponse>({
      method: 'post',
      url: `/v1/identity/signer/approve`,
      data: input,
    });
  }
  /** Sends a GET request to /v1/identity/portal/sign-in. */
  pageMemberPortalSignIn(input: {
    origin: string;
  }): Promise<OctapResponse<OpenApi.MemberPortalSignInPageResponse>> {
    return this.request<OpenApi.MemberPortalSignInPageResponse>({
      method: 'get',
      url: `/v1/identity/portal/sign-in`,
      params: {
        origin: input.origin,
      },
    });
  }
  /** Sends a POST request to /v1/identity/portal/sign-in/complete. */
  complete(
    input: OpenApi.MemberPortalSignInCompleteInput,
  ): Promise<OctapResponse<OpenApi.MemberPortalSignInCompleteResponse>> {
    return this.request<OpenApi.MemberPortalSignInCompleteResponse>({
      method: 'post',
      url: `/v1/identity/portal/sign-in/complete`,
      data: input,
    });
  }
  /** Sends a GET request to /v1/me. */
  profile(): Promise<OctapResponse<OpenApi.MemberPortalProfileResponse>> {
    return this.request<OpenApi.MemberPortalProfileResponse>({
      method: 'get',
      url: `/v1/me`,
    });
  }
  /** Sends a GET request to /v1/me/programs. */
  programs(): Promise<OctapResponse<OpenApi.MemberPortalProgramsResponse>> {
    return this.request<OpenApi.MemberPortalProgramsResponse>({
      method: 'get',
      url: `/v1/me/programs`,
    });
  }
  /** Sends a GET request to /v1/me/programs/{membershipId}/activity. */
  activity(input: {
    membershipId: string;
    before: string;
    limit: string;
  }): Promise<OctapResponse<OpenApi.MemberPortalActivityResponse>> {
    return this.request<OpenApi.MemberPortalActivityResponse>({
      method: 'get',
      url: `/v1/me/programs/${encodeURIComponent(input.membershipId)}/activity`,
      params: {
        before: input.before,
        limit: input.limit,
      },
    });
  }
  /** Sends a GET request to /v1/me/vouchers. */
  vouchers(): Promise<OctapResponse<OpenApi.MemberPortalVouchersResponse>> {
    return this.request<OpenApi.MemberPortalVouchersResponse>({
      method: 'get',
      url: `/v1/me/vouchers`,
    });
  }
  /** Sends a DELETE request to /v1/me/programs/{membershipId}/phone-sharing. */
  stopSharingPhone(input: {
    membershipId: string;
  }): Promise<OctapResponse<OpenApi.MemberPortalStopSharingPhoneResponse>> {
    return this.request<OpenApi.MemberPortalStopSharingPhoneResponse>({
      method: 'delete',
      url: `/v1/me/programs/${encodeURIComponent(input.membershipId)}/phone-sharing`,
    });
  }
  /** Sends a POST request to /v1/billing/sepay/webhook. */
  receive(
    input: OpenApi.SepayWebhookReceiveInput,
  ): Promise<OctapResponse<OpenApi.SepayWebhookReceiveResponse>> {
    return this.request<OpenApi.SepayWebhookReceiveResponse>({
      method: 'post',
      url: `/v1/billing/sepay/webhook`,
      data: input,
    });
  }
  /** Sends a GET request to /v1/export-jobs/{token}. */
  downloadLinkedExportJob(input: { token: string }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'get',
      url: `/v1/export-jobs/${encodeURIComponent(input.token)}`,
    });
  }
  /** Sends a POST request to /v1/identity/phone/send. */
  send(
    input: OpenApi.CustomerPhoneSendInput,
  ): Promise<OctapResponse<OpenApi.CustomerPhoneSendResponse>> {
    return this.request<OpenApi.CustomerPhoneSendResponse>({
      method: 'post',
      url: `/v1/identity/phone/send`,
      data: input,
    });
  }
  /** Sends a POST request to /v1/identity/phone/confirm. */
  confirm(
    input: OpenApi.CustomerPhoneConfirmInput,
  ): Promise<OctapResponse<OpenApi.CustomerPhoneConfirmResponse>> {
    return this.request<OpenApi.CustomerPhoneConfirmResponse>({
      method: 'post',
      url: `/v1/identity/phone/confirm`,
      data: input,
    });
  }
}
