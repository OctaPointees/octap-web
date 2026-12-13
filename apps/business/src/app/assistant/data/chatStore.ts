import {
  byNewest,
  chatOfKey,
  chunkTurns,
  deleteDraft,
  firstChange,
  historyFor,
  listDrafts,
  loadDraft,
  loadPageChat,
  readChatMeta,
  readConversation,
  saveDraft,
  savePageChat,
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
  /** Its turns came back from Core, or it is new: it can be asked in. */
  loaded: boolean;
  /** Its turns are being read from Core. */
  loading: boolean;
  /** An answer was asked for and hasn't ended. */
  streaming: boolean;
  /** What the assistant is doing right now, such as reading with a tool. */
  activity: string | null;
  /** Why the last answer stopped early. */
  note: string | null;
  error: string | null;
}

/** Where Core keeps the chats (`.../assistant/chats`). Each call throws when Core refuses it. */
export interface ChatRemote {
  /** The newest chats, one page: their details, as Core sends them. */
  list(): Promise<unknown[]>;
  /** A chat's turns, as Core sends them. */
  load(id: string): Promise<unknown>;
  saveDetails(meta: ChatMeta): Promise<void>;
  /** Replaces the chat's turns from `from` on. */
  saveTurns(id: string, from: number, turns: AssistantTurn[]): Promise<void>;
  remove(id: string): Promise<void>;
}

const EMPTY_THREAD: ChatThread = {
  turns: [],
  interrupted: false,
  loaded: true,
  loading: false,
  streaming: false,
  activity: null,
  note: null,
  error: null,
};

/** A chat in the list whose turns haven't been asked for yet. */
const UNLOADED_THREAD: ChatThread = { ...EMPTY_THREAD, loaded: false };

const FORK_SUFFIX = ' (fork)';

/** `randomUUID` only exists on secure pages, and the dev server may be opened over plain HTTP. */
function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  // A version 4 UUID, as Core takes chat ids.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * One user's chats in one organization. Core keeps them; drafts and each page's chat stay in this
 * browser. It lives as long as the organization's layout, so an answer keeps arriving while the user
 * reads another chat or another page.
 *
 * Saves go to Core one chat at a time, in order: a chat's details before its turns, and of its turns
 * only those that changed since Core last had them. What it returns is replaced rather than changed,
 * for `useSyncExternalStore`.
 */
export class ChatStore {
  readonly scope: string;
  /** Every chat Core listed or this tab started, newest first. */
  chats: ChatMeta[] = [];
  /** Reading the list from Core. */
  listState: 'loading' | 'ready' | 'failed' = 'loading';
  /** The ids of chats with a message being typed. */
  drafts: ReadonlySet<string>;
  /** The ids of chats an answer is arriving in. */
  running: ReadonlySet<string> = new Set<string>();
  /** The last save to Core failed; the next one tries again. */
  saveFailed = false;

  private readonly storage: ChatStorage | null;
  private readonly remote: ChatRemote;
  private closed = false;
  private readonly threads = new Map<string, ChatThread>();
  private readonly draftTexts = new Map<string | null, string>();
  private readonly pageChats = new Map<string, string | null>();
  private readonly runs = new Map<string, AbortController>();
  private readonly listeners = new Set<() => void>();
  /** What Core has of each chat's turns; `null` when unknown, so the next save sends them all. */
  private readonly saved = new Map<string, readonly AssistantTurn[] | null>();
  /** Chats whose details Core doesn't have yet. */
  private readonly unsavedDetails = new Set<string>();
  /** The turns to save next, per chat: only the latest counts. */
  private readonly unsavedTurns = new Map<string, AssistantTurn[]>();
  /** The save in progress, per chat. */
  private readonly saving = new Map<string, Promise<void>>();

