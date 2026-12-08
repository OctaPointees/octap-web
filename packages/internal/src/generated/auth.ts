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
  page(input: { organizationId: unknown }): Promise<OctapResponse<OpenApi.SignerPageResponse>> {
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
