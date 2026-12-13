import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  MAX_CONVERSATION_CHARS,
  MAX_HISTORY_TURNS,
  MAX_TITLE_CHARS,
  chatOfKey,
  chatScope,
  chunkTurns,
  clearAllChats,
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
  type AssistantTurn,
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
const A = chatScope('user-1', 'org-a');
const B = chatScope('user-1', 'org-b');

describe('assistant chats (OCT-309)', () => {
  it('reads a chat as Core lists it, and nothing else', () => {
    const meta = { id: 'one', title: 'Top members', createdAt: 1, updatedAt: 2, archived: true };
    assert.deepEqual(readChatMeta({ ...meta, turnCount: 4 }), meta);
    assert.deepEqual(readChatMeta({ ...meta, archived: undefined }), { ...meta, archived: false });
    for (const bad of [null, 'x', { ...meta, id: 5 }, { ...meta, updatedAt: 'now' }])
      assert.equal(readChatMeta(bad), null);
  });

  it('reads turns back from Core, keeping known fields only', () => {
    const tools = [
      { name: 'get_budget', failed: false, id: 'm1', at: 5, durationMs: 1200 },
      { name: 'get_program', failed: true },
    ];
    assert.deepEqual(readConversation([user('Hi'), { ...answer('Hello'), tools }]), {
      turns: [user('Hi'), { ...answer('Hello'), tools }],
      interrupted: false,
    });
    const odd = [{ name: 'get_budget', failed: false, at: 'noon', durationMs: -1 }];
    assert.deepEqual(readConversation([{ ...answer('Hello'), tools: odd }]).turns[0].tools, [
      { name: 'get_budget', failed: false },
    ]);
    assert.deepEqual(
      readConversation([user('ok'), { role: 'system', text: 'x' }, null]).turns.length,
      1,
    );
    for (const bad of [null, 'x', { turns: [] }])
      assert.deepEqual(readConversation(bad), { turns: [], interrupted: false });
  });

  it('says an answer was cut off when the chat was saved ending with its question', () => {
    assert.equal(readConversation([user('Hi')]).interrupted, true);
    assert.equal(readConversation([user('Hi'), answer('Hello')]).interrupted, false);
    assert.equal(readConversation([]).interrupted, false);
  });

  it('finds the first turn Core does not have', () => {
    const one = user('a');
    const two = answer('b');
    const three = user('c');
    assert.equal(firstChange([one, two], [one, two]), null);
    assert.equal(firstChange([one, two], [one, two, three]), 2);
    assert.equal(firstChange([one, two], [one, { ...two }]), 1);
    // An earlier question asked again: the cut.
    assert.equal(firstChange([one, two, three], [one]), 1);
    assert.equal(firstChange(null, [one]), 0);
    assert.equal(firstChange([], []), null);
  });

  it('sends a long chat in pieces under the size Core takes', () => {
    const turns = Array.from({ length: 10 }, (_, i) => user('x'.repeat(30) + i));
    const chunks = chunkTurns(turns, 100);
    assert.deepEqual(chunks.flat(), turns);
    assert.ok(chunks.length > 1);
    for (const chunk of chunks) assert.ok(JSON.stringify(chunk).length <= 100 + chunk.length);
    // A turn larger than a piece goes alone.
    assert.deepEqual(chunkTurns([user('y'.repeat(500))], 100), [[user('y'.repeat(500))]]);
    assert.deepEqual(chunkTurns([]), []);
  });

  it('keeps a draft per chat, and one for a new chat', () => {
    const storage = memoryStorage();
    saveDraft(storage, A, null, 'A new question');
    saveDraft(storage, A, 'one', 'A follow-up');
    assert.equal(loadDraft(storage, A, null), 'A new question');
    assert.equal(loadDraft(storage, A, 'one'), 'A follow-up');
    assert.equal(loadDraft(storage, B, null), '');
    assert.deepEqual(listDrafts(storage, A), ['one']);
    deleteDraft(storage, A, 'one');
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
  });

  it('recognizes its own keys in another tab, and no others', () => {
    const storage = memoryStorage();
    savePageChat(storage, A, 'insights', 'one');
    saveDraft(storage, A, 'one', 'typing');
    const [page, draft] = storage.keys();
    assert.deepEqual(chatOfKey(A, page), { kind: 'page', id: 'insights' });
    assert.deepEqual(chatOfKey(A, draft), { kind: 'draft', id: 'one' });
    assert.equal(chatOfKey(B, page), null);
    // Chats kept here before they moved to Core.
    assert.equal(chatOfKey(A, `${A}meta.one`), null);
    assert.equal(chatOfKey(A, `${A}other.one`), null);
  });

  it('forgets the drafts, page chats and old local chats of this browser on sign-out', () => {
    const storage = memoryStorage();
    saveDraft(storage, A, 'one', 'typing');
    savePageChat(storage, B, 'insights', 'two');
    storage.setItem(`${A}meta.old`, '{}');
    storage.setItem('octap.business.focus', 'kept');
    clearAllChats(storage);
    assert.deepEqual(storage.keys(), ['octap.business.focus']);
    clearAllChats(null);
  });

  it('works without storage, or with storage that refuses', () => {
    assert.equal(loadDraft(null, A, null), '');
    saveDraft(null, A, null, 'x');
    const broken = {
      ...memoryStorage(),
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    assert.equal(loadDraft(broken, A, 'one'), '');
    assert.equal(savePageChat(broken, A, 'insights', 'one'), false);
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
