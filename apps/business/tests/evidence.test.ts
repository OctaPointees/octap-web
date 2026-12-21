import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  balanceEvidence,
  budgetEvidence,
  explorerUrl,
  ledgerNetworkOf,
  programEvidence,
  refreshWhileWaiting,
  shortId,
  topUpEvidence,
  failureReason,
  pendingReason,
  transactionNowReason,
  waitingReason,
  transactionEvidence,
  transactionState,
  voucherOwnershipEvidence,
  voucherOwnershipState,
  voucherTermsEvidence,
  voucherTermsState,
} from '../../../packages/shared/src/evidence/model.ts';
import { formatEvidenceRef, parseEvidenceRef } from '../../../packages/shared/src/evidence/ref.ts';

const AT = '2026-12-05T08:00:00.000Z';
const ID = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b';
const ID2 = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const DIGEST = 'Fq9vX2b7Lm3kP8sT1wQz5nYc4hRj6dGa0eUo';

const confirmed = { status: 'CONFIRMED' as const, digest: DIGEST, confirmedAt: AT };
const pending = { status: 'PENDING' as const, digest: null, confirmedAt: null };
const failed = { status: 'FAILED' as const, digest: null, confirmedAt: null };

const tx = (overrides: Record<string, unknown> = {}) =>
  ({
    id: ID,
    organizationId: ID2,
    organizationEndUserId: ID2,
    transactionType: 'EARN',
    pointsAmount: 120,
    idempotencyKey: 'k',
    receiptReference: 'ORD-7',
    status: 'CONFIRMED',
    ledger: confirmed,
    createdAt: AT,
    updatedAt: AT,
    ...overrides,
  }) as never;

describe('evidence states (OCT-328)', () => {
  it('takes a transaction state from its ledger record, never from its business status', () => {
    assert.equal(transactionState(tx()), 'confirmed');
    assert.equal(transactionState(tx({ status: 'CONFIRMED', ledger: pending })), 'pending');
    assert.equal(transactionState(tx({ ledger: failed })), 'failed');
    assert.equal(transactionState(tx({ transactionType: 'EXPIRY', ledger: null })), null);
    assert.equal(transactionState(tx({ isSandbox: true })), 'sandbox');
  });

  it('marks voucher terms only once they went, or tried to go, live', () => {
    assert.equal(voucherTermsState('PUBLISHED'), 'confirmed');
    assert.equal(voucherTermsState('PUBLISHING'), 'pending');
    assert.equal(voucherTermsState('FAILED'), 'failed');
    assert.equal(voucherTermsState('DRAFT' as never), null);
  });

  it('leaves a cancelled member voucher to its ledger record', () => {
    assert.equal(voucherOwnershipState('AVAILABLE'), 'confirmed');
    assert.equal(voucherOwnershipState('RESERVED'), 'pending');
    assert.equal(voucherOwnershipState('CANCELLED'), null);
  });

  it('keeps reading only while something waits for the ledger', () => {
    assert.equal(refreshWhileWaiting({ state: { data: { state: 'pending' } } }), 5_000);
    assert.equal(refreshWhileWaiting({ state: { data: { state: 'confirmed' } } }), false);
    assert.equal(refreshWhileWaiting({ state: { data: null } }), false);
  });
});

