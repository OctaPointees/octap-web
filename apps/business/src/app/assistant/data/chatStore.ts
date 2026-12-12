import {
  byNewest,
  chatOfKey,
  deleteChat,
  historyFor,
  listChats,
  listDrafts,
  loadDraft,
  loadPageChat,
  loadTurns,
  readChat,
  saveChat,
  saveDraft,
  savePageChat,
  saveTurns,
  takeTitle,
  titleFrom,
  withoutOpenAnswer,
  type AssistantConfirmation,
  type AssistantTurn,
  type ChatMeta,
  type ChatStorage,
  type Conversation,
} from './conversation';
import { t } from '@octap/shared/i18n';

/** An open chat: its turns, and what is happening in it right now. */
export interface ChatThread extends Conversation {
  /** An answer was asked for and hasn't ended. */
  streaming: boolean;
  /** What the assistant is doing right now, such as reading with a tool. */
  activity: string | null;
  /** Why the last answer stopped early. */
  note: string | null;
  error: string | null;
}

const EMPTY_THREAD: ChatThread = {
  turns: [],
  interrupted: false,
  streaming: false,
  activity: null,
  note: null,
  error: null,
};

const FORK_SUFFIX = ' (fork)';

/** `randomUUID` only exists on secure pages, and the dev server may be opened over plain HTTP. */
function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

/**
 * One user's chats in one organization, over `localStorage`. It lives as long as the organization's
 * layout, so an answer keeps arriving while the user reads another chat or another page.
 *
 * What it returns is replaced rather than changed, for `useSyncExternalStore`. Everything is kept in
 * memory too, so chats work for the session when the browser refuses storage.
 */
export class ChatStore {
  readonly scope: string;
  /** Every chat, newest first. */
  chats: ChatMeta[];
  /** The ids of chats with a message being typed. */
  drafts: ReadonlySet<string>;
  /** The ids of chats an answer is arriving in. */
  running: ReadonlySet<string> = new Set<string>();
  /** The browser refused the last save: its storage is full or blocked. */
  saveFailed = false;

  private readonly storage: ChatStorage | null;
  private closed = false;
  private readonly threads = new Map<string, ChatThread>();
  private readonly draftTexts = new Map<string | null, string>();
  private readonly pageChats = new Map<string, string | null>();
  private readonly runs = new Map<string, AbortController>();
  private readonly listeners = new Set<() => void>();

