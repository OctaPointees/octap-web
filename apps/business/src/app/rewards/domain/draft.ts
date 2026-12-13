import type {
  ConsoleRewardsCreateInput,
  ConsoleRewardsUpdateInput,
  VoucherDto,
} from '@octap/internal-sdk';
import { fmtNumber, fmtVnd } from '@/utils/format';
import {
  BENEFIT_SCHEMA,
  DISCOUNT_TYPES,
  KINDS,
  MAX_VALID_FOR_DAYS,
  type BenefitKind,
} from './kinds';
import { closesTooSoon, USE_CASES, voucherUseCase, type UseCase } from './useCase';
import { t } from '@octap/shared/i18n';
import { localDay } from '@octap/shared/utils';

/** A reward as Core returns it. */
export type Reward = VoucherDto;

/** The body that creates a draft. The form never sets a status: activating is its own step. */
export type RewardInput = Omit<ConsoleRewardsCreateInput, 'status'>;

/** The reward form's state. Numbers stay strings, so an input can be cleared while typing. */
export interface RewardDraft {
  /** How members get it; empty until the merchant picks one on a new voucher. */
  useCase: UseCase | '';
  kind: BenefitKind;
  title: string;
  code: string;
  description: string;
  pointsCost: string;
  /** The percent for PERCENT_OFF, the VND amount for AMOUNT_OFF. */
  value: string;
  maxDiscountVnd: string;
  minOrderVnd: string;
  item: string;
  buyQuantity: string;
  getQuantity: string;
  priceVnd: string;
  /** CUSTOM: the benefit in the merchant's own words. */
  benefit: string;
  appliesTo: string;
  /** Empty means unlimited. */
  totalSupply: string;
  /** Empty means no limit; used vouchers count, cancelled ones don't. One unless changed. */
  perMemberLimit: string;
  /** `YYYY-MM-DD`, as a date input gives it: when claims open. */
  startsOn: string;
  /** When claims close; also the latest any member's voucher can be used. */
  closesOn: string;
  /** `closes`: every voucher expires when claims close. `days`: each lasts `validForDays`. */
  expiry: 'closes' | 'days';
  validForDays: string;
}

export type DraftField = keyof RewardDraft;
export type DraftErrors = Partial<Record<DraftField | 'form', string>>;

export function emptyDraft(kind: BenefitKind = 'PERCENT_OFF'): RewardDraft {
  return {
    useCase: '',
    kind,
    title: '',
    code: '',
    description: '',
    pointsCost: '',
    value: '',
    maxDiscountVnd: '',
    minOrderVnd: '',
    item: '',
    buyQuantity: '1',
    getQuantity: '1',
    priceVnd: '',
    benefit: '',
    appliesTo: '',
    totalSupply: '',
    // One per member unless the merchant says otherwise: a free voucher with no limit lets the
    // merchant's system give the same member any number of them.
    perMemberLimit: '1',
    startsOn: '',
    closesOn: '',
    expiry: 'closes',
    validForDays: '',
  };
}

/** Common rewards to start from. Applying one keeps the points already typed. */
export const TEMPLATES: { id: string; label: string; draft: Partial<RewardDraft> }[] = [
  {
    id: 'b1g1',
    get label() {
      return t('rewards.draft.buy1Get1');
    },

    draft: { kind: 'BUY_X_GET_Y', buyQuantity: '1', getQuantity: '1' },
  },
  {
    id: 'percent',
    get label() {
      return t('rewards.draft.s20OffUpToValue', {
        value: fmtVnd(50000),
      });
    },

    draft: {
      kind: 'PERCENT_OFF',
      value: '20',
      maxDiscountVnd: '50000',
    },
  },
  {
    id: 'amount',
    get label() {
      return t('rewards.draft.valueOffFromValue2', {
        value: fmtVnd(30000),
        value2: fmtVnd(150000),
      });
    },

    draft: {
      kind: 'AMOUNT_OFF',
      value: '30000',
      minOrderVnd: '150000',
    },
  },
  {
    id: 'free-drink',
    get label() {
      return t('rewards.draft.freeDrink');
    },

    draft: {
      kind: 'FREE_ITEM',
      get item() {
        return t('rewards.draft.anyDrinkSizeM');
      },
    },
  },
  {
    id: 'delivery',
    get label() {
      return t('rewards.draft.freeDelivery');
    },

    draft: { kind: 'FREE_SHIPPING', maxDiscountVnd: '20000' },
  },
];

