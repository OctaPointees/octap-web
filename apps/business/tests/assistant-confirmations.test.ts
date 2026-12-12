import { strict as assert } from 'node:assert';
import { afterEach, describe, it } from 'node:test';
import {
  CONFIRMATION_HEADER,
  checkPageOf,
  MAY_HAVE_BEEN_MADE,
  chainStateOf,
  publishedVoucherOf,
  confirmChange,
  minutesLeft,
  outcomeOf,
  pendingCard,
  stateAt,
  voucherOf,
} from '../src/app/assistant/data/confirmations.ts';
import { changeRows, changeTitle } from '../src/app/assistant/domain/confirmationView.ts';
import {
  chatScope,
  historyFor,
  loadTurns,
  readConfirmation,
  saveTurns,
  type AssistantConfirmation,
  type AssistantTurn,
  type ChatStorage,
} from '../src/app/assistant/data/conversation.ts';

const ORG = '11111111-1111-4111-8111-111111111111';
const NOW = Date.parse('2026-12-05T10:00:00.000Z');
const CARD: AssistantConfirmation = pendingCard({
  confirmationId: 'conf-1',
  method: 'POST',
  path: `/v1/console/organizations/${ORG}/vouchers`,
  body: {
    code: 'NOEL',
    title: 'Noel',
    discountType: 'FIXED_AMOUNT',
    discountValue: '50000',
    pointsCost: 300,
  },
  summary: 'Create the draft voucher NOEL.',
  expiresAt: '2026-12-05T10:05:00.000Z',
});

function memoryStorage(): ChatStorage {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => void store.set(key, value),
    removeItem: (key) => void store.delete(key),
    key: (index) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  };
}

