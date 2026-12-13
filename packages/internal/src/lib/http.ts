import type { OctapResponse } from '../types.js';
import { OctapError } from './errors.js';

type QueryValue = string | number | boolean | null | undefined;

/** One request as the generated endpoint classes describe it. */
export interface RequestConfig {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  /** Path relative to the API origin, already URL-encoded. */
  url: string;
  /** Query parameters; `undefined` and `null` values are left out. */
  params?: Record<string, QueryValue | readonly QueryValue[]>;
  headers?: Record<string, string>;
  /** JSON request body. */
  data?: unknown;
  /**
   * A public route that never asks who is calling, such as `/health`: sent with no token, no
   * cookie and no console header. Core answers an origin outside `CONSOLE_ORIGINS` with `*` and no
   * credentials, and the browser refuses a credentialed request that gets that answer.
   */
  anonymous?: boolean;
}

/** Core's `code` when a console change needs a code from the user's sign-in email first. */
export const EMAIL_CODE_REQUIRED = 'EMAIL_CODE_REQUIRED';
/** Core's `code` when an active organization must be verified before the console uses it. */
export const VERIFICATION_REQUIRED = 'VERIFICATION_REQUIRED';
const CONSOLE_ORGANIZATION = /^\/v1\/console\/organizations\/([^/?]+)\//;

const REQUEST_TIMEOUT_MS = 30_000;
/** Core refuses a request its console session cookie authenticates without this header. */
export const CONSOLE_REQUEST_HEADER = 'X-OctaP-Console';

/** Shared `fetch` transport and response normalization. */
export class HttpClient {
  private readonly baseUrl: string;

  constructor(
    apiBaseUrl: string,
    /** Returns the current bearer token, or `null` when signed out. */
    private readonly getAccessToken: () => string | null,
    /** Called when Core answers 401: the credential, token or session, no longer works. */
    private readonly onUnauthorized?: () => void,
    /** Called on 403 `EMAIL_CODE_REQUIRED`: `true` once the user entered the code (`ClientProps`). */
    private readonly onEmailCodeRequired?: (organizationId: string) => Promise<boolean>,
    /** Called on 403 `VERIFICATION_REQUIRED`: the organization must be verified first (`ClientProps`). */
    private readonly onVerificationRequired?: (organizationId: string) => void,
  ) {
    this.baseUrl = apiBaseUrl.replace(/\/+$/, '');
  }

  /**
   * Sends a request and converts success or failure to the common result shape. A console change
   * Core refuses for want of an email code is sent once more after the app got the code.
   */
  async request<T>(config: RequestConfig): Promise<OctapResponse<T>> {
    const result = await this.send<T>(config);
    const organizationId = CONSOLE_ORGANIZATION.exec(config.url)?.[1];
    if (
      this.onEmailCodeRequired &&
      organizationId !== undefined &&
      result.error?.status === 403 &&
      isEmailCodeRequired(result.error.body) &&
      (await this.askForEmailCode(decodeURIComponent(organizationId)))
    )
      return this.send<T>(config);
    if (
      this.onVerificationRequired &&
      organizationId !== undefined &&
      result.error?.status === 403 &&
      hasCode(result.error.body, VERIFICATION_REQUIRED)
    ) {
      try {
        this.onVerificationRequired(decodeURIComponent(organizationId));
      } catch {
        // The app's handler must never turn the refusal into another error.
      }
    }
    return result;
  }

  private async askForEmailCode(organizationId: string): Promise<boolean> {
    try {
      return (await this.onEmailCodeRequired?.(organizationId)) === true;
    } catch {
      return false;
    }
  }

  private async send<T>(config: RequestConfig): Promise<OctapResponse<T>> {
    const anonymous = config.anonymous === true;
    const token = anonymous ? null : this.getAccessToken();
    let response: Response;
    try {
      response = await fetch(this.buildUrl(config), {
        method: config.method.toUpperCase(),
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        // With a token, the bearer header proves who is signed in. Without one, the console session
        // cookie Core set at sign-in does (OCT-432): sent to Core's origin with the console header,
        // which Core requires of every cookie request. A public route gets neither.
        credentials: anonymous ? 'omit' : token !== null ? 'same-origin' : 'include',
        headers: {
          Accept: 'application/json',
          ...(config.data !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...config.headers,
          ...(anonymous
            ? {}
            : token !== null
              ? { Authorization: `Bearer ${token}` }
              : { [CONSOLE_REQUEST_HEADER]: '1' }),
        },
        ...(config.data !== undefined ? { body: JSON.stringify(config.data) } : {}),
      });
    } catch (error: unknown) {
      return {
        data: null,
        error: new OctapError(
          error instanceof Error ? error.message : String(error),
          'NETWORK_ERROR',
        ),
      };
    }

    // Signed out: the token expired, or the session ended or was signed out in another tab.
    if (response.status === 401) {
      try {
        this.onUnauthorized?.();
      } catch {
        // The app's handler failing must not hide the 401 from the caller.
      }
    }

    const body = await readBody(response);
    if (!response.ok) {
      const message =
        typeof body === 'object' && body !== null && 'message' in body
          ? String(body.message)
          : `Core request failed (${response.status}).`;
      return { data: null, error: new OctapError(message, 'HTTP_ERROR', response.status, body) };
    }
    return { data: body as T, error: null };
  }

  private buildUrl({ url, params }: RequestConfig): string {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(params ?? {})) {
      for (const item of Array.isArray(value) ? value : [value]) {
        if (item !== undefined && item !== null) query.append(name, String(item));
      }
    }
    const search = query.toString();
    return `${this.baseUrl}${url}${search === '' ? '' : `?${search}`}`;
  }
}

function isEmailCodeRequired(body: unknown): boolean {
  return hasCode(body, EMAIL_CODE_REQUIRED);
}

function hasCode(body: unknown, code: string): boolean {
  return typeof body === 'object' && body !== null && (body as { code?: unknown }).code === code;
}

/** Parses JSON when possible, falls back to text, and returns `null` for an empty body. */
async function readBody(response: Response): Promise<unknown> {
  const text = await response.text().catch(() => '');
  if (text === '') return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}
