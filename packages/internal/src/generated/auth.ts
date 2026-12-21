import type { OctapResponse } from '../types.js';
import { ApiGroup } from '../lib/api-group.js';
import type { HttpClient } from '../lib/http.js';
import type * as OpenApi from './openapi.js';

/** OpenAPI endpoint methods for the auth API group. */
export class AuthApi extends ApiGroup {
  constructor(http: HttpClient) {
    super(http);
  }
  /** Sends a GET request to /v1/public/campaign-images/{organizationId}/{campaignId}/{imageId}. */
  image(input: {
    organizationId: string;
    campaignId: string;
    imageId: string;
  }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'get',
      url: `/v1/public/campaign-images/${encodeURIComponent(input.organizationId)}/${encodeURIComponent(input.campaignId)}/${encodeURIComponent(input.imageId)}`,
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
  /** Sends a GET request to /v1/evidence-drive/callback. */
  callback(input: { code: string; state: string; error: string }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'get',
      url: `/v1/evidence-drive/callback`,
      params: {
        code: input.code,
        state: input.state,
        error: input.error,
      },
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
