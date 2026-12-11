import { t } from '@octap/shared/i18n';
/**
 * The dashboard assistant's chats, kept in the browser (OCT-309). Core stores no conversation: every
 * message sends the history with it (`POST .../assistant/messages`, OCT-308), so resuming a chat
 * sends its earlier turns again and the assistant picks up where it left off.
 *
 * They live in `localStorage`, under one prefix per user and organization (the scope), so another
 * account or organization never sees them. Each chat has its own keys: its details, its turns, and
 * the message being typed in it. Each page of the dashboard also remembers its chat. There is no shared list to keep in step, so two tabs working in
 * different chats never overwrite each other.
 *
 * Plain functions over a `Storage`, with no React and no imports, so `node --test` can check them.
 * Every storage call is guarded: private mode or blocked site data only means nothing is kept.
 */

/** One tool the assistant read data with while answering, such as `find_member`. */
export interface AssistantToolUse {
  name: string;
  /** The tool failed or was refused. */
  failed: boolean;
  /** Core's id for this call, to tell apart two calls of one tool. */
  id?: string;
  /** When the call started (epoch ms), and how long it took once it ended. */
  at?: number;
  durationMs?: number;
}

/**
 * Where a change the assistant prepared stands (OCT-422). Only `pending` can be confirmed or cancelled;
 * a saved card in any other state stays as it is, never clickable again. `unknown`: a Confirm got no
 * clear answer (a 5xx, or "already made" after a press that may have reached Core), so the change may
 * have been made; the user checks before asking for it again.
 */
export type ConfirmationState = 'pending' | 'done' | 'cancelled' | 'expired' | 'failed' | 'unknown';

/**
 * A change the assistant prepared, as Core streamed it (`McpConfirmation`), and what became of it. Confirm
 * sends `method` to `path` with `body` and `X-Assistant-Confirmation: <confirmationId>`, as the user.
 */
/**
 * After a confirmed change that puts a voucher's terms on-chain (activating or approving it): Core only
 * queued it, and the worker publishes it. `live` once it is on-chain, `failed` when the worker couldn't,
 * `waiting_approval` when it went to an Owner instead.
 */
export type ChainState = 'publishing' | 'live' | 'failed' | 'waiting_approval';

export interface AssistantConfirmation {
  confirmationId: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  body: Record<string, unknown>;
  /** Core's own words for the change, never the model's. */
  summary: string;
  /** ISO time after which Core no longer makes it. */
  expiresAt: string;
  state: ConfirmationState;
  /** What the change made or changed, when Core's answer names it (a voucher's id). */
  resultId?: string;
  /** Why it couldn't be made, to show on the card. */
  message?: string;
  /** For a change that publishes on-chain, where publishing stands. */
  chain?: ChainState;
  /**
   * A press got no answer (the network): it may have reached Core and made the change, so a later
   * "already made" means `unknown`, not `expired`.
   */
  sent?: true;
}

export interface AssistantTurn {
  role: 'user' | 'assistant';
  text: string;
  /** An answer's tool calls, in order. Shown in the chat only; never sent to Core. */
  tools?: AssistantToolUse[];
  /** Changes the answer prepared, for the user to confirm (OCT-422). Shown in the chat only. */
  confirmations?: AssistantConfirmation[];
  /** When a question was sent (epoch ms). */
  at?: number;
  /** When the answer was asked for (epoch ms), and how long it took once it ended. */
  startedAt?: number;
  durationMs?: number;
}

/** A chat as the history lists it. Its turns are stored apart, and read only when it opens. */
export interface ChatMeta {
  id: string;
  title: string;
  /** Epoch ms. */
  createdAt: number;
  /** When a question was last asked in it (epoch ms): the history lists the newest first. */
  updatedAt: number;
  archived: boolean;
}

export interface Conversation {
  turns: AssistantTurn[];
  /**
   * The last answer never finished: the page went away while it was streaming. Core aborts that turn
   * when the request closes, so it can't be resumed and the user asks again.
   */
  interrupted: boolean;
}

/** The part of `Storage` this needs: `localStorage` in the app, a fake in tests. */
export type ChatStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

/** Core's limits on one request (`assistant.service.ts`). */
export const MAX_MESSAGE_CHARS = 4_000;
export const MAX_HISTORY_TURNS = 40;
export const MAX_CONVERSATION_CHARS = 60_000;

/** The longest title kept, as the rename box allows. */
export const MAX_TITLE_CHARS = 60;

const PREFIX = 'octap.business.assistant.';
const VERSION = 1;
/** Stands for the id in the draft key of a chat that isn't started yet. */
const NEW_CHAT = 'new';

const KEY_KINDS = ['meta', 'turns', 'draft', 'page'] as const;
type KeyKind = (typeof KEY_KINDS)[number];

