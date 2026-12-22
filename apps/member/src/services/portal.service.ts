import type {
  MemberPortalActivityResponse,
  MemberPortalDispute,
  MemberPortalDisputeEvidenceResponse,
  MemberPortalListDisputesResponse,
  MemberPortalFileDisputeInput,
  MemberPortalProfileResponse,
  MemberPortalProgramsResponse,
  MemberPortalSignInCompleteResponse,
  MemberPortalStopSharingPhoneResponse,
  MemberPortalVouchersResponse,
} from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

/**
 * Why the portal couldn't answer, in the words the pages use. `refused` is Core turning a request
 * down (409) and `invalid` a body it doesn't accept (400).
 */
export type PortalProblem = 'signed-out' | 'not-found' | 'refused' | 'invalid' | 'unavailable';

export class PortalError extends Error {
  readonly problem: PortalProblem;
  /** Core's `code` for a refusal, such as `DISPUTE_LIMIT`; empty when it sends none. */
  readonly code: string;

  constructor(problem: PortalProblem, code = '') {
    super(problem);
    this.problem = problem;
    this.code = code;
  }
}

/** The `code` in Core's error body, when it sends one. */
async function codeOf(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { code?: unknown };
    if (typeof body.code === 'string') return body.code;
  } catch {
    // No JSON body: the status alone says enough.
  }
  return '';
}

const base = import.meta.env.VITE_CORE_API_URL ?? '';

/** Where Core's pages are served from: its own origin, or this app's when the dev server proxies it. */
export const coreOrigin = () => (base ? new URL(base).origin : window.location.origin);

/**
 * The customer's own portal session, sent as a bearer token and never as a cookie: Core answers
 * these routes for any origin, without credentials.
 */
async function request<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      credentials: 'omit',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new PortalError('unavailable');
  }
  if (response.status === 401) throw new PortalError('signed-out');
  if (response.status === 404) throw new PortalError('not-found');
  if (response.status === 409) throw new PortalError('refused', await codeOf(response));
  if (response.status === 400) throw new PortalError('invalid');
  if (!response.ok) throw new PortalError('unavailable');
  return (await response.json()) as T;
}

export const portalService = {
  profile: (token: string) => request<MemberPortalProfileResponse>(token, '/v1/me'),
  programs: (token: string) => request<MemberPortalProgramsResponse>(token, '/v1/me/programs'),
  activity: (token: string, membershipId: string, before?: string) =>
    request<MemberPortalActivityResponse>(
      token,
      `/v1/me/programs/${encodeURIComponent(membershipId)}/activity${
        before ? `?before=${encodeURIComponent(before)}` : ''
      }`,
    ),
  vouchers: (token: string) => request<MemberPortalVouchersResponse>(token, '/v1/me/vouchers'),
  stopSharingPhone: (token: string, membershipId: string) =>
    request<MemberPortalStopSharingPhoneResponse>(
      token,
      `/v1/me/programs/${encodeURIComponent(membershipId)}/phone-sharing`,
      { method: 'DELETE' },
    ),
  /** The customer's reports at this shop, newest first. */
  disputes: (token: string, membershipId: string) =>
    request<MemberPortalListDisputesResponse>(
      token,
      `/v1/me/programs/${encodeURIComponent(membershipId)}/disputes`,
    ),
  /** The timeline of what one report is about, as the shop's Owner reads it. */
  disputeEvidence: (token: string, membershipId: string, disputeId: string) =>
    request<MemberPortalDisputeEvidenceResponse>(
      token,
      `/v1/me/programs/${encodeURIComponent(membershipId)}/disputes/${encodeURIComponent(disputeId)}/evidence`,
    ),
  fileDispute: (token: string, membershipId: string, body: MemberPortalFileDisputeInput) =>
    request<MemberPortalDispute>(
      token,
      `/v1/me/programs/${encodeURIComponent(membershipId)}/disputes`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
};

/** The message Core's portal sign-in page posts back to this page. */
const SIGN_IN_MESSAGE = 'octap:member-portal-sign-in';

export type SignInOutcome =
  | { kind: 'signed-in'; token: string; expiresAt: number }
  /** A Google account that is a customer at no shop: the empty portal. */
  | { kind: 'no-rewards' }
  | { kind: 'closed' }
  | { kind: 'blocked' }
  | { kind: 'failed'; message: string };

/**
 * Opens Core's sign-in page in a popup and waits for its answer. Must run in a click handler, or
 * the browser blocks the window. Closing the window is not an error: the customer stays on M0.
 */
export function signInWithPopup(): Promise<SignInOutcome> {
  const origin = coreOrigin();
  const url = new URL('/v1/identity/portal/sign-in', origin);
  url.searchParams.set('origin', window.location.origin);
  const popup = window.open(url.toString(), 'octap-portal-sign-in', 'popup,width=480,height=640');
  if (!popup) return Promise.resolve({ kind: 'blocked' });
  return new Promise((resolve) => {
    const finish = (outcome: SignInOutcome) => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(poll);
      resolve(outcome);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== popup || event.origin !== origin) return;
      const data = event.data as {
        type?: unknown;
        result?: MemberPortalSignInCompleteResponse;
        error?: { message?: unknown };
      } | null;
      if (data?.type !== SIGN_IN_MESSAGE) return;
      if (data.error) {
        const message = typeof data.error.message === 'string' ? data.error.message : '';
        finish({
          kind: 'failed',
          message: message || t('services.portalService.signInFailedPleaseTryAgain'),
        });
        return;
      }
      const result = data.result;
      if (result?.token && typeof result.expiresAt === 'number')
        finish({ kind: 'signed-in', token: result.token, expiresAt: result.expiresAt * 1000 });
      else finish({ kind: 'no-rewards' });
    };
    // The page posts just before closing itself; a moment later, a closed window means "cancelled".
    let closedAt: number | undefined;
    const poll = window.setInterval(() => {
      if (!popup.closed) return;
      closedAt ??= Date.now();
      if (Date.now() - closedAt >= 1000) finish({ kind: 'closed' });
    }, 500);
    window.addEventListener('message', onMessage);
  });
}
