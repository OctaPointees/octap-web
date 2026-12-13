import { strict as assert } from 'node:assert';
import { afterEach, describe, it } from 'node:test';
import { EMAIL_CODE_REQUIRED, OctapClient } from '@octap/internal-sdk';

const ORG = '11111111-1111-4111-8111-111111111111';
const realFetch = globalThis.fetch;

/** A fake Core: answers each request with the next response, and keeps what was sent. */
function fakeCore(responses: Array<{ status: number; body: unknown }>) {
  const sent: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    sent.push(`${init?.method} ${String(input)}`);
    const next = responses.shift() ?? { status: 500, body: { message: 'no more answers' } };
    return new Response(JSON.stringify(next.body), { status: next.status });
  }) as typeof fetch;
  return sent;
}

const refused = {
  status: 403,
  body: { statusCode: 403, code: EMAIL_CODE_REQUIRED, message: 'Creating an API key needs a code' },
};

function client(onEmailCodeRequired?: (organizationId: string) => Promise<boolean>) {
  return new OctapClient({
    apiBaseUrl: 'https://core.example',
    getAccessToken: () => 'token',
    ...(onEmailCodeRequired ? { onEmailCodeRequired } : {}),
  });
}

describe('a change Core refuses for want of an email code', () => {
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it('asks the app for the code, then sends the same change once more', async () => {
    const sent = fakeCore([refused, { status: 200, body: { id: 'key-1' } }]);
    const asked: string[] = [];
    const answer = await client(async (organizationId) => {
      asked.push(organizationId);
      return true;
    }).console.issue({ organizationId: ORG, body: { name: 'POS' } } as never);
    assert.deepEqual(asked, [ORG]);
    assert.equal(sent.length, 2);
    assert.equal(sent[0], sent[1]);
    assert.deepEqual(answer, { data: { id: 'key-1' }, error: null });
  });

  it('gives the 403 back when the user cancels, or when no app asks', async () => {
    fakeCore([refused]);
    const cancelled = await client(async () => false).console.issue({
      organizationId: ORG,
      body: { name: 'POS' },
    } as never);
    assert.equal(cancelled.error?.status, 403);

    const sent = fakeCore([refused]);
    const plain = await client().console.issue({
      organizationId: ORG,
      body: { name: 'POS' },
    } as never);
    assert.equal(plain.error?.status, 403);
    assert.equal(sent.length, 1);
  });

  it('asks only once: a second refusal reaches the caller', async () => {
    const sent = fakeCore([refused, refused]);
    let asks = 0;
    const answer = await client(async () => {
      asks++;
      return true;
    }).console.issue({ organizationId: ORG, body: { name: 'POS' } } as never);
    assert.equal(asks, 1);
    assert.equal(sent.length, 2);
    assert.equal(answer.error?.status, 403);
  });

  it('leaves any other 403 alone', async () => {
    const sent = fakeCore([{ status: 403, body: { message: 'Owner access required' } }]);
    let asks = 0;
    const answer = await client(async () => {
      asks++;
      return true;
    }).console.issue({ organizationId: ORG, body: { name: 'POS' } } as never);
    assert.equal(asks, 0);
    assert.equal(sent.length, 1);
    assert.equal(answer.error?.message, 'Owner access required');
  });
});

describe('reading invitations while an email is still sending', () => {
  it('reads often at first, then less, then stops', async () => {
    const { emailPollInterval } = await import('../src/app/team/domain/invitations.ts');
    assert.equal(emailPollInterval(0), 5_000);
    assert.equal(emailPollInterval(59_000), 5_000);
    assert.equal(emailPollInterval(60_000), 30_000);
    assert.equal(emailPollInterval(4 * 60_000), 30_000);
    assert.equal(emailPollInterval(5 * 60_000), false);
  });
});