  constructor(storage: ChatStorage | null, scope: string, remote: ChatRemote) {
    this.storage = storage;
    this.scope = scope;
    this.remote = remote;
    this.drafts = new Set(listDrafts(storage, scope));
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /**
   * Opens the store and reads the list; call what it returns to close it. Closing stops the answers in
   * progress and saves nothing more. An answer stopped this way shows as interrupted the next time.
   */
  open = (): (() => void) => {
    this.closed = false;
    void this.refresh();
    return () => {
      this.closed = true;
      this.runs.forEach((controller) => controller.abort());
    };
  };

  /**
   * Reads the list from Core again, such as when the tab comes back: chats from another tab show up,
   * and a chat changed there is read again when next shown. Chats this tab is still saving or
   * answering in stay as they are here.
   */
  refresh = async (): Promise<void> => {
    let listed: ChatMeta[];
    try {
      listed = (await this.remote.list()).map(readChatMeta).filter((meta) => meta !== null);
    } catch {
      if (this.listState !== 'ready') this.listState = 'failed';
      this.emit();
      return;
    }
    const busy = (id: string) =>
      this.runs.has(id) || this.saving.has(id) || this.unsavedDetails.has(id);
    const known = new Map(this.chats.map((chat) => [chat.id, chat]));
    const fresh = listed.filter((chat) => !busy(chat.id));
    for (const chat of fresh) {
      const before = known.get(chat.id);
      if (before && before.updatedAt !== chat.updatedAt) this.unload(chat.id);
    }
    // Deleted in another tab or browser.
    for (const chat of this.chats)
      if (!busy(chat.id) && !listed.some((other) => other.id === chat.id)) this.forget(chat.id);
    const kept = this.chats.filter((chat) => busy(chat.id));
    this.chats = [
      ...fresh,
      ...kept.filter((chat) => !fresh.some((other) => other.id === chat.id)),
    ].sort(byNewest);
    this.listState = 'ready';
    this.emit();
  };

  chat(id: string | null): ChatMeta | undefined {
    return id === null ? undefined : this.chats.find((chat) => chat.id === id);
  }

  /** A chat's turns as far as they are known. Reading them from Core is `load`'s. */
  thread(id: string | null): ChatThread {
    if (id === null || !this.chat(id)) return EMPTY_THREAD;
    return this.threads.get(id) ?? UNLOADED_THREAD;
  }

  /** Reads a chat's turns from Core, unless they are here or on their way. */
  load = async (id: string): Promise<void> => {
    const known = this.threads.get(id);
    if (!this.chat(id) || known?.loaded || known?.loading) return;
    this.threads.set(id, { ...UNLOADED_THREAD, loading: true });
    this.emit();
    try {
      const conversation = readConversation(await this.remote.load(id));
      if (!this.chat(id) || this.threads.get(id)?.loaded) return;
      this.saved.set(id, conversation.turns);
      this.threads.set(id, { ...EMPTY_THREAD, ...conversation });
    } catch {
      if (!this.chat(id)) return;
      this.threads.set(id, {
        ...UNLOADED_THREAD,
        error: t('assistant.chatStore.couldntLoadThisChat'),
      });
    }
    this.emit();
  };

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
    if (!this.closed) savePageChat(this.storage, this.scope, page, id);
    this.emit();
  }

  /* ------------------------------------------------------------------ Chats */

