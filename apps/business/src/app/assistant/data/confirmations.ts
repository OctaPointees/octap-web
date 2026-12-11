import type { AssistantConfirmation, ChainState, ConfirmationState } from './conversation';
import { t } from '@octap/shared/i18n';

/**
 * How the request proves who is signed in (OCT-432), as `consoleCredentials` in
 * `@octap/shared/authentication` does: the Google token as a bearer where one is held, else Core's
 * session cookie with the console header. Inlined so this file keeps only type imports.
 */
const consoleCredentials = (
  token: string | null,
): { credentials: RequestCredentials; headers: Record<string, string> } =>
  token
    ? {
        credentials: 'same-origin',
        headers: {
          Authorization: t('assistant.confirmations.bearerToken', {
            token: token,
          }),
        },
      }
    : { credentials: 'include', headers: { 'X-OctaP-Console': '1' } };

/**
 * Confirming a change the assistant prepared (OCT-422). Plain functions with type-only imports, so
 * `node --test` can check them.
 *
 * The header Core reads on the user's own request to make exactly the prepared change, once.
 */
export const CONFIRMATION_HEADER = 'X-Assistant-Confirmation';

/** A new card for a change Core just streamed: waiting for the user. */
export function pendingCard(
  confirmation: Omit<AssistantConfirmation, 'state' | 'resultId' | 'message'>,
): AssistantConfirmation {
  return {
    confirmationId: confirmation.confirmationId,
    method: confirmation.method,
    path: confirmation.path,
    body: confirmation.body,
    summary: confirmation.summary,
    expiresAt: confirmation.expiresAt,
    state: 'pending',
  };
}

/**
 * The card's state at `now`: a pending card past its expiry has expired, whether or not it was saved so,
 * unless a press of it may have reached Core (`sent`): then the change may have been made, `unknown`.
 */
export function stateAt(card: AssistantConfirmation, now: number): ConfirmationState {
  if (card.state !== 'pending' || Date.parse(card.expiresAt) > now) return card.state;
  return card.sent ? 'unknown' : 'expired';
}

/**
 * The console page to check a change on: the voucher it names, or the list it adds to (vouchers, batches,
 * campaigns). `undefined` for anything else.
 */
export function checkPageOf(
  card: AssistantConfirmation,
): { page: 'vouchers' | 'campaigns'; voucherId?: string } | undefined {
  const path = card.path.replace(/^\/v1\/console\/organizations\/[^/]+/, '');
  if (/^\/campaigns(\/|$)/.test(path)) return { page: 'campaigns' };
  const voucher = /^\/vouchers\/([^/]+)/.exec(path);
  if (voucher) return { page: 'vouchers', voucherId: voucher[1] };
  if (/^\/(vouchers|voucher-batches)(\/|$)/.test(path)) return { page: 'vouchers' };
  return undefined;
}

/** Whole minutes left before a pending card expires (at least 1 while any time is left). */
export function minutesLeft(card: AssistantConfirmation, now: number): number {
  return Math.max(0, Math.ceil((Date.parse(card.expiresAt) - now) / 60_000));
}

/**
 * The voucher a change made or changed, for a link: Core's answer to a new voucher, or the voucher the
 * path names (`.../vouchers/:id`, `.../vouchers/:id/submit`, …). `undefined` for anything else.
 */
export function voucherOf(card: AssistantConfirmation, answer: unknown): string | undefined {
  const match = /^\/v1\/console\/organizations\/[^/]+\/vouchers(?:\/([^/]+))?(?:\/[^/]+)?$/.exec(
    card.path,
  );
  if (!match) return undefined;
  if (match[1]) return match[1];
  const id = (answer as { id?: unknown } | null)?.id;
  return typeof id === 'string' && id ? id : undefined;
}

export type ConfirmOutcome =
  | { kind: 'done'; answer: unknown }
  | { kind: 'signed-out' }
  /**
   * No answer (the network): the card stays pending. Pressing again makes the change if the request
   * never reached Core, or gets Core's first answer if it was made; otherwise it is `unknown`.
   */
  | { kind: 'retry'; message: string }
  | { kind: 'expired' | 'failed' | 'unknown'; message: string };

/** What the card says when the change may have been made: never "nothing was changed". */
export const MAY_HAVE_BEEN_MADE = () => t('assistant.confirmations.octapMayHaveMadeThisChange');

