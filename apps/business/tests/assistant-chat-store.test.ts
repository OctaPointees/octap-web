import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { ChatStore, type ChatRemote } from '../src/app/assistant/data/chatStore.ts';
import type { AssistantTurn, ChatMeta } from '../src/app/assistant/data/conversation.ts';

/** Core's chats over a Map, recording each call. */
function fakeCore(chats: Array<ChatMeta & { turns?: AssistantTurn[] }> = []) {
  const kept = new Map(chats.map(({ turns = [], ...meta }) => [meta.id, { meta, turns }]));
  const calls: string[] = [];
  let failing = false;
  const remote: ChatRemote = {
    list: async () => {
      calls.push('list');
      return [...kept.values()].map(({ meta }) => meta);
    },
    load: async (id) => {
      calls.push(`load ${id}`);
      const chat = kept.get(id);
      if (!chat) throw new Error('404');
      return structuredClone(chat.turns);
    },
    saveDetails: async (meta) => {
      calls.push(`details ${meta.title}`);
      if (failing) throw new Error('offline');
      kept.set(meta.id, { meta, turns: kept.get(meta.id)?.turns ?? [] });
    },
    saveTurns: async (id, from, turns) => {
      calls.push(`turns ${from}+${turns.length}`);
      if (failing) throw new Error('offline');
      const chat = kept.get(id);
      if (!chat) throw new Error('404');
      if (from > chat.turns.length) throw new Error('409');
      chat.turns = [...chat.turns.slice(0, from), ...structuredClone(turns)];
    },
    remove: async (id) => {
      calls.push('remove');
      kept.delete(id);
    },
  };
  return {
    remote,
    calls,
    kept,
    fail: (value: boolean) => {
      failing = value;
    },
  };
}

