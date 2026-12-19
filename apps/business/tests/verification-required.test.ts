import { strict as assert } from 'node:assert';
import { afterEach, describe, it } from 'node:test';
import { OctapClient, VERIFICATION_REQUIRED } from '@octap/internal-sdk';

const ORG = '11111111-1111-4111-8111-111111111111';
const realFetch = globalThis.fetch;

function fakeCore(response: { status: number; body: unknown }) {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(JSON.stringify(response.body), { status: response.status });
  }) as typeof fetch;
  return () => calls;
}

function client(onVerificationRequired: (organizationId: string) => void) {
  return new OctapClient({
    apiBaseUrl: 'https://core.example',
    getAccessToken: () => 'token',
    onVerificationRequired,
  });
}

describe('a console request to an organization that must be verified first', () => {
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it('tells the app which organization, once, and still gives the 403 back', async () => {
    const calls = fakeCore({
      status: 403,
      body: {
        statusCode: 403,
        code: VERIFICATION_REQUIRED,
        message: 'Verify first',
        verificationStatus: 'NOT_VERIFIED',
      },
    });
    const told: string[] = [];
    const answer = await client((organizationId) => told.push(organizationId)).console.issue({
      organizationId: ORG,
      body: { name: 'POS' },
    } as never);
    assert.deepEqual(told, [ORG]);
    assert.equal(calls(), 1);
    assert.equal(answer.error?.status, 403);
  });

  it('leaves any other 403 alone', async () => {
    fakeCore({ status: 403, body: { statusCode: 403, message: 'Owner only' } });
    const told: string[] = [];
    await client((organizationId) => told.push(organizationId)).console.issue({
      organizationId: ORG,
      body: { name: 'POS' },
    } as never);
    assert.deepEqual(told, []);
  });
});
