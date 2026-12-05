import type { AssistantConfirmation, ChainState, ConfirmationState } from './conversation';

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

/** The card's state at `now`: a pending card past its expiry has expired, whether or not it was saved so. */
export function stateAt(card: AssistantConfirmation, now: number): ConfirmationState {
  return card.state === 'pending' && Date.parse(card.expiresAt) <= now ? 'expired' : card.state;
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
  /** Not sent, or no answer: the card stays pending, and pressing Confirm again is safe. */
  | { kind: 'retry'; message: string }
  | { kind: 'expired' | 'failed'; message: string };

/**
 * Core's 409 for a confirmation already used or expired ("This change was already made, or its
 * confirmation expired"), as opposed to the route refusing the change itself (a code already taken, a
 * voucher changed since), which Core answers with its own reason and keeps the change pending.
 */
const USED_UP = /already made|confirmation expired/i;

/** What a refused Confirm means for the card. Core's message is shown when it says what to do. */
export function outcomeOf(status: number, message: string | undefined): ConfirmOutcome {
  if (status === 401) return { kind: 'signed-out' };
  if (status === 409 && message && !USED_UP.test(message)) return { kind: 'failed', message };
  if (status === 409 || status === 404)
    return {
      kind: 'expired',
      message: 'This change expired or was already made. Ask the assistant again.',
    };
  if (status === 402)
    return { kind: 'failed', message: message ?? 'Not in your plan. See Plan & Billing.' };
  if (status === 403 || status === 400 || status === 422)
    return { kind: 'failed', message: message ?? "You can't make this change." };
  if (status >= 500)
    return {
      kind: 'retry',
      message: 'OctaP could not make the change just now. Press Confirm again.',
    };
  return { kind: 'failed', message: 'The change could not be made. Ask the assistant again.' };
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
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        [CONFIRMATION_HEADER]: card.confirmationId,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(card.body),
      signal,
    });
  } catch {
    // Maybe made, maybe not: Core answers a retry with the first result, so trying again is safe.
    return {
      kind: 'retry',
      message: 'No answer from OctaP. Check your connection and press Confirm again.',
    };
  }
  const answer: unknown = await response.json().catch(() => null);
  if (response.ok) return { kind: 'done', answer };
  const message = (answer as { message?: unknown } | null)?.message;
  return outcomeOf(response.status, typeof message === 'string' && message ? message : undefined);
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