/** Lets Core's answers to pending calls arrive. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

async function answerIn(store: ChatStore, id: string, question: string, text: string) {
  store.startRun(id);
  store.ask(id, question);
  store.appendAnswer(id, text);
  store.endRun(id, true);
  await store.settled();
}

describe('assistant chat store over Core', () => {
  it('lists the chats from Core, and reads a chat when it opens', async () => {
    const core = fakeCore([
      {
        id: 'one',
        title: 'Old',
        createdAt: 1,
        updatedAt: 1,
        archived: false,
        turns: [
          { role: 'user', text: 'Hi' },
          { role: 'assistant', text: 'Hello' },
        ],
      },
    ]);
    const store = new ChatStore(null, 'scope.', core.remote);
    assert.equal(store.listState, 'loading');
    store.open();
    await tick();
    assert.equal(store.listState, 'ready');
    assert.deepEqual(
      store.chats.map((chat) => chat.id),
      ['one'],
    );
    assert.equal(store.thread('one').loaded, false);
    // Not loaded: nothing can be asked in it yet.
    assert.equal(store.startRun('one'), null);
    await store.load('one');
    assert.deepEqual(
      store.thread('one').turns.map((turn) => turn.text),
      ['Hi', 'Hello'],
    );
    await store.load('one');
    assert.equal(core.calls.filter((call) => call === 'load one').length, 1);
  });

  it("saves a new chat's details before its turns, and then only what changed", async () => {
    const core = fakeCore();
    const store = new ChatStore(null, 'scope.', core.remote);
    store.open();
    await tick();
    const id = store.create('Top members?');
    await answerIn(store, id, 'Top members?', 'Lan.');
    assert.deepEqual(core.calls.slice(1, 2), ['details Top members?']);
    assert.deepEqual(
      core.kept.get(id)?.turns.map((turn) => turn.text),
      ['Top members?', 'Lan.'],
    );

    core.calls.length = 0;
    store.startRun(id);
    store.ask(id, 'And Minh?');
    await store.settled();
    // The question goes when it is asked, without the answer still arriving.
    assert.deepEqual(
      core.calls.filter((call) => call.startsWith('turns')),
      ['turns 2+1'],
    );
    store.appendAnswer(id, 'Second.');
    store.endRun(id, true);
    await store.settled();
    // Then only the answer: the earlier turns are never sent again.
    assert.deepEqual(
      core.calls.filter((call) => call.startsWith('turns')),
      ['turns 2+1', 'turns 3+1'],
    );
    assert.equal(core.kept.get(id)?.turns.length, 4);
  });

  it('cuts the chat in Core when an earlier question is asked again', async () => {
    const core = fakeCore();
    const store = new ChatStore(null, 'scope.', core.remote);
    store.open();
    const id = store.create('a');
    await answerIn(store, id, 'a', '1');
    await answerIn(store, id, 'b', '2');
    store.startRun(id);
    store.ask(id, 'a again', 0);
    store.endRun(id, true);
    await store.settled();
    assert.deepEqual(
      core.kept.get(id)?.turns.map((turn) => turn.text),
      ['a again', ''],
    );
  });

  it('keeps a question whose answer never finished, and says so when read back', async () => {
    const core = fakeCore();
    const store = new ChatStore(null, 'scope.', core.remote);
    store.open();
    const id = store.create('Hi');
    store.startRun(id);
    store.ask(id, 'Hi');
    store.appendAnswer(id, 'Hel');
    await store.settled();
    assert.deepEqual(
      core.kept.get(id)?.turns.map((turn) => turn.text),
      ['Hi'],
    );

    const again = new ChatStore(null, 'scope.', core.remote);
    again.open();
    await tick();
    await again.load(id);
    assert.equal(again.thread(id).interrupted, true);
  });

  it('says a save failed, and sends it again with the next change', async () => {
    const core = fakeCore();
    const store = new ChatStore(null, 'scope.', core.remote);
    store.open();
    const id = store.create('Hi');
    core.fail(true);
    await answerIn(store, id, 'Hi', 'Hello');
    assert.equal(store.saveFailed, true);
    core.fail(false);
    store.rename(id, 'Greeting');
    await store.settled();
    assert.equal(store.saveFailed, false);
    assert.equal(core.kept.get(id)?.meta.title, 'Greeting');
    assert.deepEqual(
      core.kept.get(id)?.turns.map((turn) => turn.text),
      ['Hi', 'Hello'],
    );
  });

  it('copies a chat into a new one, turns and all', async () => {
    const core = fakeCore();
    const store = new ChatStore(null, 'scope.', core.remote);
    store.open();
    const id = store.create('Hi');
    await answerIn(store, id, 'Hi', 'Hello');
    const fork = store.fork(id);
    assert.ok(fork);
    await store.settled();
    assert.equal(core.kept.get(fork)?.meta.title, 'Hi (fork)');
    assert.equal(core.kept.get(fork)?.turns.length, 2);
  });

  it('deletes a chat after any save on its way, so it never comes back', async () => {
    const core = fakeCore();
    const store = new ChatStore(null, 'scope.', core.remote);
    store.open();
    const id = store.create('Hi');
    store.remove(id);
    await store.settled();
    await tick();
    assert.equal(core.kept.has(id), false);
    assert.equal(store.chat(id), undefined);
  });

  it('drops a chat deleted elsewhere, and reads a changed one again', async () => {
    const core = fakeCore([
      { id: 'one', title: 'One', createdAt: 1, updatedAt: 1, archived: false, turns: [] },
      { id: 'two', title: 'Two', createdAt: 1, updatedAt: 1, archived: false, turns: [] },
    ]);
    const store = new ChatStore(null, 'scope.', core.remote);
    store.open();
    await tick();
    await store.load('two');
    core.kept.delete('one');
    core.kept.get('two')!.meta = { ...core.kept.get('two')!.meta, updatedAt: 5 };
    await store.refresh();
    assert.deepEqual(
      store.chats.map((chat) => chat.id),
      ['two'],
    );
    assert.equal(store.thread('two').loaded, false);
  });
});