describe('evidence words (OCT-328)', () => {
  it('says a confirmed earn is verified, and links its Sui transaction only under Details', () => {
    const evidence = transactionEvidence(tx(), { memberName: 'Lan' })!;
    assert.equal(evidence.happened, '120 points earned for order ORD-7');
    assert.match(evidence.proves, /^Verified\./);
    assert.doesNotMatch(evidence.proves, /Sui|ledger|chain/);
    assert.deepEqual(evidence.explorer, {
      label: 'Sui transaction',
      id: DIGEST,
      kind: 'transaction',
    });
    assert.deepEqual(
      evidence.steps.map((step) => step.state),
      ['confirmed', 'confirmed'],
    );
  });

  it("names an earn's extra points and the level behind them (OCT-413)", () => {
    const boosted = transactionEvidence(
      tx({
        multiplierBps: 25_000,
        campaignId: 'c',
        level: { id: 'g', name: 'Gold', multiplierBps: 15_000 },
      }),
    )!;
    assert.deepEqual(
      boosted.receipt.find((fact) => fact.label === 'Extra points'),
      { label: 'Extra points', value: '2.5x · Gold + campaign' },
    );
    assert.equal(
      transactionEvidence(tx())!.receipt.some((fact) => fact.label === 'Extra points'),
      false,
    );
  });

  it('never claims proof while waiting, and says nothing was charged when it failed', () => {
    const waiting = transactionEvidence(tx({ ledger: pending }))!;
    assert.match(waiting.proves, /^Not verified yet/);
    assert.equal(waiting.explorer, null);
    const redeem = transactionEvidence(tx({ transactionType: 'REDEEM', ledger: failed }))!;
    assert.match(redeem.proves, /nothing was charged/);
  });

  it('says why a FAILED transaction failed, and nothing for any other', () => {
    const failedTx = (failureCode: unknown, transactionType = 'EARN') =>
      tx({ transactionType, status: 'FAILED', ledger: failed, failureCode });
    assert.equal(failureReason(failedTx('BUDGET_EXHAUSTED'))!.label, 'Budget ran out');
    assert.match(failureReason(failedTx('REJECTED'))!.detail, /These points were refused/);
    assert.match(failureReason(failedTx('REJECTED', 'REDEEM'))!.detail, /signed spend/);
    assert.equal(failureReason(failedTx('NOT_SIGNED', 'REDEEM'))!.label, 'Not approved in time');
    assert.equal(failureReason(failedTx('CANCELLED', 'REDEEM'))!.label, 'Cancelled');
    assert.match(
      failureReason(failedTx('CANCELLED', 'REDEEM'))!.detail,
      /before the customer approved/,
    );
    assert.equal(
      failureReason(failedTx('CANCELLED', 'EARN'))!.detail,
      'Cancelled while it waited for budget. No points were given.',
    );
    // Failed before Core kept the reason.
    assert.equal(failureReason(failedTx(null))!.label, 'Reason not recorded');
    assert.equal(failureReason(tx({ failureCode: null })), null);
    // The evidence page gives the reason after what failing means.
    assert.match(
      transactionEvidence(failedTx('BUDGET_EXHAUSTED'))!.proves,
      /got no points\. The program's points budget ran out/,
    );
  });

  it('says what a pending transaction waits for, and what happens next', () => {
    const reserved = '2026-12-20T11:36:57.000Z';
    const customer = {
      reason: 'CUSTOMER' as const,
      since: reserved,
      confirmBy: '2026-12-20T11:46:57.000Z',
      releasableFrom: '2026-12-20T12:06:57.000Z',
    };
    const before = Date.parse('2026-12-20T11:40:00Z');
    const after = Date.parse('2026-12-20T11:50:00Z');
    assert.equal(waitingReason(customer, before)!.label, 'Waiting for the customer to approve');
    assert.match(
      waitingReason(customer, before)!.detail,
      /They can approve until .*can be given back from/,
    );
    // Past the time to approve: the store has to start again.
    assert.match(
      waitingReason(customer, after)!.detail,
      /didn't approve it .* in time, so the store has to start again/,
    );
    assert.equal(waitingReason({ reason: 'QUEUED', since: reserved })!.label, 'Waiting to be sent');
    assert.equal(
      waitingReason({ reason: 'SENT', since: reserved })!.label,
      'Sent, waiting for confirmation',
    );
    assert.match(
      waitingReason({ reason: 'CHECKING', since: reserved })!.detail,
      /never sent twice/,
    );
    assert.match(
      waitingReason({ reason: 'BUDGET', since: reserved, until: '2026-12-23T11:36:57.000Z' })!
        .detail,
      /fails on/,
    );
    // An older Core says nothing, and so does an unknown reason.
    assert.equal(waitingReason(null), null);
    assert.equal(waitingReason({ reason: 'LATER', since: reserved } as never), null);

    // In a list: only while pending, and not again for an earn whose badge says Awaiting budget.
    const pending = {
      status: 'PENDING' as const,
      digest: null,
      confirmedAt: null,
      waiting: customer,
    };
    assert.equal(
      pendingReason(tx({ status: 'PENDING', ledger: pending }), before)!.label,
      'Waiting for the customer to approve',
    );
    assert.equal(
      pendingReason(
        tx({
          status: 'AWAITING_BUDGET',
          ledger: { ...pending, waiting: { reason: 'BUDGET', since: reserved, until: reserved } },
        }),
      ),
      null,
    );
    assert.equal(pendingReason(tx({})), null);

    // Next to a request or an audit row: why it failed first, else what it waits for.
    const now = {
      transactionId: ID,
      transactionType: 'REDEEM' as const,
      status: 'PENDING' as const,
      failureCode: null,
      waiting: customer,
    };
    assert.deepEqual(
      {
        label: transactionNowReason(now, before)!.label,
        failed: transactionNowReason(now, before)!.failed,
      },
      { label: 'Waiting for the customer to approve', failed: false },
    );
    const released = {
      ...now,
      status: 'FAILED' as const,
      failureCode: 'NOT_SIGNED' as const,
      waiting: null,
    };
    assert.deepEqual(
      {
        label: transactionNowReason(released)!.label,
        failed: transactionNowReason(released)!.failed,
      },
      { label: 'Not approved in time', failed: true },
    );
    assert.equal(transactionNowReason({ ...now, status: 'CONFIRMED', waiting: null }), null);
  });

  it('tells a sandbox transaction apart', () => {
    const evidence = transactionEvidence(tx({ isSandbox: true }))!;
    assert.equal(evidence.state, 'sandbox');
    assert.deepEqual(evidence.steps, []);
  });

  it('compares a balance with the ledger, naming both sides when they differ', () => {
    const check = {
      organizationEndUserId: ID,
      creditAccountId: '0xabc',
      recordedBalance: 500,
      ledgerBalance: 480,
      difference: 20,
      checkedAt: AT,
    };
    assert.equal(balanceEvidence({ ...check, status: 'MATCH' }).state, 'matches');
    const mismatch = balanceEvidence({ ...check, status: 'MISMATCH' });
    assert.match(mismatch.proves, /500 points.*480 points/);
    assert.match(balanceEvidence({ ...check, status: 'UNAVAILABLE' }).proves, /says nothing/);
  });

  it('shows voucher terms only for a voucher that went live', () => {
    const voucher = { title: 'Free coffee', terms: [{ label: 'Benefit', value: 'Free coffee' }] };
    assert.equal(
      voucherTermsEvidence({ voucherId: ID, termsObjectId: null, published: null }, voucher),
      null,
    );
    const evidence = voucherTermsEvidence(
      { voucherId: ID, termsObjectId: '0xterms', published: confirmed },
      voucher,
    )!;
    assert.equal(evidence.explorer?.id, '0xterms');
    assert.equal(evidence.receipt[0].value, 'Free coffee');
  });

  it("follows a member's voucher through claim, use and a refund that failed", () => {
    const evidence = voucherOwnershipEvidence(
      {
        voucherOwnershipId: ID,
        voucherId: ID2,
        organizationEndUserId: ID2,
        creditAccountId: '0xacc',
        termsObjectId: '0xterms',
        issued: confirmed,
        used: null,
        refunded: failed,
      },
      { voucherTitle: 'Free coffee', serialCode: 'FC-1', pointsCost: 200 },
    )!;
    assert.equal(evidence.state, 'failed');
    assert.deepEqual(
      evidence.steps.map((step) => step.label),
      ['Claimed for 200 points', 'Refunded'],
    );
    assert.match(evidence.proves, /refund was not verified/);
  });

  it('shows why the business gave a copy, as something OctaP keeps and the ledger does not', () => {
    const ledger = {
      voucherOwnershipId: ID,
      voucherId: ID2,
      organizationEndUserId: ID2,
      creditAccountId: '0xacc',
      termsObjectId: '0xterms',
      issued: confirmed,
      used: null,
      refunded: null,
    };
    const owned = { voucherTitle: 'Free coffee', serialCode: 'FC-1', pointsCost: 0 };
    const given = voucherOwnershipEvidence({ ...ledger, reason: 'Birthday treat' }, owned)!;
    assert.deepEqual(
      given.receipt.find((fact) => fact.label === 'Reason'),
      { label: 'Reason', value: 'Birthday treat' },
    );
    const claimed = voucherOwnershipEvidence({ ...ledger, reason: null }, owned)!;
    assert.equal(
      claimed.receipt.some((fact) => fact.label.startsWith('Reason')),
      false,
    );
  });

  it('names the published rules version and their ledger objects', () => {
    const evidence = programEvidence({
      programId: ID,
      status: 'ACTIVE',
      programControlId: '0xcontrol',
      earnBps: 500,
      expiryMs: 365 * 86_400_000,
      provisionedAt: AT,
      policyStatus: 'MATCH',
      policy: {
        policyVersionId: '0xpolicy',
        version: 2,
        earnBps: 500,
        expiryMs: 365 * 86_400_000,
        publishedDigest: DIGEST,
        publishedAt: AT,
      },
    });
    assert.equal(evidence.state, 'matches');
    assert.match(evidence.happened, /Rules version 2: members earn 5% .* 365 days/);
    assert.equal(evidence.explorer?.id, DIGEST);
  });

  it('reads a top-up and the budget from the ledger', () => {
    const topUp = {
      operationId: ID,
      amount: 10_000,
      status: 'SUBMITTED',
      ledger: confirmed,
      createdAt: AT,
    };
    assert.equal(topUpEvidence(topUp).happened, '10.000 points added to the points budget');
    const budget = budgetEvidence({
      organizationId: ID2,
      remaining: 9_000,
      initialBudget: 5_000,
      capacity: 15_000,
      budgetCap: 50_000,
      topUpHeadroom: 35_000,
      warningThreshold: null,
      shards: [{ shardId: '0xshard' } as never],
      recentTopUps: [topUp],
      observedAt: AT,
    });
    assert.equal(budget.steps.length, 2);
    assert.equal(budget.explorer?.id, '0xshard');
  });
});

