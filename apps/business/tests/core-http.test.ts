import { strict as assert } from 'node:assert';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { OctapClient } from '@octap/internal-sdk';

/** What the client handed to `fetch`, one entry per request. */
let sent: { url: string; init: RequestInit }[] = [];
const realFetch = globalThis.fetch;

beforeEach(() => {
  sent = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    sent.push({ url, init });
    return new Response('{"status":"ok"}', { status: 200 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

const client = (token: string | null) =>
  new OctapClient({ apiBaseUrl: 'https://api.example.test', getAccessToken: () => token });
const headers = (init: RequestInit) => new Headers(init.headers);

describe('Core requests', () => {
  it('asks for /health with no cookie, token or console header, so any origin may read it', async () => {
    for (const token of [null, 'google-id-token']) {
      await client(token).health.check();
      const { url, init } = sent.at(-1)!;
      assert.equal(url, 'https://api.example.test/health');
      assert.equal(init.credentials, 'omit');
      assert.equal(headers(init).get('Authorization'), null);
      assert.equal(headers(init).get('X-OctaP-Console'), null);
    }
  });

  it('still signs every other request: the session cookie with the console header, or the token', async () => {
    await client(null).console.me();
    assert.equal(sent[0].init.credentials, 'include');
    assert.equal(headers(sent[0].init).get('X-OctaP-Console'), '1');
    assert.equal(headers(sent[0].init).get('Authorization'), null);

    await client('google-id-token').console.me();
    assert.equal(sent[1].init.credentials, 'same-origin');
    assert.equal(headers(sent[1].init).get('Authorization'), 'Bearer google-id-token');
    assert.equal(headers(sent[1].init).get('X-OctaP-Console'), null);
  });
});
