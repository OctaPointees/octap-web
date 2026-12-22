import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import type { MemberPortalDispute, MemberPortalRules } from '@octap/internal-sdk';
import {
  atOpenLimit,
  disputeSubject,
  evidenceChannelLabel,
  evidenceMomentLabel,
  evidenceStepLabel,
  disputeDetail,
  disputeStanding,
  disputeTitle,
  filingProblem,
  kindChoice,
  kindsFor,
  lineReportBody,
  openSubjects,
  parseAmount,
  readNotCredited,
  reversalReasonLabel,
  todayInVietnam,
} from '../src/app/portal/dispute-words.ts';
import { rulesInForce, upcomingChanges } from '../src/app/portal/rules-words.ts';

const rules = (patch: Partial<MemberPortalRules> = {}): MemberPortalRules => ({
  earnBps: 500,
  pointValueVnd: 100,
  expiryMonths: 12,
  expiryDays: null,
  ...patch,
});

const dispute = (patch: Partial<MemberPortalDispute> = {}): MemberPortalDispute => ({
  id: 'd1',
  kind: 'NOT_CREDITED',
  status: 'OPEN',
  transactionId: null,
  voucherOwnershipId: null,
  orderReference: 'A-1031',
  purchasedOn: '2026-12-15',
  purchaseAmount: 400000,
  note: null,
  resolution: null,
  rejectReason: null,
  createdAt: '2026-12-16T03:00:00Z',
  closedAt: null,
  ...patch,
});

/** Money reads with a no-break space before ₫; compare it as a plain one. */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value).replace(/\u00a0/g, ' '));

/** A portal error as the service throws it, without loading the service (it reads Vite's env). */
const portalError = (problem: string, code = '') =>
  Object.assign(new Error(problem), { problem, code });

describe("a shop's rules on its page", () => {
  it('reads the rules in force', () => {
    assert.deepEqual(plain(rulesInForce(rules())), [
      '5% back on purchases',
      '1 point = 100 ₫ off',
      'Points expire after 12 months',
    ]);
    assert.equal(rulesInForce(rules({ earnBps: 250 }))[0], '2.5% back on purchases');
    assert.equal(rulesInForce(rules({ expiryMonths: 1 }))[2], 'Points expire after 1 month');
    assert.equal(
      rulesInForce(rules({ expiryMonths: null, expiryDays: 90 }))[2],
      'Points expire after 90 days',
    );
    assert.equal(
      rulesInForce(rules({ expiryMonths: null, expiryDays: null }))[2],
      'Points never expire',
    );
  });

  it('names only what each announced change changes, against the rules before it', () => {
    const changes = upcomingChanges({
      current: rules(),
      upcoming: [
        { ...rules({ earnBps: 300 }), effectiveAt: '2027-02-01T00:00:00+07:00' },
        {
          ...rules({ earnBps: 300, expiryMonths: 6 }),
          effectiveAt: '2027-03-01T00:00:00+07:00',
        },
        { ...rules({ earnBps: 300, expiryMonths: 6 }), effectiveAt: '2027-04-01T00:00:00+07:00' },
      ],
    });
    assert.deepEqual(changes, [
      {
        effectiveAt: '2027-02-01T00:00:00+07:00',
        sentences: ['From 1 Feb 2027, purchases earn 3% back instead of 5%.'],
      },
      {
        effectiveAt: '2027-03-01T00:00:00+07:00',
        sentences: ['From 1 Mar 2027, points expire after 6 months.'],
      },
    ]);
  });

  it('says when points stop expiring and when a point is worth less', () => {
    const [change] = upcomingChanges({
      current: rules(),
      upcoming: [
        {
          ...rules({ pointValueVnd: 50, expiryMonths: null }),
          effectiveAt: '2027-01-10T00:00:00+07:00',
        },
      ],
    });
    assert.deepEqual(plain(change.sentences), [
      'From 10 Jan 2027, 1 point is worth 50 ₫ off instead of 100 ₫.',
      'From 10 Jan 2027, points never expire.',
    ]);
  });
});

describe('the reason on a reversed line', () => {
  it('shows the reasons the member is told, and nothing else', () => {
    assert.equal(reversalReasonLabel({ reversalReason: 'CUSTOMER_RETURN' }), 'Order returned');
    assert.equal(reversalReasonLabel({ reversalReason: 'ORDER_CANCELLED' }), 'Order cancelled');
    assert.equal(reversalReasonLabel({ reversalReason: 'WRONG_ORDER' }), 'Wrong order');
    assert.equal(reversalReasonLabel({ reversalReason: 'OTHER' }), null);
    assert.equal(reversalReasonLabel({ reversalReason: null }), null);
    assert.equal(reversalReasonLabel({}), null);
  });
});