interface Stored {
  v: typeof VERSION;
  turns: AssistantTurn[];
  /** Set while an answer streams; still set on load means the page went away mid-answer. */
  streaming: boolean;
}

/** The key prefix of one user's chats in one organization. */
export function chatScope(userId: string, organizationId: string): string {
  return `${PREFIX}${userId}.${organizationId}.`;
}

const keyOf = (scope: string, kind: KeyKind, id: string) => `${scope}${kind}.${id}`;

/**
 * The chat a storage key of this scope belongs to, such as from another tab's `storage` event. For
 * the `page` kind, `id` is the page.
 */
export function chatOfKey(scope: string, key: string): { kind: KeyKind; id: string } | null {
  if (!key.startsWith(scope)) return null;
  const [name, id] = key.slice(scope.length).split('.');
  const kind = KEY_KINDS.find((known) => known === name);
  return kind && id ? { kind, id } : null;
}

/** For sorting: the most recently asked first. */
export const byNewest = (a: ChatMeta, b: ChatMeta) => b.updatedAt - a.updatedAt;

/** Every chat of this scope, archived ones included, newest first. */
export function listChats(storage: ChatStorage | null, scope: string): ChatMeta[] {
  return keysUnder(storage, `${scope}meta.`)
    .map((key) => parseMeta(read(storage, key)))
    .filter((meta) => meta !== null)
    .sort(byNewest);
}

export function readChat(storage: ChatStorage | null, scope: string, id: string): ChatMeta | null {
  return parseMeta(read(storage, keyOf(scope, 'meta', id)));
}

/** Saves a chat's details. False when the browser refused, such as when its storage is full. */
export function saveChat(storage: ChatStorage | null, scope: string, meta: ChatMeta): boolean {
  return write(storage, keyOf(scope, 'meta', meta.id), JSON.stringify({ v: VERSION, ...meta }));
}

/** Loads a chat's turns. An answer that was still streaming is dropped and marked interrupted. */
export function loadTurns(storage: ChatStorage | null, scope: string, id: string): Conversation {
  const stored = parseTurns(read(storage, keyOf(scope, 'turns', id)));
  if (!stored) return { turns: [], interrupted: false };
  if (!stored.streaming) return { turns: stored.turns, interrupted: false };
  return { turns: withoutOpenAnswer(stored.turns), interrupted: true };
}

/** Saves a chat's turns; `streaming` while its last answer is still arriving. */
export function saveTurns(
  storage: ChatStorage | null,
  scope: string,
  id: string,
  turns: AssistantTurn[],
  streaming: boolean,
): boolean {
  const value: Stored = { v: VERSION, turns, streaming };
  return write(storage, keyOf(scope, 'turns', id), JSON.stringify(value));
}

/** Forgets a chat, with what was being typed in it. */
export function deleteChat(storage: ChatStorage | null, scope: string, id: string): void {
  // Details last: that is when another tab drops the chat, and by then nothing is left behind.
  for (const kind of ['turns', 'draft', 'meta'] as const)
    safely(() => storage?.removeItem(keyOf(scope, kind, id)), undefined);
}

/** The message being typed in a chat, or in a new one (`null`). */
export function loadDraft(storage: ChatStorage | null, scope: string, id: string | null): string {
  return read(storage, keyOf(scope, 'draft', id ?? NEW_CHAT)) ?? '';
}

export function saveDraft(
  storage: ChatStorage | null,
  scope: string,
  id: string | null,
  text: string,
): void {
  const key = keyOf(scope, 'draft', id ?? NEW_CHAT);
  if (text) write(storage, key, text);
  else safely(() => storage?.removeItem(key), undefined);
}

/** The chats with a message being typed, so the history can mark them. */
export function listDrafts(storage: ChatStorage | null, scope: string): string[] {
  const prefix = `${scope}draft.`;
  return keysUnder(storage, prefix)
    .map((key) => key.slice(prefix.length))
    .filter((id) => id !== NEW_CHAT);
}

/** The chat last opened or started on a page. It may have been deleted since. */
export function loadPageChat(
  storage: ChatStorage | null,
  scope: string,
  page: string,
): string | null {
  return read(storage, keyOf(scope, 'page', page));
}

export function savePageChat(
  storage: ChatStorage | null,
  scope: string,
  page: string,
  id: string,
): boolean {
  return write(storage, keyOf(scope, 'page', page), id);
}

/** Sign-out: forgets every chat and draft kept in this browser. */
export function clearAllChats(storage: ChatStorage | null): void {
  for (const key of keysUnder(storage, PREFIX)) safely(() => storage?.removeItem(key), undefined);
}

