import type { OctapResponse } from '../types.js';
import { ApiGroup } from '../lib/api-group.js';
import type { HttpClient } from '../lib/http.js';
import type * as OpenApi from './openapi.js';

/** OpenAPI endpoint methods for the identity API group. */
export class IdentityApi extends ApiGroup {
  constructor(http: HttpClient) {
    super(http);
  }
  /** Sends a GET request to /v1/identity/sign-in. */
  page(input: {
    organizationId: string;
    origin: string;
    ephemeralPublicKey: string;
  }): Promise<OctapResponse<OpenApi.IdentityPageResponse>> {
    return this.request<OpenApi.IdentityPageResponse>({
      method: 'get',
      url: `/v1/identity/sign-in`,
      params: {
        organizationId: input.organizationId,
        origin: input.origin,
        ephemeralPublicKey: input.ephemeralPublicKey,
      },
    });
  }
  /** Sends a POST request to /v1/identity/sign-in/complete. */
  complete(
    input: OpenApi.IdentityCompleteInput,
  ): Promise<OctapResponse<OpenApi.IdentityCompleteResponse>> {
    return this.request<OpenApi.IdentityCompleteResponse>({
      method: 'post',
      url: `/v1/identity/sign-in/complete`,
      data: input,
    });
  }
  /** Sends a POST request to /v1/identity/sign-in/phone. */
  sendPhoneCode(
    input: OpenApi.IdentitySendPhoneCodeInput,
  ): Promise<OctapResponse<OpenApi.IdentitySendPhoneCodeResponse>> {
    return this.request<OpenApi.IdentitySendPhoneCodeResponse>({
      method: 'post',
      url: `/v1/identity/sign-in/phone`,
      data: input,
    });
  }
  /** Sends a POST request to /v1/identity/sign-in/phone/verify. */
  verifyPhone(
    input: OpenApi.IdentityVerifyPhoneInput,
  ): Promise<OctapResponse<OpenApi.IdentityVerifyPhoneResponse>> {
    return this.request<OpenApi.IdentityVerifyPhoneResponse>({
      method: 'post',
      url: `/v1/identity/sign-in/phone/verify`,
      data: input,
    });
  }
  /** Sends a POST request to /v1/identity/sign-in/phone/share. */
  sharePhone(
    input: OpenApi.IdentitySharePhoneInput,
  ): Promise<OctapResponse<OpenApi.IdentitySharePhoneResponse>> {
    return this.request<OpenApi.IdentitySharePhoneResponse>({
      method: 'post',
      url: `/v1/identity/sign-in/phone/share`,
      data: input,
    });
  }
}
