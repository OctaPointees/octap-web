import type {
  ConsoleMembershipMembershipSettingsResponse,
  ConsoleMembershipUpdateMembershipInput,
  MembershipDowngrade,
  MembershipLevelChangeDto,
  MembershipMode,
  MembershipRule,
  MembershipTemplateDto,
} from '@octap/internal-sdk';
import { fmt, t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

export type MembershipSettings = ConsoleMembershipMembershipSettingsResponse;
export type MembershipInput = ConsoleMembershipUpdateMembershipInput;

/** Core's limits (`@octap/contracts`). */
export const MAX_LEVELS = 20;
export const MAX_LEVEL_NAME_LENGTH = 60;
export const MAX_REASON_LENGTH = 500;
/** A level's extra points, in basis points: 10000 is 1x (none), at most 100000 (10x). */
export const BASE_MULTIPLIER_BPS = 10_000;
export const MAX_MULTIPLIER_BPS = 100_000;

export const MODES: { value: MembershipMode; label: string; description: string }[] = [
  {
    value: 'OFF',
    get label() {
      return t('membership.levels.off');
    },
    get description() {
      return t('membership.levels.membersHaveNoLevels');
    },
  },
  {
    value: 'OCTAP',
    get label() {
      return t('membership.levels.octapRunsTheLevels');
    },
    get description() {
      return t('membership.levels.youSetTheLevelsAndThe');
    },
  },
  {
    value: 'OWN_CODE',
    get label() {
      return t('membership.levels.yourOwnCode');
    },
    get description() {
      return t('membership.levels.yourServerDecidesEachMembersLevel');
    },
  },
];

export const RULES: Record<MembershipRule, { label: string; description: string; unit: string }> = {
  POINTS_EARNED: {
    get label() {
      return t('membership.levels.pointsEarned');
    },
    get description() {
      return t('membership.levels.membersMoveUpAsTheyEarn');
    },

    get unit() {
      return t('membership.levels.unitPoints');
    },
  },
  MONEY_SPENT: {
    get label() {
      return t('membership.levels.moneySpent');
    },
    get description() {
      return t('membership.levels.membersMoveUpAsTheySpend');
    },

    unit: '₫',
  },
  PURCHASE_COUNT: {
    get label() {
      return t('membership.levels.numberOfPurchases');
    },
    get description() {
      return t('membership.levels.membersMoveUpWithEachPurchase');
    },

    get unit() {
      return t('membership.levels.unitPurchases');
    },
  },
  MANUAL: {
    get label() {
      return t('membership.levels.byHand');
    },
    get description() {
      return t('membership.levels.nothingMovesByItselfYouChoose');
    },

    unit: '',
  },
};

export const DOWNGRADES: { value: MembershipDowngrade; label: string; description: string }[] = [
  {
    value: 'NEVER',
    get label() {
      return t('membership.levels.never');
    },
    get description() {
      return t('membership.levels.everyPurchaseCountsAndMembersKeep');
    },
  },
  {
    value: 'YEARLY',
    get label() {
      return t('membership.levels.every12Months');
    },
    get description() {
      return t('membership.levels.purchasesFromTheLast12Months');
    },
  },
];

/** Shown on the Levels page while the license lacks `membership.levels`, before anything is tried. */
export const PLAN_LACKS_LEVELS_NOTICE = () =>
  t('membership.levels.yourPlanDoesntIncludeMembershipLevels');

/** What a plan without membership levels shows. The levels stay readable. */
export const PLAN_LACKS_LEVELS = () =>
  t('membership.levels.yourPlanDoesntIncludeMembershipLevels2');

/** Whether Core refused because the license doesn't include membership levels (402). */
export function planLacksLevels(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { status, body } = error as { status?: unknown; body?: unknown };
  return (
    status === 402 &&
    !!body &&
    typeof body === 'object' &&
    (body as { code?: unknown }).code === 'LICENSE_FEATURE_NOT_INCLUDED'
  );
}

export const isCounting = (rule: MembershipRule | null): boolean =>
  rule !== null && rule !== 'MANUAL';

/** A level as typed. `key` follows the row while it is edited; `id` is set once Core knows it. */
export interface LevelDraft {
  key: string;
  id?: string;
  name: string;
  target: string;
  /** Extra points as typed, such as "1.5". Empty means none (1x). */
  multiplier: string;
}

export interface MembershipDraft {
  mode: MembershipMode;
  rule: MembershipRule | null;
  downgrade: MembershipDowngrade;
  levels: LevelDraft[];
}

let nextKey = 0;
export const newLevel = (name = '', target = '', multiplier = ''): LevelDraft => ({
  key: `new-${(nextKey += 1)}`,
  name,
  target,
  multiplier,
});

/** A multiplier as the form shows it: 15000 is "1.5", and 1x (no extra points) is empty. */
export const multiplierText = (bps: number): string =>
  bps === BASE_MULTIPLIER_BPS ? '' : String(bps / BASE_MULTIPLIER_BPS);

/** "1.5" or "1.5x" as basis points, 1x to 10x with at most two decimals. Empty is 1x. Else `null`. */
export function parseMultiplier(text: string): number | null {
  const typed = text.trim().replace(/[x×]$/i, '').trim().replace(',', '.');
  if (!typed) return BASE_MULTIPLIER_BPS;
  if (!/^\d+(\.\d{1,2})?$/.test(typed)) return null;
  const bps = Math.round(Number(typed) * BASE_MULTIPLIER_BPS);
  return bps >= BASE_MULTIPLIER_BPS && bps <= MAX_MULTIPLIER_BPS ? bps : null;
}

/** "1.5x points", or "No extra points" at 1x. */
export const describeMultiplier = (bps: number): string =>
  bps <= BASE_MULTIPLIER_BPS
    ? t('membership.levels.noExtraPoints')
    : t('membership.levels.xPoints', { x: bps / BASE_MULTIPLIER_BPS });

export const toDraft = (settings: MembershipSettings): MembershipDraft => ({
  mode: settings.mode,
  rule: settings.rule,
  downgrade: settings.downgrade,
  levels: settings.levels.map((level) => ({
    key: level.id,
    id: level.id,
    name: level.name,
    target: level.target === null ? '' : String(level.target),
    multiplier: multiplierText(level.multiplierBps),
  })),
});

/**
 * A template copied into the draft. A level that already exists under the same name stays the same
 * level, so its customers keep it; the others are removed, and the review asks about their customers.
 */
export function applyTemplate(
  draft: MembershipDraft,
  template: MembershipTemplateDto,
  settings: MembershipSettings,
): MembershipDraft {
  return {
    ...draft,
    rule: template.rule,
    downgrade: template.downgrade,
    levels: template.levels.map(({ name, target, multiplierBps }) => {
      const existing = settings.levels.find(
        (level) => level.name.toLowerCase() === name.toLowerCase(),
      );
      const text = target === null ? '' : String(target);
      const multiplier = multiplierText(multiplierBps);
      return existing
        ? { key: existing.id, id: existing.id, name, target: text, multiplier }
        : newLevel(name, text, multiplier);
    }),
  };
}

/** The level one place lower (`-1`) or higher (`1`) in the list. */
export function movedLevel(levels: LevelDraft[], index: number, by: -1 | 1): LevelDraft[] {
  const to = index + by;
  if (to < 0 || to >= levels.length) return levels;
  const next = [...levels];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** Plain digits, or digits in groups of three (`2.000.000`, `2,000,000`, `2 000 000`); else `null`. */
export function parseTarget(text: string): number | null {
  const typed = text.trim();
  if (!/^(\d+|\d{1,3}([., ]\d{3})+)$/.test(typed)) return null;
  const value = Number(typed.replace(/[., ]/g, ''));
  return Number.isSafeInteger(value) ? value : null;
}

export interface DraftErrors {
  form?: string;
  levels: Record<string, { name?: string; target?: string; multiplier?: string }>;
}

/** What stops the draft from being saved. The same checks Core makes, in the order of the form. */
export function draftErrors(draft: MembershipDraft): DraftErrors {
  const errors: DraftErrors = { levels: {} };
  // Nothing but the mode changes while levels are off.
  if (draft.mode === 'OFF') return errors;
  if (draft.mode === 'OCTAP' && draft.rule === null)
    errors.form = t('membership.levels.pickHowMembersMoveUp');
  else if (draft.mode === 'OCTAP' && draft.levels.length === 0)
    errors.form = t('membership.levels.addAtLeastOneLevel');
  else if (draft.levels.length > MAX_LEVELS)
    errors.form = t('membership.levels.keepAtMostMaxLevelsLevels', {
      MAX_LEVELS: MAX_LEVELS,
    });

  const counting = draft.mode === 'OCTAP' && isCounting(draft.rule);
  const names = new Set<string>();
  let below: { name: string; target: number } | null = null;
  for (const level of draft.levels) {
    const problems: { name?: string; target?: string; multiplier?: string } = {};
    const name = level.name.trim();
    if (!name) problems.name = t('membership.levels.giveThisLevelAName');
    else if (name.length > MAX_LEVEL_NAME_LENGTH)
      problems.name = t('membership.levels.useAtMostMaxLevelName', {
        MAX_LEVEL_NAME_LENGTH: MAX_LEVEL_NAME_LENGTH,
      });
    else if (names.has(name.toLowerCase()))
      problems.name = t('membership.levels.anotherLevelHasThisName');
    names.add(name.toLowerCase());

    if (counting) {
      const target = parseTarget(level.target);
      if (!level.target.trim()) problems.target = t('membership.levels.addATarget');
      else if (target === null) problems.target = t('membership.levels.useAWholeNumber0Or');
      else {
        if (below && target <= below.target)
          problems.target = t('membership.levels.mustBeMoreThanValueValue2', {
            value: below.name || t('membership.levels.theLevelBelow'),
            value2: fmt.number(below.target),
          });
        below = { name, target };
      }
    }
    if (parseMultiplier(level.multiplier) === null)
      problems.multiplier = t('membership.levels.extraPointsGoFrom1xTo');
    if (problems.name || problems.target || problems.multiplier)
      errors.levels[level.key] = problems;
  }
  return errors;
}

export const hasErrors = (errors: DraftErrors): boolean =>
  !!errors.form || Object.keys(errors.levels).length > 0;

/** Where the customers of each removed level go: a kept level's id, or `null` for no level. */
export type Moves = Record<string, string | null | undefined>;

/** Levels Core has that the draft no longer does. While levels are off they all stay. */
export function removedLevels(draft: MembershipDraft, settings: MembershipSettings) {
  if (draft.mode === 'OFF') return [];
  return settings.levels.filter((level) => !draft.levels.some((kept) => kept.id === level.id));
}

/** The request for a draft without errors. */
export function toInput(
  draft: MembershipDraft,
  settings: MembershipSettings,
  moves: Moves = {},
): MembershipInput {
  if (draft.mode === 'OFF')
    return {
      mode: 'OFF',
      rule: settings.rule,
      downgrade: settings.downgrade,
      levels: settings.levels.map(({ id, name, target, multiplierBps }) => ({
        id,
        name,
        target,
        multiplierBps,
      })),
    };
  // With your own code OctaP counts nothing, so there is no rule and no targets.
  const rule = draft.mode === 'OWN_CODE' ? null : draft.rule;
  return {
    mode: draft.mode,
    rule,
    downgrade: draft.mode === 'OWN_CODE' || rule === 'MANUAL' ? 'NEVER' : draft.downgrade,
    levels: draft.levels.map((level) => ({
      ...(level.id ? { id: level.id } : {}),
      name: level.name.trim(),
      target: isCounting(rule) ? parseTarget(level.target) : null,
      multiplierBps: parseMultiplier(level.multiplier) ?? BASE_MULTIPLIER_BPS,
    })),
    removed: removedLevels(draft, settings).map((level) => ({
      levelId: level.id,
      ...(moves[level.id] === undefined ? {} : { moveToLevelId: moves[level.id] }),
    })),
  };
}

/** Whether two settings are the same, apart from how many customers hold each level. */
export const sameSettings = (a: MembershipSettings, b: MembershipSettings): boolean =>
  JSON.stringify(toInput(toDraft(a), a)) === JSON.stringify(toInput(toDraft(b), b));

/** Whether the draft differs from what Core has. A draft with errors counts as changed. */
export function isDirty(draft: MembershipDraft, settings: MembershipSettings): boolean {
  if (draft.mode !== settings.mode) return true;
  if (draft.mode === 'OFF') return false;
  if (hasErrors(draftErrors(draft))) return true;
  return (
    JSON.stringify(toInput(draft, settings)) !==
    JSON.stringify(toInput(toDraft(settings), settings))
  );
}

/**
 * What saving would leave in place: the mode, rule, downgrade and levels in order, without level
 * ids or the removals worked out from them.
 */
const content = ({ mode, rule, downgrade, levels }: MembershipInput) =>
  JSON.stringify({
    mode,
    rule,
    downgrade,
    levels: levels.map(({ name, target, multiplierBps }) => ({ name, target, multiplierBps })),
  });

/**
 * Whether new settings replaced edits in `draft`: it had changes from `base` that `incoming` doesn't
 * hold. Compared without ids, because the levels a save creates only get theirs from Core, so the
 * Owner's own first save would otherwise read as someone else's change.
 */
export function editsReplaced(
  draft: MembershipDraft,
  base: MembershipSettings,
  incoming: MembershipSettings,
): boolean {
  if (!isDirty(draft, base)) return false;
  if (draft.mode !== incoming.mode) return true;
  if (draft.mode === 'OFF') return false;
  if (hasErrors(draftErrors(draft))) return true;
  return content(toInput(draft, incoming)) !== content(toInput(toDraft(incoming), incoming));
}

const CAUSES: Record<MembershipLevelChangeDto['cause'], string> = {
  get MOVED_UP() {
    return t('membership.levels.movedUp');
  },
  get MOVED_DOWN() {
    return t('membership.levels.movedDown');
  },
  get SET_BY_OWNER() {
    return t('membership.levels.setByHand');
  },
  get SET_BY_SERVER() {
    return t('membership.levels.setByYourServer');
  },
  get MANUAL_REMOVED() {
    return t('membership.levels.handedBackToTheRules');
  },
  get LEVEL_REMOVED() {
    return t('membership.levels.levelRemoved');
  },
};

const amount = (rule: MembershipRule, value: number) =>
  rule === 'MONEY_SPENT'
    ? t('membership.levels.amountSpent', { n: fmt.number(value) })
    : rule === 'POINTS_EARNED'
      ? t('membership.levels.amountPointsEarned', { count: value, n: fmt.number(value) })
      : countOf(value, 'purchase');

/** One line on why a customer's level changed. */
export function describeChange(change: MembershipLevelChangeDto): string {
  const cause = CAUSES[change.cause];
  if (change.rule)
    return change.rule.reversedTransactionId
      ? t('membership.levels.causeAfterRefund', {
          cause,
          amount: amount(change.rule.rule, change.rule.total),
        })
      : `${cause}: ${amount(change.rule.rule, change.rule.total)}`;
  return change.reason ? `${cause}: ${change.reason}` : cause;
}

/** How far a customer is from the next level, such as "350 more points for Gold". */
export function describeNext(
  rule: MembershipRule,
  next: { name: string; remaining: number } | null,
): string {
  if (!next) return t('membership.levels.highestLevel');
  const left = fmt.number(next.remaining);
  if (rule === 'MONEY_SPENT')
    return t('membership.levels.leftMoreForName', {
      left: left,
      name: next.name,
    });
  if (rule === 'PURCHASE_COUNT')
    return t('membership.levels.morePurchasesFor', {
      count: next.remaining,
      left,
      name: next.name,
    });
  return t('membership.levels.morePointsFor', { count: next.remaining, left, name: next.name });
}
