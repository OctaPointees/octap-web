import type { AssistantConfirmation } from '../data/conversation';
import { dateFormat, numberFormat, t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

/**
 * What a confirmation card shows (OCT-422): a title for the change and its fields, read from the request
 * Confirm will send (`card.body`, as Core stored it), so the card always shows exactly what will be made.
 * No runtime imports, so `node --test` can check it.
 */

const money = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});
const count = () => numberFormat();
const when = () =>
  dateFormat({
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const ACTIONS: { pattern: RegExp; method: string; title: string }[] = [
  {
    method: 'POST',
    pattern: /\/vouchers$/,
    get title() {
      return t('assistant.confirmationView.createADraftVoucher');
    },
  },
  {
    method: 'POST',
    pattern: /\/vouchers\/[^/]+\/submit$/,
    get title() {
      return t('assistant.confirmationView.submitAVoucherForApproval');
    },
  },
  {
    method: 'POST',
    pattern: /\/vouchers\/[^/]+\/withdraw$/,
    get title() {
      return t('assistant.confirmationView.withdrawAVoucherToDraft');
    },
  },
  {
    method: 'POST',
    pattern: /\/vouchers\/[^/]+\/approve$/,
    get title() {
      return t('assistant.confirmationView.approveAVoucher');
    },
  },
  {
    method: 'POST',
    pattern: /\/vouchers\/[^/]+\/reject$/,
    get title() {
      return t('assistant.confirmationView.rejectAVoucher');
    },
  },
  {
    method: 'POST',
    pattern: /\/voucher-batches$/,
    get title() {
      return t('assistant.confirmationView.importVouchers');
    },
  },
  {
    method: 'POST',
    pattern: /\/campaigns$/,
    get title() {
      return t('assistant.confirmationView.createACampaign');
    },
  },
  {
    method: 'POST',
    pattern: /\/campaigns\/[^/]+\/(activate|pause|resume|end|archive)$/,
    title: '',
  },
];

const STATUS_TITLES: Record<string, string> = {
  get ACTIVE() {
    return t('assistant.confirmationView.activateAVoucher');
  },
  get PAUSED() {
    return t('assistant.confirmationView.pauseAVoucher');
  },
};

/** The change in a few words, from what Confirm sends; Core's summary's opening words otherwise. */
export function changeTitle(card: AssistantConfirmation): string {
  const path = card.path.replace(/^\/v1\/console\/organizations\/[^/]+/, '');
  if (card.method === 'PATCH' && /^\/vouchers\/[^/]+$/.test(path)) {
    const status =
      typeof card.body.status === 'string' ? STATUS_TITLES[card.body.status] : undefined;
    return status ?? t('assistant.confirmationView.changeAVoucher');
  }
  for (const action of ACTIONS) {
    if (action.method !== card.method) continue;
    const match = action.pattern.exec(path);
    if (!match) continue;
    if (action.title) return action.title;
    return t(`assistant.confirmationView.campaignVerb.${match[1]}`);
  }
  const opening = card.summary.split(/[:.;]/)[0].trim();
  return opening.length > 0 && opening.length <= 60
    ? opening
    : t('assistant.confirmationView.makeThisChange');
}

export interface ChangeRow {
  label: string;
  value: string;
}

const LABELS: Record<string, string> = {
  get code() {
    return t('assistant.confirmationView.code');
  },
  get title() {
    return t('assistant.confirmationView.title');
  },
  get name() {
    return t('assistant.confirmationView.name');
  },
  get description() {
    return t('assistant.confirmationView.description');
  },
  get pointsCost() {
    return t('assistant.confirmationView.pointsToClaim');
  },
  get totalSupply() {
    return t('assistant.confirmationView.quantity');
  },
  get perMemberLimit() {
    return t('assistant.confirmationView.perMember');
  },
  get startsAt() {
    return t('assistant.confirmationView.opens');
  },
  get expiresAt() {
    return t('assistant.confirmationView.claimsClose');
  },
  get endsAt() {
    return t('assistant.confirmationView.ends');
  },
  get validForDays() {
    return t('assistant.confirmationView.usableFor');
  },
  get multiplierBps() {
    return t('assistant.confirmationView.pointsMultiplier');
  },
  get campaignId() {
    return t('assistant.confirmationView.campaign');
  },
};

/** Fields shown in this order; anything else follows, in the body's order. */
const ORDER = [
  'code',
  'title',
  'name',
  'discount',
  'pointsCost',
  'totalSupply',
  'perMemberLimit',
  'multiplierBps',
  'startsAt',
  'expiresAt',
  'endsAt',
  'validForDays',
  'description',
  'campaignId',
];

function discountOf(body: Record<string, unknown>): string | null {
  const value = Number(body.discountValue);
  switch (body.discountType) {
    case 'FIXED_AMOUNT':
      return Number.isFinite(value)
        ? t('common.offer.amountOff', { value: money.format(value) })
        : null;
    case 'PERCENTAGE':
      return Number.isFinite(value) ? t('common.offer.percentOff', { value }) : null;
    case 'FREE_ITEM':
      return t('assistant.confirmationView.aFreeItem');
    default:
      return null;
  }
}

function valueOf(key: string, value: unknown): string | null {
  if (value === null || value === undefined || value === '') {
    // An unset limit reads as no limit; anything else unset is left out.
    if (key === 'totalSupply') return t('assistant.confirmationView.unlimited');
    return null;
  }
  switch (key) {
    case 'pointsCost':
      return Number(value) === 0 ? t('common.offer.free') : countOf(Number(value), 'point');
    case 'totalSupply':
      return count().format(Number(value));
    case 'perMemberLimit':
      return t('assistant.confirmationView.valuePerMember', {
        value: count().format(Number(value)),
      });
    case 'validForDays':
      return t('assistant.confirmationView.valueDaysAfterClaiming', {
        value: count().format(Number(value)),
      });
    case 'multiplierBps':
      return `×${Number(value) / 10_000}`;
    case 'startsAt':
    case 'expiresAt':
    case 'endsAt': {
      const time = Date.parse(String(value));
      return Number.isNaN(time) ? String(value) : when().format(time);
    }
    default:
      return typeof value === 'object' ? null : String(value);
  }
}

/**
 * The offer a voucher's terms make (`octap.benefit.v1`, as the voucher form and the MCP write tools build
 * them), in the words of the form's `describeBenefit`: "Free delivery, up to 20.000 ₫, orders from
 * 100.000 ₫". These terms go on-chain when the voucher is activated, so the card shows them all. `null`
 * for a body without such terms.
 */
function offerOf(body: Record<string, unknown>): string | null {
  const terms = body.terms as Record<string, unknown> | null | undefined;
  if (!terms || typeof terms !== 'object' || terms.schema !== 'octap.benefit.v1') return null;
  const text = (key: string) => (typeof terms[key] === 'string' ? (terms[key] as string) : '');
  // `null` is no value (Number(null) would read as 0 ₫).
  const vnd = (key: string) =>
    terms[key] != null && Number.isFinite(Number(terms[key]))
      ? money.format(Number(terms[key]))
      : '';
  const value = Number(body.discountValue);
  const known = body.discountValue != null && Number.isFinite(value);
  // A change to other offer fields (a minimum order) leaves the voucher's amount as it is: say so.
  const kept = body.discountValue === undefined;
  const parts: string[] = [];
  switch (terms.kind) {
    case 'PERCENT_OFF':
      parts.push(
        known
          ? t('common.offer.percentOff', { value })
          : kept
            ? t('assistant.confirmationView.samePercentOff')
            : t('assistant.confirmationView.percentOff'),
      );
      if (vnd('maxDiscountVnd'))
        parts.push(
          t('assistant.confirmationView.upToValue', {
            value: vnd('maxDiscountVnd'),
          }),
        );
      break;
    case 'AMOUNT_OFF':
      parts.push(
        known
          ? t('common.offer.amountOff', { value: money.format(value) })
          : kept
            ? t('assistant.confirmationView.sameAmountOff')
            : t('assistant.confirmationView.amountOff'),
      );
      break;
    case 'FREE_ITEM':
      parts.push(
        t('assistant.confirmationView.freeValue', {
          value: text('item') || 'item',
        }),
      );
      break;
    case 'BUY_X_GET_Y':
      parts.push(
        t('assistant.confirmationView.buyValueGetValue2FreeValue3', {
          value: String(terms.buyQuantity ?? 1),
          value2: String(terms.getQuantity ?? 1),
          value3: text('item') ? `: ${text('item')}` : '',
        }),
      );
      break;
    case 'FREE_SHIPPING':
      parts.push(t('assistant.confirmationView.freeDelivery'));
      if (vnd('maxDiscountVnd'))
        parts.push(
          t('assistant.confirmationView.upToValue', {
            value: vnd('maxDiscountVnd'),
          }),
        );
      break;
    case 'FIXED_PRICE':
      parts.push(
        t('assistant.confirmationView.itemForPrice', {
          item: text('item') || t('assistant.confirmationView.specialOffer'),
          price: vnd('priceVnd') || '…',
        }),
      );
      break;
    case 'CUSTOM':
      parts.push(text('benefit') || t('assistant.confirmationView.customVoucher'));
      break;
    default:
      return null;
  }
  if (vnd('minOrderVnd'))
    parts.push(
      t('assistant.confirmationView.ordersFromValue', {
        value: vnd('minOrderVnd'),
      }),
    );
  return parts.join(', ');
}

/** Fields Core needs and a person doesn't: the version guard, what the user saw, an approval's id. */
const INTERNAL = new Set(['expectedUpdatedAt', 'seen', 'approvalRequestId', 'idempotencyKey']);

const humanize = (key: string) =>
  key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (first) => first.toUpperCase());

/** A batch of vouchers (`import_vouchers`): how many, and their codes, kept short. */
function batchRows(body: Record<string, unknown>): ChangeRow[] | null {
  if (!Array.isArray(body.items)) return null;
  const items = body.items.filter(
    (item): item is Record<string, unknown> => !!item && typeof item === 'object',
  );
  const codes = items
    .map((item) => item.code)
    .filter((code): code is string => typeof code === 'string');
  const rows: ChangeRow[] = [];
  if (typeof body.name === 'string' && body.name)
    rows.push({ label: t('assistant.confirmationView.batch'), value: body.name });
  rows.push({
    label: t('assistant.confirmationView.vouchers'),
    value: count().format(items.length),
  });
  if (codes.length)
    rows.push({
      label: t('assistant.confirmationView.codes'),
      value:
        codes.length <= 4 ? codes.join(', ') : `${codes.slice(0, 3).join(', ')} … ${codes.at(-1)}`,
    });
  const offers = [...new Set(items.map((item) => offerOf(item)))];
  if (offers.length === 1 && offers[0])
    rows.push({ label: t('assistant.confirmationView.offer'), value: offers[0] });
  else if (offers.some(Boolean))
    rows.push({
      label: t('assistant.confirmationView.offer'),
      value: t('assistant.confirmationView.differsByVoucher'),
    });
  const costs = [...new Set(items.map((item) => Number(item.pointsCost)).filter(Number.isFinite))];
  if (costs.length === 1)
    rows.push({
      label: t('assistant.confirmationView.pointsToClaim'),
      value: t('assistant.confirmationView.valuePointsEach', {
        value: count().format(costs[0]),
      }),
    });
  return rows;
}

/** The fields of the change, labelled and formatted; empty when the request carries none. */
export function changeRows(card: AssistantConfirmation): ChangeRow[] {
  const body = card.body;
  const batch = batchRows(body);
  if (batch) return batch;
  const rows = new Map<string, ChangeRow>();
  // The terms say the whole offer (kind, cap, minimum order…); without them, the discount fields do.
  const offer = offerOf(body);
  const discount = offer ?? discountOf(body);
  if (discount)
    rows.set('discount', {
      label: offer
        ? t('assistant.confirmationView.offer')
        : t('assistant.confirmationView.discount'),
      value: discount,
    });
  for (const [key, raw] of Object.entries(body)) {
    if (
      key === 'discountType' ||
      key === 'discountValue' ||
      key === 'terms' ||
      key === 'status' ||
      INTERNAL.has(key)
    )
      continue;
    const value = valueOf(key, raw);
    if (value !== null) rows.set(key, { label: LABELS[key] ?? humanize(key), value });
  }
  if (card.method === 'POST' && /\/vouchers$/.test(card.path) && !('totalSupply' in body))
    rows.set('totalSupply', {
      label: t('assistant.confirmationView.quantity'),
      value: t('assistant.confirmationView.unlimited'),
    });
  // A campaign with no start starts when Core creates it: when the user confirms.
  if (card.method === 'POST' && /\/campaigns$/.test(card.path))
    rows.set('startsAt', {
      label: t('assistant.confirmationView.starts'),
      value: rows.get('startsAt')?.value ?? t('assistant.confirmationView.whenConfirmed'),
    });
  const known = ORDER.filter((key) => rows.has(key)).map((key) => rows.get(key) as ChangeRow);
  const rest = [...rows.entries()].filter(([key]) => !ORDER.includes(key)).map(([, row]) => row);
  return [...known, ...rest];
}