describe('evidence parties and figures (OCT-328)', () => {
  it('shows who an earn moved points between, and how many', () => {
    const evidence = transactionEvidence(tx(), { memberName: 'Lan Pham', storeName: 'Bean' })!;
    assert.deepEqual(evidence.figure, { value: '+120', unit: 'points', direction: 'in' });
    assert.equal(evidence.parties?.from.name, 'Bean');
    assert.equal(evidence.parties?.to?.name, 'Lan Pham');
    assert.equal(evidence.parties?.moved, '120 points');
  });

  it('turns a redemption around, and says nothing moved when it failed', () => {
    const redeem = transactionEvidence(tx({ transactionType: 'REDEEM', ledger: failed }))!;
    assert.equal(redeem.figure?.direction, 'out');
    assert.equal(redeem.parties?.from.role, 'member');
    assert.equal(redeem.parties?.moved, 'Nothing moved');
  });

  it('stamps a used voucher and keeps its serial on the ticket', () => {
    const evidence = voucherOwnershipEvidence(
      {
        voucherOwnershipId: ID,
        voucherId: ID2,
        organizationEndUserId: ID2,
        creditAccountId: '0xacc',
        termsObjectId: '0xterms',
        issued: confirmed,
        used: confirmed,
        refunded: null,
      },
      { voucherTitle: 'Free coffee', serialCode: 'FC-1', pointsCost: 200 },
    )!;
    assert.equal(evidence.voucher?.stamp, 'Used');
    assert.equal(evidence.voucher?.serial, 'FC-1');
    assert.equal(evidence.voucher?.price, '200 points');
  });
});

