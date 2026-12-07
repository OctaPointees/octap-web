import { strict as assert } from 'node:assert';
import { afterEach, describe, it } from 'node:test';
import {
  AssistantRequestError,
  assistantErrorMessage,
  streamAssistant,
  type AssistantStreamEvent,
} from '../src/app/assistant/data/stream.ts';

/** A response whose body arrives in these chunks, as a network would split it. */
function streamOf(chunks: string[], init: ResponseInit = {}) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
    ...init,
  });
}

const realFetch = globalThis.fetch;
let request: { url: string; init: RequestInit } | null = null;

/** Answers the next `fetch` with `response`, and keeps what was asked. */
function respondWith(response: Response) {
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    request = { url, init };
    return response;
  }) as typeof fetch;
}

afterEach(() => {
  globalThis.fetch = realFetch;
  request = null;
});

/** Asks with fixed inputs and returns the events in order. */
async function ask(token: string | null = 'id-token'): Promise<AssistantStreamEvent[]> {
  const events: AssistantStreamEvent[] = [];
  await streamAssistant({
    apiBaseUrl: 'https://core.example',
    token,
    organizationId: 'org 1',
    message: 'How many members?',
    history: [{ role: 'user', text: 'Hi' }],
    signal: new AbortController().signal,
    onEvent: (event) => events.push(event),
  });
  return events;
}

describe('assistant answer stream (OCT-309)', () => {
  it('sends the question with the token, history and time zone', async () => {
    respondWith(streamOf(['event: done\ndata: {"type":"done","reason":"complete"}\n\n']));
    await ask();
    assert.equal(
      request?.url,
      'https://core.example/v1/console/organizations/org%201/assistant/messages',
    );
    const headers = request?.init.headers as Record<string, string>;
    assert.equal(headers.Authorization, 'Bearer id-token');
    const body = JSON.parse(String(request?.init.body));
    assert.equal(body.message, 'How many members?');
    assert.deepEqual(body.history, [{ role: 'user', text: 'Hi' }]);
    assert.equal(typeof body.timeZone, 'string');
  });

  it('without a token, sends the console session cookie and header instead (OCT-432)', async () => {
    respondWith(streamOf(['event: done\ndata: {"type":"done","reason":"complete"}\n\n']));
    await ask(null);
    const headers = request?.init.headers as Record<string, string>;
    assert.equal(headers.Authorization, undefined);
    assert.equal(headers['X-OctaP-Console'], '1');
    assert.equal(request?.init.credentials, 'include');
  });

  it('reads events split across chunks, skips keep-alive comments and bad events', async () => {
    respondWith(
      streamOf([
        'event: tool\ndata: {"type":"tool","name":"find_',
        'member"}\n\n: keep-alive\n\nevent: text\r\ndata: {"type":"text","text":"Twenty"}\r\n\r\n',
        'data: not json\n\n',
        'event: text\ndata: {"type":"text","text":" members."}\n\nevent: done\ndata: {"type":"done","reason":"complete"}\n\n',
      ]),
    );
    assert.deepEqual(await ask(), [
      { type: 'tool', name: 'find_member' },
      { type: 'text', text: 'Twenty' },
      { type: 'text', text: ' members.' },
      { type: 'done', reason: 'complete' },
    ]);
  });

  it("turns a refusal before the stream into an error with Core's status and message", async () => {
    respondWith(
      new Response(JSON.stringify({ message: 'The dashboard assistant is not configured' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await assert.rejects(ask(), (error: unknown) => {
      assert.ok(error instanceof AssistantRequestError);
      assert.equal(error.status, 503);
      assert.equal(error.message, 'The dashboard assistant is not configured');
      return true;
    });
  });

  it('keeps a general message when a refusal is not JSON', async () => {
    respondWith(new Response('Bad gateway', { status: 502 }));
    await assert.rejects(ask(), (error: unknown) => {
      assert.ok(error instanceof AssistantRequestError);
      assert.equal(error.status, 502);
      assert.equal(error.message, 'The assistant could not answer right now.');
      return true;
    });
  });
});

describe('assistant error messages (OCT-309)', () => {
  it('explains a missing assistant and missing access in plain words', () => {
    assert.match(
      assistantErrorMessage(new AssistantRequestError('not configured', 503)),
      /not available right now/,
    );
    assert.match(
      assistantErrorMessage(new AssistantRequestError('Organization access is required', 403)),
      /don't have access/,
    );
  });

  it("says a 402 is the plan, not the connection, with Core's reason", () => {
    const message = assistantErrorMessage(
      new AssistantRequestError('Your license does not include the assistant.', 402),
    );
    assert.match(message, /^Not in your plan: Your license does not include the assistant\./);
    assert.match(message, /Plan & Billing/);
    assert.doesNotMatch(message, /connection/);
  });

  it("keeps Core's own words for rate limits and rejected questions", () => {
    const limited = 'Too many assistant messages; wait a minute and try again';
    assert.equal(assistantErrorMessage(new AssistantRequestError(limited, 429)), limited);
    const rejected = 'message must be 1-4000 characters';
    assert.equal(assistantErrorMessage(new AssistantRequestError(rejected, 400)), rejected);
  });

  it('falls back to a general message for anything else, such as a network failure', () => {
    assert.match(assistantErrorMessage(new TypeError('fetch failed')), /could not answer/);
    assert.match(
      assistantErrorMessage(new AssistantRequestError('Internal', 500)),
      /could not answer/,
    );
  });
});
