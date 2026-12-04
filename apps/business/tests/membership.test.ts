import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  applyTemplate,
  describeChange,
  describeNext,
  draftErrors,
  hasErrors,
  isDirty,
  movedLevel,
  newLevel,
  parseTarget,
  planLacksLevels,
  removedLevels,
  sameSettings,
  toDraft,
  toInput,
  type MembershipSettings,
} from '../src/app/membership/domain/levels.ts';

const settings: MembershipSettings = {
  mode: 'OCTAP',
  rule: 'POINTS_EARNED',
  downgrade: 'YEARLY',
  levels: [
    { id: 's', name: 'Silver', target: 100, customers: 4 },
    { id: 'g', name: 'Gold', target: 500, customers: 2 },
  ],
};
const off: MembershipSettings = { mode: 'OFF', rule: null, downgrade: 'NEVER', levels: [] };

describe('membership levels (OCT-410)', () => {
  it('reads a typed target, grouped or not, and refuses anything else', () => {
    for (const [typed, value] of [
      ['0', 0],
      [' 500 ', 500],
      ['2000000', 2_000_000],
      ['2.000.000', 2_000_000],
      ['2,000,000', 2_000_000],
      ['2 000 000', 2_000_000],
    ] as const)
      assert.equal(parseTarget(typed), value);
    for (const typed of ['', '-1', '1.5', '1e3', '1,00', 'abc', '99999999999999999999'])
      assert.equal(parseTarget(typed), null, typed);
  });

  it('refuses missing and out-of-order targets, with a message on the level', () => {
    const draft = toDraft(settings);
    assert.equal(hasErrors(draftErrors(draft)), false);
    draft.levels[1].target = '100';
    assert.equal(draftErrors(draft).levels.g.target, 'Must be more than Silver (100).');
    draft.levels[1].target = '';
    assert.equal(draftErrors(draft).levels.g.target, 'Add a target.');
    draft.levels[1].target = '1.5';
    assert.equal(draftErrors(draft).levels.g.target, 'Use a whole number, 0 or more.');
    // By hand and with your own code there is nothing to reach.
    assert.equal(hasErrors(draftErrors({ ...draft, rule: 'MANUAL' })), false);
    assert.equal(hasErrors(draftErrors({ ...draft, mode: 'OWN_CODE' })), false);
  });

  it('compares a target with the last valid one below it', () => {
    const draft = toDraft(settings);
    draft.levels.splice(1, 0, newLevel('Bronze', 'x'));
    draft.levels[2].target = '50';
    assert.equal(draftErrors(draft).levels.g.target, 'Must be more than Silver (100).');
  });

  it('refuses missing and repeated names, no rule and no levels', () => {
    const draft = toDraft(settings);
    draft.levels[0].name = ' ';
    draft.levels[1].name = 'gold';
    draft.levels.push(newLevel('Gold', '900'));
    const errors = draftErrors(draft);
    assert.equal(errors.levels.s.name, 'Give this level a name.');
    assert.equal(errors.levels[draft.levels[2].key].name, 'Another level has this name.');
    assert.ok(draftErrors({ ...toDraft(off), mode: 'OCTAP' }).form);
    assert.ok(draftErrors({ ...toDraft(off), mode: 'OCTAP', rule: 'MANUAL' }).form);
    assert.equal(hasErrors(draftErrors({ ...toDraft(off), mode: 'OWN_CODE' })), false);
  });

  it('copies a template, and keeps a level that has the same name', () => {
    const draft = applyTemplate(
      toDraft(settings),
      {
        rule: 'PURCHASE_COUNT',
        downgrade: 'NEVER',
        levels: [
          { name: 'silver', target: 5 },
          { name: 'Platinum', target: 50 },
        ],
      },
      settings,
    );
    assert.equal(draft.mode, 'OCTAP');
    assert.deepEqual(
      draft.levels.map((level) => [level.id, level.name, level.target]),
      [
        ['s', 'silver', '5'],
        [undefined, 'Platinum', '50'],
      ],
    );
    assert.deepEqual(
      removedLevels(draft, settings).map((level) => level.id),
      ['g'],
    );
  });

  it('says where customers of a removed level go only once chosen', () => {
    const draft = toDraft(settings);
    draft.levels.pop();
    assert.deepEqual(toInput(draft, settings).removed, [{ levelId: 'g' }]);
    assert.deepEqual(toInput(draft, settings, { g: null }).removed, [
      { levelId: 'g', moveToLevelId: null },
    ]);
    assert.deepEqual(toInput(draft, settings, { g: 's' }).removed, [
      { levelId: 'g', moveToLevelId: 's' },
    ]);
  });

  it('keeps everything while turning off, and clears the rule for own code', () => {
    const edited = toDraft(settings);
    edited.levels.pop();
    assert.deepEqual(toInput({ ...edited, mode: 'OFF' }, settings), {
      mode: 'OFF',
      rule: 'POINTS_EARNED',
      downgrade: 'YEARLY',
      levels: [
        { id: 's', name: 'Silver', target: 100 },
        { id: 'g', name: 'Gold', target: 500 },
      ],
    });
    assert.deepEqual(toInput({ ...toDraft(settings), mode: 'OWN_CODE' }, settings), {
      mode: 'OWN_CODE',
      rule: null,
      downgrade: 'NEVER',
      levels: [
        { id: 's', name: 'Silver', target: null },
        { id: 'g', name: 'Gold', target: null },
      ],
      removed: [],
    });
  });

  it('knows what changed, and ignores how many customers hold a level', () => {
    assert.equal(isDirty(toDraft(settings), settings), false);
    assert.equal(isDirty(toDraft(off), off), false);
    assert.equal(isDirty({ ...toDraft(settings), mode: 'OFF' }, settings), true);
    assert.equal(isDirty({ ...toDraft(settings), downgrade: 'NEVER' }, settings), true);
    const reordered = toDraft(settings);
    reordered.levels = movedLevel(reordered.levels, 0, 1);
    assert.equal(isDirty(reordered, settings), true);
    assert.deepEqual(
      reordered.levels.map((level) => level.id),
      ['g', 's'],
    );
    assert.equal(movedLevel(reordered.levels, 0, -1), reordered.levels);
    const counted = { ...settings, levels: settings.levels.map((l) => ({ ...l, customers: 99 })) };
    assert.equal(sameSettings(settings, counted), true);
    assert.equal(sameSettings(settings, { ...settings, mode: 'OFF' }), false);
    assert.equal(sameSettings(settings, { ...settings, downgrade: 'NEVER' }), false);
  });

  it('describes a change and the way to the next level', () => {
    const change = {
      id: 'c',
      from: null,
      to: { id: 'g', name: 'Gold' },
      actorType: 'SYSTEM' as const,
      actorId: null,
      reason: null,
      createdAt: '2026-12-04T00:00:00.000Z',
    };
    assert.equal(
      describeChange({
        ...change,
        cause: 'MOVED_UP',
        rule: { rule: 'MONEY_SPENT', total: 2_500_000, target: 2_000_000, countedSince: null },
      }),
      'Moved up: 2,500,000 ₫ spent',
    );
    assert.equal(
      describeChange({ ...change, cause: 'SET_BY_OWNER', reason: 'VIP guest', rule: null }),
      'Set by hand: VIP guest',
    );
    const gold = { name: 'Gold', remaining: 1 };
    assert.equal(describeNext('PURCHASE_COUNT', gold), '1 more purchase for Gold');
    assert.equal(
      describeNext('POINTS_EARNED', { ...gold, remaining: 1350 }),
      '1,350 more points for Gold',
    );
    assert.equal(describeNext('MONEY_SPENT', null), 'Highest level');
  });

  it("knows Core's refusal for a plan without membership levels, and nothing else", () => {
    const refusal = (status: number, code: string) => ({ status, body: { code } });
    assert.equal(planLacksLevels(refusal(402, 'LICENSE_FEATURE_NOT_INCLUDED')), true);
    assert.equal(planLacksLevels(refusal(402, 'LICENSE_LIMIT_REACHED')), false);
    assert.equal(planLacksLevels(refusal(409, 'LICENSE_FEATURE_NOT_INCLUDED')), false);
    assert.equal(planLacksLevels(new Error('offline')), false);
    assert.equal(planLacksLevels(null), false);
  });

  it('says when a refund lowered the level', () => {
    assert.equal(
      describeChange({
        id: 'c',
        from: { id: 'g', name: 'Gold' },
        to: null,
        cause: 'MOVED_DOWN',
        actorType: 'SYSTEM',
        actorId: null,
        reason: null,
        rule: {
          rule: 'POINTS_EARNED',
          total: 0,
          target: 500,
          countedSince: null,
          reversedTransactionId: 't',
        },
        createdAt: '2026-12-04T00:00:00.000Z',
      }),
      'Moved down after a refund: 0 points earned',
    );
  });
});
