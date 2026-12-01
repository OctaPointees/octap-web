import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  MAX_CONVERSATION_CHARS,
  MAX_HISTORY_TURNS,
  MAX_TITLE_CHARS,
  chatOfKey,
  chatScope,
  clearAllChats,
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
  type AssistantTurn,
  type ChatMeta,
  type ChatStorage,
} from '../src/app/assistant/data/conversation.ts';

/** `localStorage` over a Map. */
function memoryStorage(): ChatStorage & { keys(): string[] } {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => void store.set(key, value),
    removeItem: (key) => void store.delete(key),
    key: (index) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
    keys: () => [...store.keys()],
  };
}

const user = (text: string): AssistantTurn => ({ role: 'user', text });
const answer = (text: string): AssistantTurn => ({ role: 'assistant', text });
const chat = (id: string, updatedAt: number, archived = false): ChatMeta => ({
  id,
  title: `Chat ${id}`,
  createdAt: 1,
  updatedAt,
  archived,
});
const A = chatScope('user-1', 'org-a');
const B = chatScope('user-1', 'org-b');

describe('assistant chat storage (OCT-309)', () => {
  it('lists the chats of one user and organization, newest first', () => {
    const storage = memoryStorage();
    assert.deepEqual(listChats(storage, A), []);
    saveChat(storage, A, chat('old', 10));
    saveChat(storage, A, chat('new', 30, true));
    saveChat(storage, B, chat('elsewhere', 40));
    assert.deepEqual(listChats(storage, A), [chat('new', 30, true), chat('old', 10)]);
    assert.deepEqual(listChats(storage, chatScope('user-2', 'org-a')), []);
    assert.deepEqual(readChat(storage, A, 'old'), chat('old', 10));
    assert.equal(readChat(storage, A, 'elsewhere'), null);
  });

  it('keeps the turns of each chat apart', () => {
    const storage = memoryStorage();
    saveTurns(storage, A, 'one', [user('Top members?'), answer('Lan and Minh.')], false);
    saveTurns(storage, A, 'two', [user('Hi')], false);
    assert.deepEqual(loadTurns(storage, A, 'one'), {
      turns: [user('Top members?'), answer('Lan and Minh.')],
      interrupted: false,
    });
    assert.deepEqual(loadTurns(storage, A, 'two').turns, [user('Hi')]);
    assert.deepEqual(loadTurns(storage, B, 'one').turns, []);
  });

  it('keeps when each lookup ran and how long it took, and reads ones kept without', () => {
    const storage = memoryStorage();
    const tools = [
      { name: 'get_budget', failed: false, id: 'm1', at: 5, durationMs: 1200 },
      { name: 'get_program', failed: true },
    ];
    saveTurns(storage, A, 'one', [user('Hi'), { ...answer('Hello'), tools }], false);
    assert.deepEqual(loadTurns(storage, A, 'one').turns[1].tools, tools);
    const odd = [{ name: 'get_budget', failed: false, at: 'noon', durationMs: -1 }];
    storage.setItem(
      `${A}turns.two`,
      JSON.stringify({ v: 1, streaming: false, turns: [{ ...answer('Hello'), tools: odd }] }),
    );
    assert.deepEqual(loadTurns(storage, A, 'two').turns[0].tools, [
      { name: 'get_budget', failed: false },
    ]);
  });

  it('drops an answer that never finished, and says so until it is asked again', () => {
    const storage = memoryStorage();
    saveTurns(storage, A, 'one', [user('Hi'), answer('Hel')], true);
    const cutOff = { turns: [user('Hi')], interrupted: true };
    assert.deepEqual(loadTurns(storage, A, 'one'), cutOff);
    // Reading changes nothing: the answer may still be arriving in another tab.
    assert.deepEqual(loadTurns(storage, A, 'one'), cutOff);
    saveTurns(storage, A, 'one', [user('Hi'), answer('Hello')], false);
    assert.equal(loadTurns(storage, A, 'one').interrupted, false);
  });

  it('keeps a draft per chat, and one for a new chat', () => {
    const storage = memoryStorage();
    saveDraft(storage, A, null, 'A new question');
    saveDraft(storage, A, 'one', 'A follow-up');
    assert.equal(loadDraft(storage, A, null), 'A new question');
    assert.equal(loadDraft(storage, A, 'one'), 'A follow-up');
    assert.equal(loadDraft(storage, B, null), '');
    assert.deepEqual(listDrafts(storage, A), ['one']);
    saveDraft(storage, A, 'one', '');
    assert.deepEqual(listDrafts(storage, A), []);
  });

  it('remembers one chat per page', () => {
    const storage = memoryStorage();
    assert.equal(loadPageChat(storage, A, 'insights'), null);
    savePageChat(storage, A, 'insights', 'one');
    savePageChat(storage, A, 'members', 'two');
    savePageChat(storage, A, 'insights', 'three');
    assert.equal(loadPageChat(storage, A, 'insights'), 'three');
    assert.equal(loadPageChat(storage, A, 'members'), 'two');
    assert.equal(loadPageChat(storage, B, 'insights'), null);
    const [key] = storage.keys();
    assert.deepEqual(chatOfKey(A, key), { kind: 'page', id: 'insights' });
    clearAllChats(storage);
    assert.deepEqual(storage.keys(), []);
  });

  it('deletes one chat whole, and everything on sign-out', () => {
    const storage = memoryStorage();
    for (const id of ['one', 'two']) {
      saveChat(storage, A, chat(id, 1));
      saveTurns(storage, A, id, [user('Hi')], false);
      saveDraft(storage, A, id, 'typing');
    }
    deleteChat(storage, A, 'one');
    assert.equal(storage.keys().length, 3);
    assert.deepEqual(listChats(storage, A), [chat('two', 1)]);

    storage.setItem('octap.business.focus', 'kept');
    clearAllChats(storage);
    assert.deepEqual(storage.keys(), ['octap.business.focus']);
  });

  it('recognizes its own keys in another tab, and no others', () => {
    const storage = memoryStorage();
    saveChat(storage, A, chat('one', 1));
    const [key] = storage.keys();
    assert.deepEqual(chatOfKey(A, key), { kind: 'meta', id: 'one' });
    assert.equal(chatOfKey(B, key), null);
    assert.equal(chatOfKey(A, `${A}other.one`), null);
  });

  it('titles a chat on one short line', () => {
    assert.equal(titleFrom('  Top\n members? '), 'Top members?');
    assert.equal(titleFrom('   '), 'New chat');
    const long = titleFrom('x'.repeat(200));
    assert.equal(long.length, MAX_TITLE_CHARS);
    assert.ok(long.endsWith('...'));
  });

  it('takes the title out of a first answer, and leaves the answer without it', () => {
    const block = (source: string) => `Up 5%.\n\n\`\`\`octap-title\n${source}\n\`\`\``;
    assert.deepEqual(takeTitle(block('"Weekly points"')), {
      text: 'Up 5%.',
      title: 'Weekly points',
    });
    assert.deepEqual(takeTitle('Up 5%.'), { text: 'Up 5%.', title: null });
    for (const bad of ['""', '42', 'Weekly points'])
      assert.deepEqual(takeTitle(block(bad)), { text: 'Up 5%.', title: null });
    // Stopped halfway through it.
    assert.deepEqual(takeTitle('Up 5%.\n```octap-title\n"Week'), {
      text: 'Up 5%.',
      title: null,
    });
    assert.equal(takeTitle(block(JSON.stringify('x'.repeat(200)))).title?.length, MAX_TITLE_CHARS);
  });

  it('ignores damaged or foreign data, and works without storage', () => {
    const storage = memoryStorage();
    for (const raw of ['not json', '{"v":2,"turns":[]}', '{"v":1}', 'null']) {
      storage.setItem(`${A}turns.one`, raw);
      storage.setItem(`${A}meta.one`, raw);
      assert.deepEqual(loadTurns(storage, A, 'one'), { turns: [], interrupted: false });
      assert.deepEqual(listChats(storage, A), []);
    }
    storage.setItem(
      `${A}turns.one`,
      JSON.stringify({
        v: 1,
        turns: [user('ok'), { role: 'system', text: 'x' }, null],
        streaming: false,
      }),
    );
    assert.deepEqual(loadTurns(storage, A, 'one').turns, [user('ok')]);

    assert.deepEqual(listChats(null, A), []);
    assert.equal(saveChat(null, A, chat('one', 1)), false);
    clearAllChats(null);
    const broken = {
      ...memoryStorage(),
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    assert.deepEqual(loadTurns(broken, A, 'one'), { turns: [], interrupted: false });
    assert.equal(saveTurns(broken, A, 'one', [user('x')], false), false);
  });

  it('sends only turns with text, starting with a question, within Core limits', () => {
    // An answer that ended at the tool limit has no text: Core would drop it, the panel does too.
    assert.deepEqual(historyFor([user('a'), answer(''), user('b'), answer('  ')], 'c'), [
      user('a'),
      user('b'),
    ]);

    const long = Array.from({ length: MAX_HISTORY_TURNS + 6 }, (_, i) =>
      i % 2 ? answer(`a${i}`) : user(`q${i}`),
    );
    const trimmed = historyFor(long, 'next');
    assert.ok(trimmed.length <= MAX_HISTORY_TURNS);
    assert.equal(trimmed[0].role, 'user');
    assert.deepEqual(trimmed.at(-1), long.at(-1));

    const big = 'x'.repeat(MAX_CONVERSATION_CHARS / 2);
    const sized = historyFor([user(big), answer(big), user('short'), answer('ok')], 'next');
    assert.deepEqual(sized, [user('short'), answer('ok')]);
  });
});
