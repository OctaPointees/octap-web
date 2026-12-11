import type { OpenPage } from '../domain/openPage';
import type { AssistantTurn } from './conversation';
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
          Authorization: t('assistant.stream.bearerToken', {
            token: token,
          }),
        },
      }
    : { credentials: 'include', headers: { 'X-OctaP-Console': '1' } };

/**
 * The answer stream's events, copied from Core's `@octap/contracts` (`assistant.ts`), which isn't
 * in the OpenAPI spec. Keep in step with it. The stream always ends with `done` or `error`.
 */
export type AssistantStopReason = 'complete' | 'tool_limit' | 'length' | 'refused';

export type AssistantStreamEvent =
  /** The next piece of the answer. */
  | { type: 'text'; text: string }
  /** The assistant started reading data with this tool, such as `find_member`. */
  | { type: 'tool'; name: string; id?: string }
  /** That tool failed or was refused, for example because the user's access changed. */
  | { type: 'tool_error'; name: string; id?: string }
  /** The tool call with this id returned. */
  | { type: 'tool_done'; name: string; id: string }
  /** The model declined to answer. */
  | { type: 'refusal'; category: string | null }
  /** The turn ended. `reason` says why the answer may be incomplete. */
  | { type: 'done'; reason: AssistantStopReason }
  /**
   * The assistant prepared a change (OCT-422). Nothing is made until the user presses Confirm on its
   * card; the summary is Core's, not the model's.
   */
  | { type: 'confirmation'; confirmation: StreamedConfirmation }
  /** The turn failed after the stream started. The message is safe to show. */
  | { type: 'error'; message: string };

/** `McpConfirmation` in Core: the exact request Confirm sends, and when it stops working. */
export interface StreamedConfirmation {
  confirmationId: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  body: Record<string, unknown>;
  summary: string;
  expiresAt: string;
}

/** The browser's IANA time zone, such as `Asia/Ho_Chi_Minh`; Core falls back to UTC without it. */
function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

/**
 * What to tell the user when a question failed. Core's refusals before the stream get a plain
 * explanation: 503 when the assistant isn't set up, 403 when the user has no access to this
 * organization, 402 when the organization's license doesn't include it (OCT-329; Core's message
 * says which feature or limit). Rate limits and rejected questions keep Core's message, which says
 * what to do; a network failure or anything else gets a general one. (401 signs the user out.)
 */
export function assistantErrorMessage(cause: unknown): string {
  if (cause instanceof AssistantRequestError) {
    if (cause.status === 503) return t('assistant.stream.theAssistantIsNotAvailableRight');
    if (cause.status === 402)
      return `Not in your plan: ${cause.message} See Plan & Billing to change your license.`;
    if (cause.status === 403) return t('assistant.stream.youDontHaveAccessToThe');
    if (cause.status === 429 || cause.status === 400) return cause.message;
  }
  return t('assistant.stream.theAssistantCouldNotAnswerCheck');
}

/** Core refused the request before the stream began: settings, limits, membership or rate. */
export class AssistantRequestError extends Error {
  // A plain field, not a constructor parameter property, so `node --test` can strip the types.
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * Asks Core's dashboard assistant (`POST .../assistant/messages`) and calls `onEvent` with each
 * event as it arrives. The SDK client reads JSON only, so this reads the Server-Sent Events stream
 * with `fetch`, sending the console user's Google ID token. Resolves when the stream ends; an
 * aborted `signal` stops it, and Core then cancels the turn.
 */
export async function streamAssistant({
  apiBaseUrl,
  token,
  organizationId,
  chatId,
  page,
  message,
  history,
  signal,
  onEvent,
}: {
  apiBaseUrl: string;
  token: string | null;
  organizationId: string;
  /** Lets Core keep what its tools returned for a short while, for follow-ups in this chat. */
  chatId?: string;
  page?: OpenPage;
  message: string;
  history: AssistantTurn[];
  signal: AbortSignal;
  onEvent: (event: AssistantStreamEvent) => void;
}): Promise<void> {
  const response = await fetch(
    `${apiBaseUrl}/v1/console/organizations/${encodeURIComponent(organizationId)}/assistant/messages`,
    {
      method: 'POST',
      credentials: consoleCredentials(token).credentials,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...consoleCredentials(token).headers,
      },
      // The user's time zone, so the assistant knows what 'today' and 'last week' mean for them.
      body: JSON.stringify({ message, history, chatId, page, timeZone: browserTimeZone() }),
      signal,
    },
  );

  if (!response.ok || !response.body) {
    let reason = t('assistant.stream.theAssistantCouldNotAnswerRight');
    try {
      const body = (await response.json()) as { message?: unknown };
      if (typeof body.message === 'string') reason = body.message;
    } catch {
      /* Not JSON: keep the general message. */
    }
    throw new AssistantRequestError(reason, response.status);
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    // Events are separated by a blank line. Comment lines (`:`) only keep the connection alive.
    let end: number;
    while ((end = buffer.search(/\r?\n\r?\n/)) !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end).replace(/^\r?\n\r?\n/, '');
      const data = block
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trimStart())
        .join('\n');
      if (!data) continue;
      let event: AssistantStreamEvent;
      try {
        event = JSON.parse(data) as AssistantStreamEvent;
      } catch {
        // A malformed event is skipped rather than ending the answer.
        continue;
      }
      try {
        onEvent(event);
      } catch (error) {
        // Ours to fix: one event we couldn't show doesn't end the answer, but it isn't hidden either.
        console.error('Could not handle an assistant event', event.type, error);
      }
    }
  }
}