/** A title from a question or from what someone typed: one line, short enough to keep. */
export function titleFrom(text: string): string {
  const line = text.trim().replace(/\s+/g, ' ');
  if (line.length <= MAX_TITLE_CHARS) return line || t('assistant.conversation.newChat');
  return `${line.slice(0, MAX_TITLE_CHARS - 3).trimEnd()}...`;
}

const TITLE_BLOCK = /\n*```octap-title\s*?\n([^]*?)(?:```|$)/;

/**
 * Takes the chat's title out of its first answer, where the assistant puts it in a block of its own:
 * the answer is kept without it. The title is null when there is none, or it can't be read.
 */
export function takeTitle(answer: string): { text: string; title: string | null } {
  const match = TITLE_BLOCK.exec(answer);
  if (!match) return { text: answer, title: null };
  const text = answer.replace(TITLE_BLOCK, '').trimEnd();
  try {
    const title: unknown = JSON.parse(match[1]);
    return { text, title: typeof title === 'string' && title.trim() ? titleFrom(title) : null };
  } catch {
    return { text, title: null };
  }
}

/** The turns without an answer that is still arriving. */
export function withoutOpenAnswer(turns: AssistantTurn[]): AssistantTurn[] {
  return turns.at(-1)?.role === 'assistant' ? turns.slice(0, -1) : turns;
}

/**
 * The `history` to send with `message`: turns with text only (an answer that ended at a limit or a
 * refusal before any text carries nothing), starting with a user turn, and trimmed from the oldest
 * end so the request stays within Core's limits.
 */
const OUTCOMES: Record<ConfirmationState, string> = {
  get pending() {
    return t('assistant.conversation.theUserHasNotConfirmedThis');
  },
  get done() {
    return t('assistant.conversation.theUserConfirmedThisChangeAnd');
  },
  get cancelled() {
    return t('assistant.conversation.theUserCancelledThisChangeIt');
  },
  get expired() {
    return t('assistant.conversation.thisChangeExpiredBeforeTheUser');
  },
  get failed() {
    return t('assistant.conversation.thisChangeCouldNotBeMade');
  },
  get unknown() {
    return t('assistant.conversation.itIsNotKnownWhetherThis');
  },
};

const CHAIN_NOTES: Record<ChainState, string> = {
  get publishing() {
    return t('assistant.conversation.stillPublishingMembersCanClaimIt');
  },
  get live() {
    return t('assistant.conversation.publishedTheVoucherIsLive');
  },
  get failed() {
    return t('assistant.conversation.publishingFailedSoTheVoucherIs');
  },
  get waiting_approval() {
    return t('assistant.conversation.notPublishedItWaitsForAn');
  },
};

function withOutcomes(
  text: string,
  confirmations: AssistantConfirmation[] | undefined,
  now: number,
): string {
  if (!confirmations?.length) return text;
  // The id of what it made, so a follow-up ("activate it") can act on it without searching. A card nobody
  // pressed is saved as pending; past its expiry it is told as expired, as the card shows it, or as
  // unknown when a press of it may have reached Core.
  const stateOf = (card: AssistantConfirmation): ConfirmationState =>
    card.state !== 'pending' || Date.parse(card.expiresAt) > now
      ? card.state
      : card.sent
        ? 'unknown'
        : 'expired';
  const notes = confirmations.map(
    (card) =>
      `[${OUTCOMES[stateOf(card)]}: ${card.summary}${card.resultId ? ` (id: ${card.resultId})` : ''}` +
      `${card.chain ? `. On-chain: ${CHAIN_NOTES[card.chain]}` : ''}]`,
  );
  return [text.trim(), ...notes].filter(Boolean).join('\n\n');
}

export function historyFor(
  turns: AssistantTurn[],
  message: string,
  now = Date.now(),
): AssistantTurn[] {
  // Core takes the role and text only; tool calls and timings stay in the browser. What the user did
  // with a card is told in words, so a follow-up ("is it done?") is answered from the truth.
  let history = turns
    .map(({ role, text, confirmations }) => ({
      role,
      text: withOutcomes(text, confirmations, now),
    }))
    .filter((turn) => turn.text.trim().length > 0);
  const size = (list: AssistantTurn[]) =>
    list.reduce((sum, turn) => sum + turn.text.length, message.trim().length);
  while (
    history.length > 0 &&
    (history.length > MAX_HISTORY_TURNS || size(history) > MAX_CONVERSATION_CHARS)
  )
    history = history.slice(1);
  // Core wants the history to start with a question.
  while (history.length > 0 && history[0].role !== 'user') history = history.slice(1);
  return history;
}