  constructor(storage: ChatStorage | null, scope: string) {
    this.storage = storage;
    this.scope = scope;
    this.chats = listChats(storage, scope);
    this.drafts = new Set(listDrafts(storage, scope));
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /**
   * Opens the store for saving; call what it returns to close it. Closing stops the answers in
   * progress and saves nothing more, as sign-out has just cleared what was kept. An answer stopped
   * this way shows as interrupted the next time.
   */
  open = (): (() => void) => {
    this.closed = false;
    return () => {
      this.closed = true;
      this.runs.forEach((controller) => controller.abort());
    };
  };

  chat(id: string | null): ChatMeta | undefined {
    return id === null ? undefined : this.chats.find((chat) => chat.id === id);
  }

  thread(id: string | null): ChatThread {
    if (id === null || !this.chat(id)) return EMPTY_THREAD;
    let thread = this.threads.get(id);
    if (!thread) {
      thread = { ...EMPTY_THREAD, ...loadTurns(this.storage, this.scope, id) };
      this.threads.set(id, thread);
    }
    return thread;
  }

  /** A page's chat, or `null` when it has none, or the one it had was deleted or archived. */
  pageChat(page: string): string | null {
    let id = this.pageChats.get(page);
    if (id === undefined) {
      id = loadPageChat(this.storage, this.scope, page);
      this.pageChats.set(page, id);
    }
    const chat = this.chat(id);
    return chat && !chat.archived ? chat.id : null;
  }

  /** Makes a chat the page's own, in place of the one it had. */
  setPageChat(page: string, id: string): void {
    this.pageChats.set(page, id);
    this.noteSave(savePageChat(this.target, this.scope, page, id));
    this.emit();
  }

  /* ------------------------------------------------------------------ Chats */

  /** Starts a chat, titled after its first question. */
  create(question: string): string {
    const now = Date.now();
    const id = newId();
    this.putMeta({
      id,
      title: titleFrom(question),
      createdAt: now,
      updatedAt: now,
      archived: false,
    });
    return id;
  }

  rename(id: string, title: string): void {
    if (title.trim()) this.changeMeta(id, { title: titleFrom(title) });
  }

  setArchived(id: string, archived: boolean): void {
    this.changeMeta(id, { archived });
  }

  /** Copies a chat into a new one, whole or only its first `end` turns. Returns the new id. */
  fork(id: string, end?: number): string | null {
    const source = this.chat(id);
    if (!source) return null;
    const thread = this.thread(id);
    // An answer still arriving stays with the original.
    const settled = thread.streaming ? withoutOpenAnswer(thread.turns) : thread.turns;
    const turns = settled.slice(0, end);
    const title = source.title.endsWith(FORK_SUFFIX)
      ? source.title
      : `${source.title}${FORK_SUFFIX}`;
    const now = Date.now();
    const forkId = newId();
    this.threads.set(forkId, { ...EMPTY_THREAD, turns });
    // Turns first: the chat only shows up in another tab once its details are there.
    const saved = saveTurns(this.target, this.scope, forkId, turns, false);
    this.putMeta({ id: forkId, title, createdAt: now, updatedAt: now, archived: false });
    if (!saved) this.noteSave(false);
    this.emit();
    return forkId;
  }

  remove(id: string): void {
    deleteChat(this.storage, this.scope, id);
    this.forget(id);
    this.emit();
  }

  /* ----------------------------------------------------------------- Drafts */

  /** The message being typed in a chat, or in a new one (`null`). */
  draft(id: string | null): string {
    let text = this.draftTexts.get(id);
    if (text === undefined) {
      text = loadDraft(this.storage, this.scope, id);
      this.draftTexts.set(id, text);
    }
    return text;
  }

  setDraft(id: string | null, text: string): void {
    // A chat deleted in another tab keeps nothing.
    if (id !== null && !this.chat(id)) return;
    this.draftTexts.set(id, text);
    saveDraft(this.target, this.scope, id, text);
    if (id !== null && this.drafts.has(id) !== text.length > 0) {
      const drafts = new Set(this.drafts);
      if (text) drafts.add(id);
      else drafts.delete(id);
      this.drafts = drafts;
    }
    this.emit();
  }

  /* ---------------------------------------------------------------- Answers */

  /** Takes the chat for one answer. `null` when one is already on its way. */
  startRun(id: string): AbortController | null {
    if (this.runs.has(id)) return null;
    const controller = new AbortController();
    this.runs.set(id, controller);
    this.running = new Set(this.runs.keys());
    this.patch(id, {
      streaming: true,
      activity: t('assistant.chatStore.thinking'),
      note: null,
      error: null,
    });
    return controller;
  }

  /**
   * Shows the question and an empty answer to fill, and returns the history to send with it. With
   * `from`, the turns from that index on are dropped first, to ask an earlier question again.
   */
  ask(id: string, message: string, from?: number): AssistantTurn[] {
    const kept = this.thread(id).turns.slice(0, from);
    const now = Date.now();
    const turns: AssistantTurn[] = [
      ...kept,
      { role: 'user', text: message, at: now },
      { role: 'assistant', text: '', tools: [], startedAt: now },
    ];
    // Saved with the question, and again when the answer ends: a partial answer is never kept.
    this.keepTurns(id, turns, true);
    this.changeMeta(id, { updatedAt: now, archived: false });
    this.patch(id, { turns, interrupted: false });
    return historyFor(kept, message);
  }

  appendAnswer(id: string, text: string): void {
    this.changeAnswer(id, (answer) => ({ ...answer, text: answer.text + text }));
    this.patch(id, { activity: null });
  }

  /** Records a tool the answer started reading with. */
  startTool(id: string, name: string, callId: string | undefined, activity: string): void {
    this.changeAnswer(id, (answer) => ({
      ...answer,
      tools: [
        ...(answer.tools ?? []),
        { name, failed: false, at: Date.now(), ...(callId ? { id: callId } : {}) },
      ],
    }));
    this.patch(id, { activity });
  }

  /** A tool returned, or failed: marks its call, or without an id the latest running call of it. */
  endTool(id: string, name: string, callId: string | undefined, failed: boolean): void {
    this.changeAnswer(id, (answer) => {
      const tools = [...(answer.tools ?? [])];
      const index = tools.findLastIndex((tool) =>
        callId && tool.id
          ? tool.id === callId
          : tool.name === name && tool.durationMs === undefined,
      );
      if (index === -1) return answer;
      const { at } = tools[index];
      tools[index] = {
        ...tools[index],
        failed,
        ...(at === undefined ? {} : { durationMs: Math.max(0, Date.now() - at) }),
      };
      return { ...answer, tools };
    });
  }

  /** A change the answer prepared (OCT-422): its card, waiting for the user. */
  addConfirmation(id: string, card: AssistantConfirmation): void {
    this.changeAnswer(id, (answer) =>
      answer.confirmations?.some((known) => known.confirmationId === card.confirmationId)
        ? answer
        : { ...answer, confirmations: [...(answer.confirmations ?? []), card] },
    );
  }

  /**
   * What became of a card, in whichever answer holds it, saved at once: the same card in this chat is
   * never clickable again after a reload or in another tab.
   */
  changeConfirmation(
    id: string,
    confirmationId: string,
    change: Pick<AssistantConfirmation, 'state'> & Partial<AssistantConfirmation>,
  ): void {
    const thread = this.thread(id);
    let found = false;
    const turns = thread.turns.map((turn) => {
      if (!turn.confirmations?.some((card) => card.confirmationId === confirmationId)) return turn;
      found = true;
      return {
        ...turn,
        confirmations: turn.confirmations.map((card) =>
          card.confirmationId === confirmationId ? { ...card, ...change } : card,
        ),
      };
    });
    if (!found || !this.chat(id)) return;
    this.patch(id, { turns });
    this.keepTurns(id, turns, thread.streaming);
  }

  patch(id: string, change: Partial<ChatThread>): void {
    // A chat deleted mid-answer, here or in another tab, must not come back.
    if (!this.chat(id)) return;
    this.threads.set(id, { ...this.thread(id), ...change });
    this.emit();
  }

  /** The answer ended, or was never asked for (`asked` false): frees the chat for a question. */
  endRun(id: string, asked: boolean): void {
    this.runs.delete(id);
    this.running = new Set(this.runs.keys());
    if (asked && this.chat(id)) {
      this.applyTitle(id);
      this.changeAnswer(id, (answer) =>
        answer.startedAt === undefined
          ? answer
          : { ...answer, durationMs: Date.now() - answer.startedAt },
      );
      this.keepTurns(id, this.thread(id).turns, false);
    }
    this.patch(id, { streaming: false, activity: null });
    this.emit();
  }

  stop(id: string): void {
    this.runs.get(id)?.abort();
  }

  /* ------------------------------------------------------------- Other tabs */

  /** Another tab changed storage; `key` is `null` when it cleared everything. */
  handleStorage = (key: string | null): void => {
    if (key === null) {
      for (const chat of this.chats) this.forget(chat.id);
      this.emit();
      return;
    }
    const changed = chatOfKey(this.scope, key);
    if (!changed) return;
    const { kind, id } = changed;
    if (kind === 'meta') {
      const meta = readChat(this.storage, this.scope, id);
      if (meta) this.chats = this.withMeta(meta);
      else this.forget(id);
    } else if (kind === 'turns') {
      // An answer arriving here is newer than what is stored. Otherwise it is read when next shown.
      if (this.runs.has(id)) return;
      this.threads.delete(id);
    } else if (kind === 'page') {
      // Read again when next shown.
      this.pageChats.delete(id);
    } else {
      // Only the mark in the history: what is being typed here is never replaced.
      this.drafts = new Set(listDrafts(this.storage, this.scope));
    }
    this.emit();
  };

  /** Where saves go: nowhere once closed. */
  private get target(): ChatStorage | null {
    return this.closed ? null : this.storage;
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }

  private withMeta(meta: ChatMeta): ChatMeta[] {
    return [...this.chats.filter((chat) => chat.id !== meta.id), meta].sort(byNewest);
  }

  private putMeta(meta: ChatMeta): void {
    this.chats = this.withMeta(meta);
    this.noteSave(saveChat(this.target, this.scope, meta));
    this.emit();
  }

  private changeMeta(id: string, change: Partial<ChatMeta>): void {
    const meta = this.chat(id);
    if (meta) this.putMeta({ ...meta, ...change });
  }

  private keepTurns(id: string, turns: AssistantTurn[], streaming: boolean): void {
    this.noteSave(saveTurns(this.target, this.scope, id, turns, streaming));
  }

  private noteSave(saved: boolean): void {
    this.saveFailed = !saved;
  }

  /**
   * Names the chat after its first answer, if that came with a title. Only while it still has the name
   * it started with, its first question: one the user gave it is theirs.
   */
  private applyTitle(id: string): void {
    const { turns } = this.thread(id);
    const answer = turns.at(-1);
    if (answer?.role !== 'assistant') return;
    const { text, title } = takeTitle(answer.text);
    if (text !== answer.text) this.changeAnswer(id, (last) => ({ ...last, text }));
    const isUnnamed = this.chat(id)?.title === titleFrom(turns[0].text);
    if (title && turns.length === 2 && isUnnamed) this.changeMeta(id, { title });
  }

  private changeAnswer(id: string, change: (answer: AssistantTurn) => AssistantTurn): void {
    const { turns } = this.thread(id);
    const last = turns.at(-1);
    if (last?.role === 'assistant')
      this.patch(id, { turns: [...turns.slice(0, -1), change(last)] });
  }

  private forget(id: string): void {
    this.stop(id);
    this.chats = this.chats.filter((chat) => chat.id !== id);
    this.threads.delete(id);
    this.draftTexts.delete(id);
    if (this.drafts.has(id))
      this.drafts = new Set([...this.drafts].filter((draft) => draft !== id));
  }
}