describe('a report and how it stands', () => {
  it('reads a purchase that earned nothing with its order, amount and day', () => {
    assert.equal(disputeTitle(dispute()), "A purchase didn't earn points");
    assert.equal(plain(disputeDetail(dispute())), 'Order A-1031 · 400.000 ₫ · bought 15 Dec 2026');
    assert.equal(disputeTitle(dispute({ kind: 'RETURNED' })), 'Order returned');
    assert.equal(disputeDetail(dispute({ kind: 'RETURNED', orderReference: null })), null);
  });

  it('is waiting, fixed with how, or not accepted with a reason the member can act on', () => {
    assert.deepEqual(disputeStanding(dispute()), {
      label: 'Waiting for the shop',
      tone: 'waiting',
      detail: null,
    });
    assert.deepEqual(disputeStanding(dispute({ status: 'RESOLVED', resolution: 'CREDITED' })), {
      label: 'Fixed',
      tone: 'fixed',
      detail: 'Points added',
    });
    assert.equal(
      disputeStanding(dispute({ status: 'RESOLVED', resolution: 'REISSUED' })).detail,
      'New voucher given',
    );
    assert.equal(
      disputeStanding(dispute({ status: 'RESOLVED', resolution: 'HANDLED' })).detail,
      'Handled by the shop',
    );
    assert.deepEqual(
      disputeStanding(dispute({ status: 'REJECTED', rejectReason: 'ORDER_NOT_FOUND' })),
      { label: 'Not accepted', tone: 'refused', detail: 'Order not found' },
    );
    assert.equal(
      disputeStanding(dispute({ status: 'REJECTED', rejectReason: 'AGAINST_TERMS' })).detail,
      "Not covered by the shop's rules",
    );
    // Core keeps the business's own reasons back: one plain sentence instead.
    assert.equal(
      disputeStanding(dispute({ status: 'REJECTED', rejectReason: null })).detail,
      'The shop could not accept this report.',
    );
  });
});

describe('the "A purchase didn\'t earn points" form', () => {
  const now = Date.parse('2026-12-21T20:00:00Z'); // 03:00 on 22 Dec in Vietnam
  const form = {
    orderReference: ' A-1031 ',
    purchasedOn: '2026-12-15',
    purchaseAmount: '400.000',
    note: '',
  };

  it("counts today in Vietnam's time", () => {
    assert.equal(todayInVietnam(now), '2026-12-22');
  });

  it('reads plain digits and amounts grouped in threes with one separator', () => {
    assert.equal(parseAmount('400000'), 400000);
    assert.equal(parseAmount('400.000'), 400000);
    assert.equal(parseAmount('400,000 ₫'), 400000);
    assert.equal(parseAmount('1 250 000'), 1250000);
    assert.equal(parseAmount(' 1.250.000₫ '), 1250000);
    assert.equal(parseAmount('1\u00a0250\u00a0000'), 1250000);
    assert.equal(parseAmount('999'), 999);
  });

  it('refuses decimals, broken groups, mixed separators and anything else', () => {
    for (const typed of [
      '150.5',
      '150,50',
      '1.50.000',
      '1.250,000',
      '1 250.000',
      '1234.567',
      '.500',
      '500.',
      '1  000',
      '12.5x',
      '-500',
      '',
    ])
      assert.equal(parseAmount(typed), null, typed);
  });

  it('sends the body Core takes, trimmed, without an empty note', () => {
    assert.deepEqual(readNotCredited(form, now), {
      ok: true,
      body: {
        kind: 'NOT_CREDITED',
        orderReference: 'A-1031',
        purchasedOn: '2026-12-15',
        purchaseAmount: 400000,
      },
    });
    const withNote = readNotCredited({ ...form, note: ' Paid at the counter ' }, now);
    assert.ok(withNote.ok && withNote.body.note === 'Paid at the counter');
  });

  it('says what to fix next to each field', () => {
    const read = readNotCredited(
      {
        orderReference: 'x'.repeat(101),
        purchasedOn: '2026-12-23',
        purchaseAmount: '0',
        note: 'n'.repeat(501),
      },
      now,
    );
    assert.deepEqual(read, {
      ok: false,
      problems: {
        orderReference: 'Use at most 100 characters.',
        purchasedOn: "The date can't be in the future.",
        purchaseAmount: 'Enter a whole amount in ₫, above 0.',
        note: 'Use at most 500 characters.',
      },
    });
    const empty = readNotCredited(
      { orderReference: '', purchasedOn: '', purchaseAmount: '', note: '' },
      now,
    );
    assert.ok(!empty.ok && empty.problems.orderReference === 'Enter the order number.');
    assert.ok(!empty.ok && empty.problems.purchasedOn === 'Pick the purchase date.');
  });
});