function parseMeta(raw: string | null): ChatMeta | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<ChatMeta & { v: number }> | null;
    if (
      value?.v !== VERSION ||
      typeof value.id !== 'string' ||
      typeof value.title !== 'string' ||
      typeof value.createdAt !== 'number' ||
      typeof value.updatedAt !== 'number'
    )
      return null;
    return {
      id: value.id,
      title: value.title,
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
      archived: value.archived === true,
    };
  } catch {
    return null;
  }
}

const CONFIRMATION_METHODS = ['POST', 'PATCH', 'PUT', 'DELETE'];
const CONFIRMATION_STATES: ConfirmationState[] = [
  'pending',
  'done',
  'cancelled',
  'expired',
  'failed',
  'unknown',
];
const CHAIN_STATES: ChainState[] = ['publishing', 'live', 'failed', 'waiting_approval'];

/**
 * A saved or streamed card, rebuilt from its known fields only; `null` when it isn't one. Shared with the
 * stream, so a card Core sends and a card read back are checked the same way.
 */
export function readConfirmation(value: unknown): AssistantConfirmation | null {
  if (!value || typeof value !== 'object') return null;
  const card = value as Partial<AssistantConfirmation>;
  const text = (field: unknown) => typeof field === 'string' && field.length > 0;
  if (
    !text(card.confirmationId) ||
    !CONFIRMATION_METHODS.includes(card.method as string) ||
    typeof card.path !== 'string' ||
    !card.path.startsWith('/v1/console/organizations/') ||
    !text(card.summary) ||
    !text(card.expiresAt) ||
    Number.isNaN(Date.parse(card.expiresAt as string)) ||
    !card.body ||
    typeof card.body !== 'object' ||
    Array.isArray(card.body)
  )
    return null;
  return {
    confirmationId: card.confirmationId as string,
    method: card.method as AssistantConfirmation['method'],
    path: card.path,
    body: card.body,
    summary: card.summary as string,
    expiresAt: card.expiresAt as string,
    state: CONFIRMATION_STATES.includes(card.state as ConfirmationState)
      ? (card.state as ConfirmationState)
      : 'pending',
    ...(text(card.resultId) ? { resultId: card.resultId } : {}),
    ...(text(card.message) ? { message: card.message } : {}),
    ...(CHAIN_STATES.includes(card.chain as ChainState) ? { chain: card.chain } : {}),
    ...(card.sent === true ? { sent: true as const } : {}),
  };
}

function parseTurns(raw: string | null): Stored | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Stored>;
    if (value?.v !== VERSION || !Array.isArray(value.turns)) return null;
    const turns = value.turns
      .filter(
        (turn): turn is AssistantTurn =>
          !!turn &&
          (turn.role === 'user' || turn.role === 'assistant') &&
          typeof turn.text === 'string',
      )
      .map((turn): AssistantTurn => {
        const time = (ms: unknown) => (typeof ms === 'number' && ms >= 0 ? ms : undefined);
        const tools = Array.isArray(turn.tools)
          ? turn.tools
              .filter(
                (tool): tool is AssistantToolUse =>
                  !!tool && typeof tool.name === 'string' && typeof tool.failed === 'boolean',
              )
              .map(({ name, failed, id, at, durationMs }): AssistantToolUse => ({
                name,
                failed,
                ...(typeof id === 'string' ? { id } : {}),
                ...(time(at) !== undefined ? { at } : {}),
                ...(time(durationMs) !== undefined ? { durationMs } : {}),
              }))
          : undefined;
        const confirmations = Array.isArray(turn.confirmations)
          ? turn.confirmations.map(readConfirmation).filter((card) => card !== null)
          : undefined;
        return {
          role: turn.role,
          text: turn.text,
          ...(tools?.length ? { tools } : {}),
          ...(confirmations?.length ? { confirmations } : {}),
          ...(time(turn.at) !== undefined ? { at: turn.at } : {}),
          ...(time(turn.startedAt) !== undefined ? { startedAt: turn.startedAt } : {}),
          ...(time(turn.durationMs) !== undefined ? { durationMs: turn.durationMs } : {}),
        };
      });
    return { v: VERSION, turns, streaming: value.streaming === true };
  } catch {
    return null;
  }
}

function keysUnder(storage: ChatStorage | null, prefix: string): string[] {
  if (!storage) return [];
  return safely(() => {
    const found: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(prefix)) found.push(key);
    }
    return found;
  }, [] as string[]);
}

function read(storage: ChatStorage | null, key: string): string | null {
  return safely(() => storage?.getItem(key) ?? null, null);
}

function write(storage: ChatStorage | null, key: string, value: string): boolean {
  if (!storage) return false;
  return safely(() => {
    storage.setItem(key, value);
    return true;
  }, false);
}

function safely<T>(work: () => T, fallback: T): T {
  try {
    return work();
  } catch {
    return fallback;
  }
}