describe('evidence links (OCT-328)', () => {
  it('round-trips every kind', () => {
    for (const ref of [
      { kind: 'transaction', transactionId: ID },
      { kind: 'balance', memberId: ID },
      { kind: 'voucher', voucherId: ID },
      { kind: 'memberVoucher', memberId: ID, voucherOwnershipId: ID2 },
      { kind: 'program' },
      { kind: 'budget' },
      { kind: 'topUp', topUpId: ID },
    ] as const)
      assert.deepEqual(parseEvidenceRef(formatEvidenceRef(ref)), ref);
  });

  it('refuses links that name nothing it can show', () => {
    for (const value of [null, '', 'transaction', 'transaction:nope', `program:${ID}`, `x:${ID}`])
      assert.equal(parseEvidenceRef(value), null);
  });

  it('links to the explorer of the right network, or not at all', () => {
    const id = { label: 'x', id: DIGEST, kind: 'transaction' as const };
    assert.equal(explorerUrl('testnet', id), `https://suiscan.xyz/testnet/tx/${DIGEST}`);
    assert.equal(
      explorerUrl('mainnet', { ...id, id: '0xabc', kind: 'object' }),
      'https://suiscan.xyz/mainnet/object/0xabc',
    );
    assert.equal(explorerUrl(ledgerNetworkOf('devnet'), id), null);
    assert.equal(shortId(DIGEST), 'Fq9vX2…0eUo');
  });
});