/**
 * Core's 409 for a confirmation already used or expired ("This change was already made, or its
 * confirmation expired"), as opposed to the route refusing the change itself (a code already taken, a
 * voucher changed since), which Core answers with its own reason and keeps the change pending.
 */
const USED_UP = /already made|confirmation expired/i;

/**
 * What a refused Confirm means for the card. Core's message is shown when it says what to do. `sent`: an
 * earlier press of this card may have reached Core.
 *
 * Core keeps a change's answer only when it was made; after a 5xx the change stays used, as it may have
 * been made, and no answer is kept. So a 5xx, or "already made" after a press that may have reached Core,
 * means the change may exist: `unknown`, never "expired, nothing changed", or the user prepares it twice.
 */
export function outcomeOf(
  status: number,
  message: string | undefined,
  sent = false,
): ConfirmOutcome {
  if (status === 401) return { kind: 'signed-out' };
  if (status >= 500) return { kind: 'unknown', message: MAY_HAVE_BEEN_MADE() };
  // The route refused the change itself (a code taken, a voucher gone): its reason; Core kept it pending.
  if ((status === 409 || status === 404) && message && !USED_UP.test(message))
    return { kind: 'failed', message };
  if (sent && (status === 409 || status === 404))
    return { kind: 'unknown', message: MAY_HAVE_BEEN_MADE() };
  if (status === 409 || status === 404)
    return {
      kind: 'expired',
      message: t('assistant.confirmations.thisChangeExpiredOrWasAlready'),
    };
  if (status === 402)
    return {
      kind: 'failed',
      message: message ?? t('assistant.confirmations.notInYourPlanSeePlan'),
    };
  if (status === 403 || status === 400 || status === 422)
    return {
      kind: 'failed',
      message: message ?? t('assistant.confirmations.youCantMakeThisChange'),
    };
  return { kind: 'failed', message: t('assistant.confirmations.theChangeCouldNotBeMade') };
}

/**
 * The user's Confirm: their own request for exactly the prepared change, with its confirmation. Through
 * `fetch`, like the answer stream, because the SDK client sends no extra headers. A retry of the same
 * request gets Core's first answer back, so a double click changes nothing.
 */
export async function confirmChange({
  apiBaseUrl,
  token,
  card,
  signal,
}: {
  apiBaseUrl: string;
  token: string | null;
  card: AssistantConfirmation;
  signal?: AbortSignal;
}): Promise<ConfirmOutcome> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${card.path}`, {
      method: card.method,
      credentials: consoleCredentials(token).credentials,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        [CONFIRMATION_HEADER]: card.confirmationId,
        ...consoleCredentials(token).headers,
      },
      body: JSON.stringify(card.body),
      signal,
    });
  } catch {
    // Maybe sent, maybe not: pressing again makes it if it never reached Core, or gets the first answer if
    // it was made. The card remembers it was sent, so a later "already made" reads as maybe made.
    return {
      kind: 'retry',
      message: t('assistant.confirmations.noAnswerFromOctapCheckYour'),
    };
  }
  const answer: unknown = await response.json().catch(() => null);
  if (response.ok) return { kind: 'done', answer };
  const message = (answer as { message?: unknown } | null)?.message;
  return outcomeOf(
    response.status,
    typeof message === 'string' && message ? message : undefined,
    card.sent === true,
  );
}

/**
 * The voucher whose terms a confirmed change puts on-chain, which then publishes in the background:
 * activating it (`PATCH … { status: 'ACTIVE' }`) or approving it. `undefined` for any other change.
 */
export function publishedVoucherOf(card: AssistantConfirmation): string | undefined {
  const match = /^\/v1\/console\/organizations\/[^/]+\/vouchers\/([^/]+)(\/approve)?$/.exec(
    card.path,
  );
  if (!match) return undefined;
  if (match[2]) return card.method === 'POST' ? match[1] : undefined;
  return card.method === 'PATCH' && card.body.status === 'ACTIVE' ? match[1] : undefined;
}

/** Where publishing stands, from the voucher as Core reads it now. */
export function chainStateOf(voucher: { status?: unknown; publishStatus?: unknown }): ChainState {
  if (voucher.publishStatus === 'PUBLISHED') return 'live';
  if (voucher.publishStatus === 'FAILED') return 'failed';
  if (voucher.status === 'PENDING_APPROVAL') return 'waiting_approval';
  return 'publishing';
}

/** How often, and for how long, an open card asks Core whether publishing is done. */
export const CHAIN_POLL_MS = 3_000;
export const CHAIN_WATCH_MS = 45_000;