describe('why a report was not sent', () => {
  it("tells Core's refusals apart by their code", () => {
    const cases: [string, string][] = [
      ['DISPUTE_ALREADY_OPEN', 'You already have an open report about this.'],
      ['DISPUTE_ALREADY_RETURNED', 'This was already given back.'],
      ['DISPUTE_ALREADY_CREDITED', 'This order already earned points.'],
      ['DISPUTE_LIMIT', 'You have 5 open reports at this shop. Wait for an answer first.'],
      ['DISPUTE_NOT_DISPUTABLE', "This can't be reported."],
      ['', "This can't be reported."],
    ];
    for (const [code, sentence] of cases)
      assert.equal(filingProblem(portalError('refused', code)), sentence);
  });

  it('says plainly when the shop or line is gone, the details are off, or Core is away', () => {
    assert.equal(
      filingProblem(portalError('not-found')),
      "We couldn't find this at the shop. Reload the page and try again.",
    );
    assert.equal(filingProblem(portalError('invalid')), 'Check the details and try again.');
    assert.equal(
      filingProblem(portalError('unavailable')),
      "Couldn't send your report. Try again in a moment.",
    );
    assert.equal(
      filingProblem(new Error('boom')),
      "Couldn't send your report. Try again in a moment.",
    );
  });
});

describe('reporting a line or a used voucher', () => {
  const line = { transactionId: 't1' };
  const copy = { voucherOwnershipId: 'v1' };

  it('offers the kinds that fit what is reported', () => {
    assert.deepEqual(
      kindsFor(line).map((kind) => kindChoice(kind, line)),
      ['Order returned', "I didn't make this"],
    );
    assert.deepEqual(
      kindsFor(copy).map((kind) => kindChoice(kind, copy)),
      ["Voucher didn't work", "I didn't use this"],
    );
  });

  it('sends the line or the copy, with a trimmed note only when there is one', () => {
    assert.deepEqual(lineReportBody('RETURNED', line, '  '), {
      ok: true,
      body: { kind: 'RETURNED', transactionId: 't1' },
    });
    assert.deepEqual(lineReportBody('NOT_ME', copy, ' Not me '), {
      ok: true,
      body: { kind: 'NOT_ME', voucherOwnershipId: 'v1', note: 'Not me' },
    });
    assert.deepEqual(lineReportBody('VOUCHER_BROKEN', copy, 'n'.repeat(501)), {
      ok: false,
      problem: 'Use at most 500 characters.',
    });
  });

  it('marks only lines and copies with an open report', () => {
    const ids = openSubjects([
      dispute({ id: 'a', kind: 'RETURNED', transactionId: 't1' }),
      dispute({ id: 'b', kind: 'NOT_ME', voucherOwnershipId: 'v1', status: 'REJECTED' }),
      dispute({ id: 'c', kind: 'VOUCHER_BROKEN', voucherOwnershipId: 'v2' }),
      dispute({ id: 'd' }),
    ]);
    assert.deepEqual([...ids].sort(), ['t1', 'v2']);
    assert.equal(openSubjects(undefined).size, 0);
  });

  it('names the line or voucher a report is about, so two alike read apart', () => {
    const lines = [{ transactionId: 't1', points: -300, at: '2026-12-20T03:00:00.000Z' }];
    const vouchers = [{ voucherOwnershipId: 'v2', title: 'Free coffee', serialCode: 'AB12' }];
    assert.match(
      disputeSubject({ transactionId: 't1', voucherOwnershipId: null }, lines, vouchers)!,
      /^300 /,
    );
    assert.equal(
      disputeSubject({ transactionId: null, voucherOwnershipId: 'v2' }, lines, vouchers),
      'Free coffee · AB12',
    );
    assert.equal(disputeSubject({ transactionId: 'gone', voucherOwnershipId: null }, lines), null);
  });

  it('stops offering a report once five are open at the shop', () => {
    const open = { status: 'OPEN' as const };
    assert.equal(atOpenLimit([open, open, open, open]), false);
    assert.equal(atOpenLimit([open, open, open, open, open]), true);
    assert.equal(atOpenLimit([open, open, open, open, { status: 'REJECTED' }]), false);
    assert.equal(atOpenLimit(undefined), false);
  });
});

describe('the record behind a report', () => {
  it('names steps, moments and channels plainly, and who cancelled', () => {
    assert.equal(evidenceStepLabel('redeem'), 'Points spent');
    assert.equal(evidenceStepLabel('transfer'), 'Change to your points');
    assert.equal(evidenceMomentLabel({ kind: 'SIGNED' }), 'You confirmed');
    assert.equal(
      evidenceMomentLabel({ kind: 'CANCELLED', by: 'BUSINESS' }),
      'Cancelled by the shop',
    );
    assert.equal(evidenceChannelLabel('AI_APP'), "By the shop's team, through an AI app");
    assert.equal(evidenceChannelLabel(null), null);
  });
});
