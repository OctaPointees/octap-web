import { t } from '@octap/shared/i18n';
/**
 * How members get a voucher: the first question of the voucher form. Each answer brings its own
 * defaults and its own words. It is saved in the voucher's `metadata.useCase`, which stays off-chain
 * and can change. Plain functions with no React, so `node --test` can check them.
 */

export type UseCase = 'exchange' | 'gift' | 'giveaway';

export const USE_CASE_ORDER: UseCase[] = ['exchange', 'gift', 'giveaway'];

/** The form fields a use case fills in. Numbers stay strings, as in the form. */
export interface UseCaseDefaults {
  pointsCost: string;
  totalSupply: string;
  perMemberLimit: string;
  expiry: 'closes' | 'days';
  validForDays: string;
}

export interface UseCaseInfo {
  label: string;
  /** One line on the choice card. */
  summary: string;
  /** Shown under the choice once it is picked. */
  note: string;
  /** Who acts in the date window: "Members can get it from … until …". */
  window: string;
  /** Free vouchers never ask for points. */
  free: boolean;
  defaults: UseCaseDefaults;
}

export const USE_CASES: Record<UseCase, UseCaseInfo> = {
  exchange: {
    get label() {
      return t('rewards.useCase.exchangeForPoints');
    },
    get summary() {
      return t('rewards.useCase.membersSpendTheirPointsOnIt');
    },
    get note() {
      return t('rewards.useCase.membersSpendPointsForItIn');
    },
    get window() {
      return t('rewards.useCase.membersCanGetIt');
    },

    free: false,

    defaults: {
      pointsCost: '',
      totalSupply: '100',
      perMemberLimit: '1',
      expiry: 'days',
      validForDays: '30',
    },
  },
  gift: {
    get label() {
      return t('rewards.useCase.giftFromYou');
    },
    get summary() {
      return t('rewards.useCase.youSendItToAMember');
    },
    get note() {
      return t('rewards.useCase.youGiveItToMembersThey');
    },
    get window() {
      return t('rewards.useCase.youCanSendIt');
    },

    free: true,

    defaults: {
      pointsCost: '0',
      totalSupply: '',
      perMemberLimit: '1',
      expiry: 'days',
      validForDays: '14',
    },
  },
  giveaway: {
    get label() {
      return t('rewards.useCase.freeWhileStockLasts');
    },
    get summary() {
      return t('rewards.useCase.membersTakeItForFreeUntil');
    },
    get note() {
      return t('rewards.useCase.firstComeFirstServedUntilThe');
    },
    get window() {
      return t('rewards.useCase.membersCanTakeIt');
    },

    free: true,

    defaults: {
      pointsCost: '0',
      totalSupply: '100',
      perMemberLimit: '1',
      expiry: 'closes',
      validForDays: '',
    },
  },
};

/** What the fields hold before any use case is picked. */
const UNSET: UseCaseDefaults = {
  pointsCost: '',
  totalSupply: '',
  perMemberLimit: '1',
  expiry: 'closes',
  validForDays: '',
};

const isUseCase = (value: unknown): value is UseCase =>
  typeof value === 'string' && (USE_CASE_ORDER as string[]).includes(value);

/**
 * The use case of a stored voucher: the one saved with it, or, for vouchers made before the form
 * asked or through the API, a guess from its price and campaign.
 */
export function voucherUseCase(voucher: {
  metadata?: Record<string, unknown> | null;
  pointsCost: number;
  campaignId?: string | null;
}): UseCase {
  const saved = voucher.metadata?.useCase;
  if (isUseCase(saved)) return saved;
  if (voucher.pointsCost > 0) return 'exchange';
  return voucher.campaignId ? 'giveaway' : 'gift';
}

/**
 * Switches the form to another use case. A field takes the new default only while it still holds
 * the old one, so nothing the merchant typed is lost. Free use cases always cost 0 points.
 */
export function applyUseCase<D extends UseCaseDefaults & { useCase: UseCase | '' }>(
  draft: D,
  to: UseCase,
): D {
  const from = draft.useCase ? USE_CASES[draft.useCase].defaults : UNSET;
  const target = USE_CASES[to].defaults;
  const next = { ...draft, useCase: to };
  for (const key of Object.keys(target) as (keyof UseCaseDefaults)[]) {
    if (draft[key] === from[key] || draft[key] === '') (next[key] as string) = target[key];
  }
  if (USE_CASES[to].free) next.pointsCost = '0';
  else if (next.pointsCost === '0') next.pointsCost = '';
  return next;
}

/** Core refuses to issue a voucher with under 24 hours of use left, so the form checks first. */
export const MIN_USE_MS = 24 * 60 * 60 * 1000;

/** Whether a closing day leaves members less than a day to use the voucher. */
export function closesTooSoon(closesOn: string, now = Date.now()): boolean {
  if (!closesOn) return false;
  return new Date(`${closesOn}T23:59:59`).getTime() - now < MIN_USE_MS;
}

/**
 * What a price in points means in money, for the merchant:
 * - `worthVnd`: what the points take off an order, at the program's point value;
 * - `spendVnd`: what a member buys to earn them. A purchase earns
 *   `floor(₫ / pointValue) × earnBps / 10,000` points, so earning `points` takes
 *   `points × 10,000 / earnBps × pointValue` ₫;
 * - `returnRate`: the offer's money value over that spend, when the offer has a fixed value.
 * `worthVnd` is null until Core reports the point value, so the form leaves it out rather than guess.
 * The spend uses 1 ₫ per point until then, which is how Core earns for a program without one.
 */
export function pointsContext(input: {
  points: number;
  earnBps?: number | null;
  pointValueVnd?: number | null;
  offerVnd?: number | null;
}): { worthVnd: number | null; spendVnd: number | null; returnRate: number | null } {
  const { points, earnBps, pointValueVnd, offerVnd } = input;
  if (!(points > 0)) return { worthVnd: null, spendVnd: null, returnRate: null };
  const pointValue = pointValueVnd && pointValueVnd > 0 ? pointValueVnd : null;
  const worthVnd = pointValue ? points * pointValue : null;
  const spendVnd =
    earnBps && earnBps > 0 ? Math.round(((points * 10_000) / earnBps) * (pointValue ?? 1)) : null;
  const returnRate = spendVnd && offerVnd && offerVnd > 0 ? offerVnd / spendVnd : null;
  return { worthVnd, spendVnd, returnRate };
}