describe('confirmation cards (OCT-422)', () => {
  it('keeps a card with its answer across a reload, and drops what is not a card', () => {
    const storage = memoryStorage();
    const scope = chatScope('user-1', ORG);
    const done = {
      ...CARD,
      confirmationId: 'conf-2',
      state: 'done' as const,
      resultId: 'voucher-1',
    };
    const turns: AssistantTurn[] = [
      { role: 'user', text: 'Create NOEL' },
      { role: 'assistant', text: 'Press Confirm.', confirmations: [CARD, done] },
    ];
    saveTurns(storage, scope, 'chat', turns, false);
    assert.deepEqual(loadTurns(storage, scope, 'chat').turns, turns);

    // A damaged or foreign card is left out, and the answer stays.
    const raw = JSON.parse(storage.getItem(storage.key(0) as string) as string);
    raw.turns[1].confirmations.push(
      { ...CARD, method: 'GET' },
      { ...CARD, path: 'https://evil.test' },
      'x',
    );
    storage.setItem(storage.key(0) as string, JSON.stringify(raw));
    assert.equal(loadTurns(storage, scope, 'chat').turns[1].confirmations?.length, 2);
  });

  it('reads a streamed card only when it is a whole one', () => {
    assert.deepEqual(readConfirmation({ ...CARD }), CARD);
    assert.equal(readConfirmation({ ...CARD, body: [] }), null);
    assert.equal(readConfirmation({ ...CARD, expiresAt: 'soon' }), null);
    assert.equal(readConfirmation({ ...CARD, confirmationId: '' }), null);
    assert.equal(readConfirmation({ ...CARD, state: 'weird' })?.state, 'pending');
  });

  it("tells Core what the user did with a card, so a follow-up isn't guessed", () => {
    const history = historyFor(
      [
        { role: 'user', text: 'Create NOEL' },
        {
          role: 'assistant',
          text: 'Press Confirm.',
          confirmations: [{ ...CARD, state: 'done', resultId: 'v-new' }],
        },
        { role: 'user', text: 'Make another' },
        { role: 'assistant', text: '', confirmations: [{ ...CARD, state: 'cancelled' }] },
      ],
      'Is it done?',
    );
    assert.match(
      history[1].text,
      /Press Confirm\.\n\n\[The user confirmed this change and it was made: Create/,
    );
    assert.match(history[3].text, /^\[The user cancelled this change; it was not made: Create/);
    // What a confirmed change made is named by id, for a follow-up to act on it.
    assert.match(history[1].text, /\(id: v-new\)\]$/);
  });

  it('expires a pending card at its time, and counts the minutes left', () => {
    assert.equal(stateAt(CARD, NOW), 'pending');
    assert.equal(minutesLeft(CARD, NOW), 5);
    assert.equal(minutesLeft(CARD, NOW + 4.5 * 60_000), 1);
    assert.equal(stateAt(CARD, NOW + 5 * 60_000), 'expired');
    // A decided card stays as it was decided.
    assert.equal(stateAt({ ...CARD, state: 'done' }, NOW + 60 * 60_000), 'done');
  });

  it('links to the voucher a change made or changed', () => {
    assert.equal(voucherOf(CARD, { id: 'v-new' }), 'v-new');
    assert.equal(
      voucherOf({ ...CARD, path: `/v1/console/organizations/${ORG}/vouchers/v-9` }, null),
      'v-9',
    );
    assert.equal(
      voucherOf({ ...CARD, path: `/v1/console/organizations/${ORG}/vouchers/v-9/submit` }, null),
      'v-9',
    );
    assert.equal(
      voucherOf({ ...CARD, path: `/v1/console/organizations/${ORG}/campaigns` }, { id: 'c-1' }),
      undefined,
    );
  });

  it("maps Core's refusals to what the card says", () => {
    assert.deepEqual(outcomeOf(401, undefined), { kind: 'signed-out' });
    assert.equal(
      outcomeOf(409, 'This change was already made, or its confirmation expired. Prepare it again.')
        .kind,
      'expired',
    );
    assert.equal(outcomeOf(409, undefined).kind, 'expired');
    // The route refused the change itself: its reason, not "expired" (OCT-422 review).
    assert.deepEqual(outcomeOf(409, 'A voucher with code DEC50 already exists'), {
      kind: 'failed',
      message: 'A voucher with code DEC50 already exists',
    });
    assert.equal(outcomeOf(404, undefined).kind, 'expired');
    assert.deepEqual(outcomeOf(404, 'Voucher not found'), {
      kind: 'failed',
      message: 'Voucher not found',
    });
    assert.deepEqual(outcomeOf(403, 'Only an Owner can approve'), {
      kind: 'failed',
      message: 'Only an Owner can approve',
    });
  });

  it('never says "nothing was changed" when the change may have been made (OCT-422 review)', () => {
    // A 5xx: Core keeps the change used and no answer, so pressing again can't help.
    assert.deepEqual(outcomeOf(503, undefined), { kind: 'unknown', message: MAY_HAVE_BEEN_MADE() });
    assert.deepEqual(outcomeOf(500, 'Internal server error'), {
      kind: 'unknown',
      message: MAY_HAVE_BEEN_MADE(),
    });
    // "Already made" after a press that may have reached Core: maybe made, not expired.
    const used = 'This change was already made, or its confirmation expired. Prepare it again.';
    assert.deepEqual(outcomeOf(409, used, true), {
      kind: 'unknown',
      message: MAY_HAVE_BEEN_MADE(),
    });
    assert.equal(outcomeOf(409, used, false).kind, 'expired');
    // A route's own refusal is still its reason, sent or not.
    assert.equal(outcomeOf(409, 'A voucher with code DEC50 already exists', true).kind, 'failed');
  });
});

describe('confirmChange (OCT-422)', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });
  const respond = (status: number, body: unknown) => {
    const calls: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;
    return calls;
  };

  it("sends exactly the prepared request, as the user, with the card's confirmation", async () => {
    const calls = respond(201, { id: 'v-new' });
    const outcome = await confirmChange({
      apiBaseUrl: 'https://api.test',
      token: 'google-token',
      card: CARD,
    });
    assert.deepEqual(outcome, { kind: 'done', answer: { id: 'v-new' } });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `https://api.test/v1/console/organizations/${ORG}/vouchers`);
    assert.equal(calls[0].init.method, 'POST');
    assert.deepEqual(JSON.parse(calls[0].init.body as string), CARD.body);
    const headers = calls[0].init.headers as Record<string, string>;
    assert.equal(headers[CONFIRMATION_HEADER], 'conf-1');
    assert.equal(headers.Authorization, 'Bearer google-token');
  });

  it('without a token, confirms with the console session cookie and header (OCT-432)', async () => {
    const calls = respond(201, { id: 'v-new' });
    await confirmChange({ apiBaseUrl: 'https://api.test', token: null, card: CARD });
    const headers = calls[0].init.headers as Record<string, string>;
    assert.equal(headers.Authorization, undefined);
    assert.equal(headers['X-OctaP-Console'], '1');
    assert.equal(headers[CONFIRMATION_HEADER], 'conf-1');
    assert.equal(calls[0].init.credentials, 'include');
  });

  it("shows Core's reason when it refuses, and expires a used or stale confirmation", async () => {
    respond(403, { message: 'Only an Owner can approve this voucher' });
    assert.deepEqual(await confirmChange({ apiBaseUrl: '', token: 't', card: CARD }), {
      kind: 'failed',
      message: 'Only an Owner can approve this voucher',
    });
    respond(409, { message: 'This change was already made, or its confirmation expired.' });
    assert.equal((await confirmChange({ apiBaseUrl: '', token: 't', card: CARD })).kind, 'expired');
  });

  it('keeps the card pending when the request never got an answer, and reads a later 409 as maybe made', async () => {
    globalThis.fetch = (async () => {
      throw new TypeError('network down');
    }) as typeof fetch;
    assert.equal((await confirmChange({ apiBaseUrl: '', token: 't', card: CARD })).kind, 'retry');
    // The press may have reached Core: the card is saved as sent, and the next press finds it taken.
    respond(409, { message: 'This change was already made, or its confirmation expired.' });
    assert.deepEqual(
      await confirmChange({ apiBaseUrl: '', token: 't', card: { ...CARD, sent: true } }),
      { kind: 'unknown', message: MAY_HAVE_BEEN_MADE() },
    );
    assert.equal(readConfirmation({ ...CARD, sent: true })?.sent, true);
    assert.equal(readConfirmation({ ...CARD, sent: 'yes' })?.sent, undefined);
    assert.equal(readConfirmation({ ...CARD, state: 'unknown' })?.state, 'unknown');
  });
});

