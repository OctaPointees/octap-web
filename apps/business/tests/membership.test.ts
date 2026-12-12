import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  applyTemplate,
  describeChange,
  describeMultiplier,
  describeNext,
  draftErrors,
  editsReplaced,
  hasErrors,
  isDirty,
  movedLevel,
  newLevel,
  parseMultiplier,
  parseTarget,
  planLacksLevels,
  removedLevels,
  sameSettings,
  toDraft,
  toInput,
  type MembershipSettings,
} from '../src/app/membership/domain/levels.ts';
import { extraPoints, extraPointsLabel } from '../../../packages/shared/src/evidence/model.ts';

const settings: MembershipSettings = {
  mode: 'OCTAP',
  rule: 'POINTS_EARNED',
  downgrade: 'YEARLY',
  levels: [
    { id: 's', name: 'Silver', target: 100, multiplierBps: 10_000, customers: 4 },
    { id: 'g', name: 'Gold', target: 500, multiplierBps: 15_000, customers: 2 },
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
          { name: 'silver', target: 5, multiplierBps: 10_000 },
          { name: 'Platinum', target: 50, multiplierBps: 10_000 },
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
        { id: 's', name: 'Silver', target: 100, multiplierBps: 10_000 },
        { id: 'g', name: 'Gold', target: 500, multiplierBps: 15_000 },
      ],
    });
    assert.deepEqual(toInput({ ...toDraft(settings), mode: 'OWN_CODE' }, settings), {
      mode: 'OWN_CODE',
      rule: null,
      downgrade: 'NEVER',
      levels: [
        { id: 's', name: 'Silver', target: null, multiplierBps: 10_000 },
        { id: 'g', name: 'Gold', target: null, multiplierBps: 15_000 },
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
      'Moved up: 2.500.000 ₫ spent',
    );
    assert.equal(
      describeChange({ ...change, cause: 'SET_BY_OWNER', reason: 'VIP guest', rule: null }),
      'Set by hand: VIP guest',
    );
    const gold = { name: 'Gold', remaining: 1 };
    assert.equal(describeNext('PURCHASE_COUNT', gold), '1 more purchase for Gold');
    assert.equal(
      describeNext('POINTS_EARNED', { ...gold, remaining: 1350 }),
      '1.350 more points for Gold',
    );
    assert.equal(describeNext('MONEY_SPENT', null), 'Highest level');
  });

  it('reads extra points as typed: empty is none, 1x to 10x with up to two decimals (OCT-413)', () => {
    for (const [typed, bps] of [
      ['', 10_000],
      ['1', 10_000],
      ['1.5', 15_000],
      ['1,5', 15_000],
      [' 2x ', 20_000],
      ['1.25', 12_500],
      ['10', 100_000],
    ] as const)
      assert.equal(parseMultiplier(typed), bps, typed);
    for (const typed of ['0.5', '10.01', '11', '1.234', 'abc', '-2'])
      assert.equal(parseMultiplier(typed), null, typed);
    assert.equal(describeMultiplier(10_000), 'No extra points');
    assert.equal(describeMultiplier(15_000), '1.5x points');
  });

  it("shows a saved level's extra points, saves them, and refuses a wrong one (OCT-413)", () => {
    const draft = toDraft(settings);
    assert.deepEqual(
      draft.levels.map((level) => level.multiplier),
      ['', '1.5'],
    );
    draft.levels[0].multiplier = '1.2';
    assert.equal(isDirty(draft, settings), true);
    assert.deepEqual(
      toInput(draft, settings).levels.map((level) => level.multiplierBps),
      [12_000, 15_000],
    );
    draft.levels[0].multiplier = '20';
    assert.equal(
      draftErrors(draft).levels.s.multiplier,
      'Extra points go from 1x to 10x, such as 1.5.',
    );
    // A new level and a template's levels start with none.
    assert.equal(newLevel('Bronze', '10').multiplier, '');
  });

  it('says why a transaction got extra points (OCT-413)', () => {
    assert.equal(extraPointsLabel({}), null);
    assert.equal(extraPointsLabel({ multiplierBps: 10_000, level: null }), null);
    assert.equal(
      extraPointsLabel({ multiplierBps: 15_000, level: { name: 'Gold' } }),
      '1.5x · Gold',
    );
    assert.equal(
      extraPointsLabel({ multiplierBps: 25_000, campaignId: 'c', level: { name: 'Gold' } }),
      '2.5x · Gold + campaign',
    );
    assert.equal(extraPointsLabel({ multiplierBps: 20_000, campaignId: 'c' }), '2x · campaign');
  });

  it('keeps the campaign apart from the boost text, so it can be a link (W-10)', () => {
    assert.equal(extraPoints({ multiplierBps: 10_000, campaignId: 'c' }), null);
    assert.deepEqual(
      extraPoints({ multiplierBps: 25_000, campaignId: 'c', level: { name: 'Gold' } }),
      {
        text: '2.5x · Gold',
        campaignId: 'c',
      },
    );
    assert.deepEqual(extraPoints({ multiplierBps: 20_000, campaignId: 'c' }), {
      text: '2x',
      campaignId: 'c',
    });
    assert.deepEqual(extraPoints({ multiplierBps: 15_000, level: { name: 'Gold' } }), {
      text: '1.5x · Gold',
      campaignId: null,
    });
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

describe('saved over by someone else', () => {
  // The Owner's first save from Off: every level is new, so none has an id until Core answers.
  const draft = {
    mode: 'OCTAP' as const,
    rule: 'POINTS_EARNED' as const,
    downgrade: 'YEARLY' as const,
    levels: [newLevel('Silver', '5000', '1'), newLevel('Gold', '15000', '1.2')],
  };
  const saved: MembershipSettings = {
    ...settings,
    levels: [
      { id: 'lvl-1', name: 'Silver', target: 5000, multiplierBps: 10_000, customers: 0 },
      { id: 'lvl-2', name: 'Gold', target: 15_000, multiplierBps: 12_000, customers: 0 },
    ],
  };

  it("isn't said after the Owner's own first save, though Core gave the new levels ids", () => {
    assert.equal(isDirty(draft, saved), true);
    assert.equal(editsReplaced(draft, off, saved), false);
  });

  it('is said when what came back differs from the edits', () => {
    const other = { ...saved, levels: [{ ...saved.levels[0], target: 6000 }, saved.levels[1]] };
    assert.equal(editsReplaced(draft, off, other), true);
    assert.equal(editsReplaced(draft, off, { ...saved, downgrade: 'NEVER' }), true);
    assert.equal(editsReplaced(draft, off, off), true);
  });

  it("isn't said when there were no edits to lose", () => {
    assert.equal(editsReplaced(toDraft(settings), settings, saved), false);
  });
});