/** The fields that make up the offer: what a template replaces. Price, dates and stock stay. */
export const OFFER_FIELDS = [
  'kind',
  'title',
  'code',
  'description',
  'value',
  'maxDiscountVnd',
  'minOrderVnd',
  'item',
  'buyQuantity',
  'getQuantity',
  'priceVnd',
  'benefit',
  'appliesTo',
] as const satisfies readonly DraftField[];

/** The draft with its offer replaced by a template's, keeping how members get it and when. */
export function withTemplate(draft: RewardDraft, template: Partial<RewardDraft>): RewardDraft {
  const empty = emptyDraft();
  const next = { ...draft };
  for (const key of OFFER_FIELDS) (next[key] as string) = empty[key];
  return { ...next, ...template };
}

/** `Trà sữa trân châu!` gives `TRA-SUA-TRAN-CHAU`: a readable code the merchant can still edit. */
export function suggestCode(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}

/** A date input's day as the start or the end of that day in the browser's time zone. */
export function dayToIso(day: string, edge: 'start' | 'end'): string {
  return new Date(`${day}T${edge === 'start' ? '00:00:00' : '23:59:59'}`).toISOString();
}

function isoToDay(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "= 5.000.000 ₫" under a VND input, so 5000000 and 500000 are easy to tell apart. */
export function vndEcho(value: string): string | undefined {
  return /^\d+$/.test(value.trim()) ? `= ${fmtVnd(Number(value))}` : undefined;
}

const CODE_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const wholeNumber = (value: string) => /^\d+$/.test(value.trim());
const positiveWhole = (value: string) => wholeNumber(value) && Number(value) > 0;
const positiveAmount = (value: string) =>
  /^\d{1,10}(\.\d{1,2})?$/.test(value.trim()) && Number(value) > 0;

/**
 * Checks what can be checked before calling Core, and builds the create body. Core validates
 * everything again; its errors come back through `fieldOfCoreError`.
 */
export function toRewardInput(
  draft: RewardDraft,
  options: {
    /** The voucher's saved metadata, kept alongside the use case when a draft is saved again. */
    metadata?: Record<string, unknown> | null;
    /**
     * The voucher's saved dates, when it is edited. A day left as it was goes back exactly as saved,
     * even one that has passed, so Core keeps it; only a new or moved day must be today or later.
     */
    saved?: Pick<Reward, 'startsAt' | 'expiresAt'>;
    /**
     * How an opening day of today is sent: from the current minute (`now`, the form, which shows the
     * day again when the voucher is opened), or as no opening day (`empty`, the import). A draft opens
     * when it is activated anyway, so both mean the same; `empty` stays the same while the file is
     * reviewed and when the same file is sent again, so Core finds those rows unchanged.
     */
    today?: 'now' | 'empty';
    now?: number;
  } = {},
): {
  input?: RewardInput;
  errors: DraftErrors;
} {
  const errors: DraftErrors = {};
  const useCase = draft.useCase ? USE_CASES[draft.useCase] : undefined;
  if (!useCase) errors.useCase = t('rewards.draft.chooseHowMembersGetIt');
  const title = draft.title.trim();
  const code = draft.code.trim();
  const text = (key: DraftField) => String(draft[key]).trim();

  if (!title) errors.title = t('rewards.draft.enterATitle');
  else if (title.length > 200) errors.title = t('rewards.draft.atMost200Characters');
  if (!CODE_PATTERN.test(code)) errors.code = t('rewards.draft.lettersNumbersAndOnlyAtMost');
  if (useCase && !useCase.free && !positiveWhole(draft.pointsCost))
    errors.pointsCost = t('rewards.draft.wholePointsAtLeast1');
  else if (!wholeNumber(draft.pointsCost))
    errors.pointsCost = t('rewards.draft.enterWholePoints0ForFree');
  if (draft.useCase === 'giveaway' && !text('totalSupply'))
    errors.totalSupply = t('rewards.draft.aGiveawayNeedsAStockIt');
  if (text('totalSupply') && !positiveWhole(draft.totalSupply))
    errors.totalSupply = t('rewards.draft.aPositiveWholeNumberOrEmpty');
  if (text('perMemberLimit') && !positiveWhole(draft.perMemberLimit))
    errors.perMemberLimit = t('rewards.draft.aPositiveWholeNumberOrEmpty2');
  if (
    draft.expiry === 'days' &&
    !(positiveWhole(draft.validForDays) && Number(draft.validForDays) <= MAX_VALID_FOR_DAYS)
  )
    errors.validForDays = t('rewards.draft.wholeDaysFrom1ToMax', {
      MAX_VALID_FOR_DAYS: fmtNumber(MAX_VALID_FOR_DAYS),
    });
  for (const key of ['startsOn', 'closesOn'] as const)
    if (draft[key] && !DATE_PATTERN.test(draft[key])) errors[key] = t('rewards.draft.pickADate');
  const now = options.now ?? Date.now();
  const savedStart = options.saved?.startsAt;
  const keepsStart = !!savedStart && draft.startsOn === isoToDay(savedStart);
  if (DATE_PATTERN.test(draft.startsOn) && !keepsStart && draft.startsOn < localDay(now))
    errors.startsOn = t('rewards.draft.todayOrLater');
  if (draft.startsOn && draft.closesOn && draft.startsOn > draft.closesOn)
    errors.closesOn = t('rewards.draft.onOrAfterTheOpeningDate');
  else if (DATE_PATTERN.test(draft.closesOn) && closesTooSoon(draft.closesOn, now))
    errors.closesOn = t('rewards.draft.membersNeedAtLeast24Hours');
  const optionalVnd = (key: 'maxDiscountVnd' | 'minOrderVnd' | 'priceVnd') => {
    if (text(key) && !wholeNumber(draft[key])) errors[key] = t('rewards.draft.enterAnAmountInVnd');
  };

  // Everything here is published on-chain on activation, in the `octap.benefit.v1` shape.
  const terms: Record<string, unknown> = { schema: BENEFIT_SCHEMA, kind: draft.kind };
  const setNumber = (key: string, value: string) => {
    if (value.trim()) terms[key] = Number(value);
  };
  optionalVnd('minOrderVnd');
  setNumber('minOrderVnd', draft.minOrderVnd);
  if (text('appliesTo')) terms.appliesTo = text('appliesTo');

  let discountValue: string | undefined;
  switch (draft.kind) {
    case 'PERCENT_OFF':
      if (!positiveAmount(draft.value) || Number(draft.value) > 100)
        errors.value = t('rewards.draft.aPercentageAbove0AtMost');
      optionalVnd('maxDiscountVnd');
      setNumber('maxDiscountVnd', draft.maxDiscountVnd);
      discountValue = text('value');
      break;
    case 'AMOUNT_OFF':
      if (!positiveAmount(draft.value)) errors.value = t('rewards.draft.enterAnAmountInVnd');
      discountValue = text('value');
      break;
    case 'FREE_ITEM':
      if (!text('item')) errors.item = t('rewards.draft.sayWhichItemIsFree');
      terms.item = text('item');
      break;
    case 'BUY_X_GET_Y':
      if (!positiveWhole(draft.buyQuantity)) errors.buyQuantity = t('rewards.draft.atLeast1');
      if (!positiveWhole(draft.getQuantity)) errors.getQuantity = t('rewards.draft.atLeast1');
      if (!text('item')) errors.item = t('rewards.draft.sayWhichItemItAppliesTo');
      terms.buyQuantity = Number(draft.buyQuantity);
      terms.getQuantity = Number(draft.getQuantity);
      terms.item = text('item');
      break;
    case 'FREE_SHIPPING':
      optionalVnd('maxDiscountVnd');
      setNumber('maxDiscountVnd', draft.maxDiscountVnd);
      break;
    case 'FIXED_PRICE':
      if (!text('priceVnd')) errors.priceVnd = t('rewards.draft.enterTheSpecialPrice');
      optionalVnd('priceVnd');
      if (!text('item')) errors.item = t('rewards.draft.sayWhatThePriceIsFor');
      setNumber('priceVnd', draft.priceVnd);
      terms.item = text('item');
      break;
    case 'CUSTOM':
      if (!text('benefit')) errors.benefit = t('rewards.draft.describeWhatTheMemberGets');
      terms.benefit = text('benefit');
      break;
  }
  if (Object.keys(errors).length) return { errors };

  const discountType = DISCOUNT_TYPES[draft.kind as keyof typeof DISCOUNT_TYPES];
  return {
    errors,
    input: {
      code,
      title,
      ...(text('description') && { description: text('description') }),
      pointsCost: useCase?.free ? 0 : Number(draft.pointsCost),
      ...(discountType && { discountType }),
      ...(discountValue && { discountValue }),
      terms,
      totalSupply: text('totalSupply') ? Number(draft.totalSupply) : null,
      perMemberLimit: text('perMemberLimit') ? Number(draft.perMemberLimit) : null,
      startsAt: !draft.startsOn
        ? null
        : keepsStart
          ? savedStart
          : // Today opens now (to the minute, so the plan preview's input stays the same while it
            // is shown): its midnight has passed, and Core refuses a start in the past.
            draft.startsOn === localDay(now)
            ? options.today === 'empty'
              ? null
              : new Date(now - (now % 60_000)).toISOString()
            : dayToIso(draft.startsOn, 'start'),
      expiresAt: !draft.closesOn
        ? null
        : options.saved?.expiresAt && draft.closesOn === isoToDay(options.saved.expiresAt)
          ? options.saved.expiresAt
          : dayToIso(draft.closesOn, 'end'),
      validForDays: draft.expiry === 'days' ? Number(draft.validForDays) : null,
      // Core replaces metadata as a whole, so the rest of it goes back too.
      metadata: { ...options.metadata, useCase: draft.useCase },
    },
  };
}

/**
 * The voucher as the plan preview reads it. A saved opening day that has passed is sent as none:
 * for the plan both open now, and Core's preview refuses a start in the past as it would on a new
 * voucher.
 */
export function planInput(
  input: RewardInput | undefined,
  now = Date.now(),
): RewardInput | undefined {
  return input?.startsAt && Date.parse(input.startsAt) < now ? { ...input, startsAt: null } : input;
}

/**
 * The PATCH that saves an edited draft. Clearing a field means sending it empty: a blank
 * description and a `null` discount value (when a draft moves from percent off to a free item).
 */
export function toRewardPatch(input: RewardInput): ConsoleRewardsUpdateInput {
  return {
    ...input,
    description: input.description ?? '',
    // The spec types discountValue as a string only; Core accepts null to clear it.
    discountValue: (input.discountValue ?? null) as string | undefined,
  };
}

/** The kind of a stored reward: from its `terms`, or failing that its `discountType`. */
export function kindOf(reward: Pick<Reward, 'terms' | 'discountType'>): BenefitKind {
  const kind = reward.terms?.kind;
  if (typeof kind === 'string' && kind in KINDS) return kind as BenefitKind;
  const stored = Object.entries(DISCOUNT_TYPES).find(([, type]) => type === reward.discountType);
  return (stored?.[0] as BenefitKind | undefined) ?? 'CUSTOM';
}

/** A stored reward back as form state, to edit, view or duplicate it. */
export function fromReward(reward: Reward): RewardDraft {
  const terms = reward.terms ?? {};
  const text = (key: string) =>
    terms[key] === undefined || terms[key] === null ? '' : String(terms[key]);
  return {
    ...emptyDraft(kindOf(reward)),
    useCase: voucherUseCase(reward),
    title: reward.title,
    code: reward.code,
    description: reward.description ?? '',
    pointsCost: String(reward.pointsCost),
    value: reward.discountValue ? String(Number(reward.discountValue)) : '',
    maxDiscountVnd: text('maxDiscountVnd'),
    minOrderVnd: text('minOrderVnd'),
    item: text('item'),
    buyQuantity: text('buyQuantity') || '1',
    getQuantity: text('getQuantity') || '1',
    priceVnd: text('priceVnd'),
    benefit: text('benefit'),
    appliesTo: text('appliesTo'),
    totalSupply: reward.totalSupply == null ? '' : String(reward.totalSupply),
    perMemberLimit: reward.perMemberLimit == null ? '' : String(reward.perMemberLimit),
    startsOn: isoToDay(reward.startsAt),
    closesOn: isoToDay(reward.expiresAt),
    expiry: reward.validForDays ? 'days' : 'closes',
    validForDays: reward.validForDays ? String(reward.validForDays) : '',
  };
}

/** A copy of a reward to start a new one from: its offer and rules, without its dates. */
export function duplicateOf(reward: Reward): RewardDraft {
  const copy = fromReward(reward);
  return { ...copy, code: `${copy.code.slice(0, 76)}-2`, startsOn: '', closesOn: '' };
}
