import type { OctapResponse } from '../types.js';
import { ApiGroup } from '../lib/api-group.js';
import type { HttpClient } from '../lib/http.js';
import type * as OpenApi from './openapi.js';

/** OpenAPI endpoint methods for the auth API group. */
export class AuthApi extends ApiGroup {
  constructor(http: HttpClient) {
    super(http);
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
  /** Sends a GET request to /v1/exports/{token}/{file}. */
  downloadLinkedExport(input: { token: string }): Promise<OctapResponse<unknown>> {
    return this.request<unknown>({
      method: 'get',
      url: `/v1/exports/${encodeURIComponent(input.token)}/{file}`,
    });
  }
}