describe('what a confirmation card shows (OCT-422)', () => {
  const TAY: AssistantConfirmation = {
    ...CARD,
    body: {
      code: 'TAY-1',
      title: 'TAY-1',
      description: 'Giảm 50.000đ',
      pointsCost: 300,
      discountType: 'FIXED_AMOUNT',
      discountValue: '50000',
      totalSupply: 100,
      perMemberLimit: 1,
      startsAt: null,
      expiresAt: '2026-12-31T16:59:59.000Z',
      validForDays: null,
    },
    summary: 'Create a draft voucher code: TAY-1; title: TAY-1; …',
  };

  it('names the change from the request it sends', () => {
    assert.equal(changeTitle(TAY), 'Create a draft voucher');
    const path = `/v1/console/organizations/${ORG}/vouchers/v-1`;
    assert.equal(
      changeTitle({ ...TAY, method: 'PATCH', path, body: { status: 'PAUSED' } }),
      'Pause a voucher',
    );
    assert.equal(changeTitle({ ...TAY, path: `${path}/approve`, body: {} }), 'Approve a voucher');
    assert.equal(
      changeTitle({ ...TAY, path: `/v1/console/organizations/${ORG}/campaigns/c-1/end`, body: {} }),
      'End a campaign',
    );
    assert.equal(
      changeTitle({
        ...TAY,
        path: `/v1/console/organizations/${ORG}/api-credentials/k-1`,
        summary: 'Rename the API key POS: …',
      }),
      'Rename the API key POS',
    );
  });

  it('lists the fields readably: money, points, limits and dates, nothing left unset', () => {
    const rows = Object.fromEntries(changeRows(TAY).map(({ label, value }) => [label, value]));
    assert.deepEqual(Object.keys(rows), [
      'Code',
      'Title',
      'Discount',
      'Points to claim',
      'Quantity',
      'Per member',
      'Claims close',
      'Description',
    ]);
    assert.match(rows.Discount, /^50\.000\s?₫ off$/);
    assert.equal(rows['Points to claim'], '300 points');
    assert.equal(rows.Quantity, '100');
    assert.equal(rows['Per member'], '1 per member');
    assert.match(rows['Claims close'], /Dec 2026/);
  });

  it('says a voucher without a supply is unlimited, and has no rows for a change without fields', () => {
    const { totalSupply: _unused, ...unlimited } = TAY.body;
    void _unused;
    assert.ok(changeRows({ ...TAY, body: unlimited }).some((row) => row.value === 'Unlimited'));
    assert.deepEqual(
      changeRows({
        ...TAY,
        path: `/v1/console/organizations/${ORG}/vouchers/v-1/submit`,
        body: {},
      }),
      [],
    );
  });

  it('shows a batch as how many vouchers and their codes, not a long list (OCT-422)', () => {
    const items = Array.from({ length: 100 }, (_, index) => ({
      code: `TAY-${String(index + 1).padStart(3, '0')}`,
      title: 'Giảm 50.000đ',
      pointsCost: 300,
      discountType: 'FIXED_AMOUNT',
      discountValue: '50000',
    }));
    const batch = {
      ...TAY,
      path: `/v1/console/organizations/${ORG}/voucher-batches`,
      body: { name: 'Tháng 12', items },
    };
    assert.equal(changeTitle(batch), 'Import vouchers');
    assert.deepEqual(changeRows(batch), [
      { label: 'Batch', value: 'Tháng 12' },
      { label: 'Vouchers', value: '100' },
      { label: 'Codes', value: 'TAY-001, TAY-002, TAY-003 … TAY-100' },
      { label: 'Points to claim', value: '300 points each' },
    ]);
  });

  it('shows the whole offer the terms make, which goes on-chain on activation', () => {
    const terms = (fields: Record<string, unknown>) => ({ schema: 'octap.benefit.v1', ...fields });
    const offer = (body: Record<string, unknown>) =>
      Object.fromEntries(changeRows({ ...TAY, body }).map(({ label, value }) => [label, value]))
        .Offer;
    assert.match(
      offer({
        code: 'SHIP',
        discountType: undefined,
        terms: terms({ kind: 'FREE_SHIPPING', maxDiscountVnd: 20000, minOrderVnd: 100000 }),
      }),
      /^Free delivery, up to 20\.000\s?₫, orders from 100\.000\s?₫$/,
    );
    assert.match(
      offer({
        discountType: 'PERCENTAGE',
        discountValue: '20',
        terms: terms({ kind: 'PERCENT_OFF', maxDiscountVnd: 50000, appliesTo: 'Drinks only' }),
      }),
      /^20% off, up to 50\.000\s?₫, Drinks only$/,
    );
    assert.equal(
      offer({
        terms: terms({ kind: 'BUY_X_GET_Y', item: 'Milk tea', buyQuantity: 2, getQuantity: 1 }),
      }),
      'Buy 2 get 1 free: Milk tea',
    );
    assert.match(
      offer({ terms: terms({ kind: 'FIXED_PRICE', item: 'Combo', priceVnd: 99000 }) }),
      /^Combo for 99\.000\s?₫$/,
    );
    assert.equal(
      offer({ terms: terms({ kind: 'CUSTOM', benefit: 'A tasting for two' }) }),
      'A tasting for two',
    );
    // A change to the minimum order alone keeps the amount: the card says so, never "Amount off" bare.
    assert.match(
      offer({ terms: terms({ kind: 'AMOUNT_OFF', minOrderVnd: 150000 }) }),
      /^Same amount off, orders from 150\.000\s?₫$/,
    );
    assert.equal(offer({ terms: terms({ kind: 'PERCENT_OFF' }) }), 'Same percent off');
    // A null field is no value, not 0 ₫.
    assert.equal(
      offer({ discountValue: null, terms: terms({ kind: 'FREE_SHIPPING', maxDiscountVnd: null }) }),
      'Free delivery',
    );
    // The terms object itself is never a row of its own.
    const rows = changeRows({
      ...TAY,
      body: { ...TAY.body, terms: terms({ kind: 'AMOUNT_OFF' }) },
    });
    assert.ok(!rows.some((row) => row.label === 'Terms'));
    assert.ok(!rows.some((row) => row.label === 'Discount'));
  });

  it("shows a batch's offer when its vouchers share one", () => {
    const item = (code: string, minOrderVnd: number) => ({
      code,
      title: 'Giảm 50.000đ',
      pointsCost: 300,
      discountType: 'FIXED_AMOUNT',
      discountValue: '50000',
      terms: { schema: 'octap.benefit.v1', kind: 'AMOUNT_OFF', minOrderVnd },
    });
    const rows = (items: unknown[]) =>
      Object.fromEntries(
        changeRows({
          ...TAY,
          path: `/v1/console/organizations/${ORG}/voucher-batches`,
          body: { items },
        }).map(({ label, value }) => [label, value]),
      );
    assert.match(
      rows([item('A', 300000), item('B', 300000)]).Offer,
      /^50\.000\s?₫ off, orders from 300\.000\s?₫$/,
    );
    assert.equal(rows([item('A', 300000), item('B', 100000)]).Offer, 'Differs by voucher');
  });

  it('follows an activation until it is live, and hides what only Core needs (OCT-422)', () => {
    const voucher = `/v1/console/organizations/${ORG}/vouchers/v-5`;
    const activate = {
      ...TAY,
      method: 'PATCH' as const,
      path: voucher,
      body: { status: 'ACTIVE', expectedUpdatedAt: '2026-12-05T10:31:05.049Z' },
    };
    assert.equal(publishedVoucherOf(activate), 'v-5');
    assert.equal(
      publishedVoucherOf({ ...activate, path: `${voucher}/approve`, method: 'POST' }),
      'v-5',
    );
    assert.equal(publishedVoucherOf({ ...activate, body: { status: 'PAUSED' } }), undefined);
    assert.equal(publishedVoucherOf(TAY), undefined);

    assert.equal(chainStateOf({ status: 'DRAFT', publishStatus: 'PUBLISHING' }), 'publishing');
    assert.equal(chainStateOf({ status: 'ACTIVE', publishStatus: 'PUBLISHED' }), 'live');
    assert.equal(chainStateOf({ status: 'DRAFT', publishStatus: 'FAILED' }), 'failed');
    assert.equal(
      chainStateOf({ status: 'PENDING_APPROVAL', publishStatus: 'NOT_PUBLISHED' }),
      'waiting_approval',
    );

    assert.equal(changeTitle(activate), 'Activate a voucher');
    assert.deepEqual(changeRows(activate), []);

    const history = historyFor(
      [
        { role: 'user', text: 'Activate TAY-5' },
        {
          role: 'assistant',
          text: 'Press Confirm.',
          confirmations: [{ ...activate, state: 'done', chain: 'failed' }],
        },
      ],
      'Is it live?',
    );
    assert.match(history[1].text, /On-chain: publishing failed, so the voucher is not live/);
    assert.equal(readConfirmation({ ...activate, state: 'done', chain: 'live' })?.chain, 'live');
    assert.equal(readConfirmation({ ...activate, state: 'done', chain: 'moon' })?.chain, undefined);
  });

  it('tells the assistant a card nobody pressed in time expired, and one that may have been made as unknown (OCT-422 review)', () => {
    const turns = (card: AssistantConfirmation): AssistantTurn[] => [
      { role: 'user', text: 'Create NOEL' },
      { role: 'assistant', text: 'Press Confirm.', confirmations: [card] },
    ];
    const before = Date.parse(CARD.expiresAt) - 60_000;
    const after = Date.parse(CARD.expiresAt) + 1;
    assert.match(
      historyFor(turns(CARD), 'Next?', before)[1].text,
      /\[The user has not confirmed this change yet/,
    );
    assert.match(
      historyFor(turns(CARD), 'Next?', after)[1].text,
      /\[This change expired before the user confirmed it; it was not made/,
    );
    // A decided card keeps its state, whatever the time.
    assert.match(
      historyFor(turns({ ...CARD, state: 'done', resultId: 'v-1' }), 'Next?', after)[1].text,
      /\[The user confirmed this change and it was made/,
    );
    assert.match(
      historyFor(turns({ ...CARD, state: 'unknown' }), 'Next?', after)[1].text,
      /\[It is not known whether this change was made .*check whether it exists before preparing it again/,
    );
  });

  it('reads a sent card past its expiry as maybe made, never expired (OCT-422 review)', () => {
    const after = Date.parse(CARD.expiresAt) + 1;
    assert.equal(stateAt(CARD, after), 'expired');
    assert.equal(stateAt({ ...CARD, sent: true }, after), 'unknown');
    assert.equal(stateAt({ ...CARD, sent: true }, after - 60_000), 'pending');
    const turns: AssistantTurn[] = [
      { role: 'user', text: 'Create NOEL' },
      { role: 'assistant', text: 'Press Confirm.', confirmations: [{ ...CARD, sent: true }] },
    ];
    assert.match(
      historyFor(turns, 'Next?', after)[1].text,
      /\[It is not known whether this change was made/,
    );
  });

  it('points a maybe-made change at the page to check it on (OCT-422 review)', () => {
    const at = (method: AssistantConfirmation['method'], path: string) =>
      checkPageOf({ ...CARD, method, path: `/v1/console/organizations/${ORG}${path}` });
    assert.deepEqual(at('POST', '/vouchers'), { page: 'vouchers' });
    assert.deepEqual(at('POST', '/voucher-batches'), { page: 'vouchers' });
    assert.deepEqual(at('PATCH', '/vouchers/v-5'), { page: 'vouchers', voucherId: 'v-5' });
    assert.deepEqual(at('POST', '/vouchers/v-5/approve'), { page: 'vouchers', voucherId: 'v-5' });
    assert.deepEqual(at('POST', '/campaigns'), { page: 'campaigns' });
    assert.deepEqual(at('POST', '/campaigns/c-1/activate'), { page: 'campaigns' });
    assert.equal(at('PATCH', '/settings'), undefined);
    assert.doesNotMatch(MAY_HAVE_BEEN_MADE(), /Vouchers/);
  });
});