  /** Starts a chat, titled after its first question. */
  create(question: string): string {
    const now = Date.now();
    const id = newId();
    this.threads.set(id, EMPTY_THREAD);
    // Core makes the chat with no turns when it saves its details.
    this.saved.set(id, []);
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

  /**
   * Copies a chat into a new one, whole or only its first `end` turns. Returns the new id, or `null`
   * when the chat's turns aren't here to copy.
   */
  fork(id: string, end?: number): string | null {
    const source = this.chat(id);
    const thread = this.thread(id);
    if (!source || !thread.loaded) return null;
    // An answer still arriving stays with the original.
    const settled = thread.streaming ? withoutOpenAnswer(thread.turns) : thread.turns;
    const turns = settled.slice(0, end);
    const title = source.title.endsWith(FORK_SUFFIX)
      ? source.title
      : `${source.title}${FORK_SUFFIX}`;
    const now = Date.now();
    const forkId = newId();
    this.threads.set(forkId, { ...EMPTY_THREAD, turns });
    this.saved.set(forkId, []);
    this.putMeta({ id: forkId, title, createdAt: now, updatedAt: now, archived: false });
    this.keepTurns(forkId, turns, false);
    this.emit();
    return forkId;
  }

  remove(id: string): void {
    deleteDraft(this.storage, this.scope, id);
    this.forget(id);
    this.emit();
    if (this.closed) return;
    // After any save on its way, which would otherwise make the chat again.
    const pending = this.saving.get(id) ?? Promise.resolve();
    void pending
      .then(() => this.remote.remove(id))
      .then(
        () => this.noteSave(true),
        () => this.noteSave(false),
      );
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
    // A chat deleted, here or in another tab, keeps nothing.
    if (id !== null && !this.chat(id)) return;
    this.draftTexts.set(id, text);
    if (!this.closed) saveDraft(this.storage, this.scope, id, text);
    if (id !== null && this.drafts.has(id) !== text.length > 0) {
      const drafts = new Set(this.drafts);
      if (text) drafts.add(id);
      else drafts.delete(id);
      this.drafts = drafts;
    }
    this.emit();
  }

  /* ---------------------------------------------------------------- Answers */

  /** Takes the chat for one answer. `null` when one is already on its way, or it can't be asked in. */
  startRun(id: string): AbortController | null {
    if (this.runs.has(id) || !this.thread(id).loaded) return null;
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
    this.changeMeta(id, { updatedAt: now, archived: false });
    this.patch(id, { turns, interrupted: false });
    // Saved with the question, and again when the answer ends: a partial answer is never kept.
    this.keepTurns(id, turns, true);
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
   * never clickable again after a reload or in another browser.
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
    // A chat deleted mid-answer must not come back.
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

  /**
   * Resolves once every save started so far has ended, done or failed. For tests, and for anything
   * that must not leave before Core has the chats.
   */
  async settled(): Promise<void> {
    while (this.saving.size > 0) await Promise.all(this.saving.values());
  }

  /* ------------------------------------------------------------- Other tabs */

  /** Another tab changed this browser's storage: drafts and page chats only; `null` cleared it all. */
  handleStorage = (key: string | null): void => {
    if (key === null) {
      this.pageChats.clear();
      this.draftTexts.clear();
      this.drafts = new Set();
      this.emit();
      return;
    }
    const changed = chatOfKey(this.scope, key);
    if (!changed) return;
    if (changed.kind === 'page') {
      // Read again when next shown.
      this.pageChats.delete(changed.id);
    } else {
      // Only the mark in the history: what is being typed here is never replaced.
      this.drafts = new Set(listDrafts(this.storage, this.scope));
    }
    this.emit();
  };

  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }

  private withMeta(meta: ChatMeta): ChatMeta[] {
    return [...this.chats.filter((chat) => chat.id !== meta.id), meta].sort(byNewest);
  }

  private putMeta(meta: ChatMeta): void {
    this.chats = this.withMeta(meta);
    this.unsavedDetails.add(meta.id);
    this.scheduleSave(meta.id);
    this.emit();
  }

  private changeMeta(id: string, change: Partial<ChatMeta>): void {
    const meta = this.chat(id);
    if (meta) this.putMeta({ ...meta, ...change });
  }

  /** Saves a chat's turns; while an answer is arriving, without it. */
  private keepTurns(id: string, turns: AssistantTurn[], streaming: boolean): void {
    this.unsavedTurns.set(id, streaming ? withoutOpenAnswer(turns) : turns);
    this.scheduleSave(id);
  }

  private scheduleSave(id: string): void {
    if (this.closed || this.saving.has(id)) return;
    const run = this.flush(id).finally(() => {
      this.saving.delete(id);
      // Something changed while it saved: save that too, unless the save failed.
      if (!this.saveFailed && (this.unsavedDetails.has(id) || this.unsavedTurns.has(id)))
        this.scheduleSave(id);
    });
    this.saving.set(id, run);
  }

  /** Sends what Core doesn't have of one chat: its details first, so the chat exists, then its turns. */
  private async flush(id: string): Promise<void> {
    let sending: AssistantTurn[] | undefined;
    try {
      while (!this.closed && this.chat(id)) {
        if (this.unsavedDetails.has(id)) {
          this.unsavedDetails.delete(id);
          const meta = this.chat(id);
          if (meta) await this.remote.saveDetails(meta);
          continue;
        }
        const turns = this.unsavedTurns.get(id);
        if (!turns) break;
        this.unsavedTurns.delete(id);
        sending = turns;
        const from = firstChange(this.saved.get(id) ?? null, turns);
        if (from === null) continue;
        // Unknown until every piece is in: a failure halfway sends them all again next time.
        this.saved.set(id, null);
        let at = from;
        for (const chunk of chunkTurns(turns.slice(from))) {
          await this.remote.saveTurns(id, at, chunk);
          at += chunk.length;
        }
        // Fewer turns than Core has (an earlier question asked again): only the cut is sent.
        if (from === turns.length) await this.remote.saveTurns(id, from, []);
        this.saved.set(id, turns);
        sending = undefined;
      }
      this.noteSave(true);
    } catch {
      // Sent again with the next change: the details, in case the chat isn't in Core yet, and the turns
      // that failed unless newer ones are waiting.
      if (this.chat(id)) {
        this.unsavedDetails.add(id);
        if (sending && !this.unsavedTurns.has(id)) this.unsavedTurns.set(id, sending);
      }
      this.noteSave(false);
    }
  }

  private noteSave(saved: boolean): void {
    if (this.saveFailed === !saved) return;
    this.saveFailed = !saved;
    this.emit();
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

  /** Drops a chat's turns, to read them again when next shown. */
  private unload(id: string): void {
    this.threads.delete(id);
    this.saved.delete(id);
  }

  private forget(id: string): void {
    this.stop(id);
    this.chats = this.chats.filter((chat) => chat.id !== id);
    this.unload(id);
    this.unsavedDetails.delete(id);
    this.unsavedTurns.delete(id);
    this.draftTexts.delete(id);
    if (this.drafts.has(id))
      this.drafts = new Set([...this.drafts].filter((draft) => draft !== id));
  }
}
