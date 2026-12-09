import type { AssistantConfirmation } from '../data/conversation';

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
const count = new Intl.NumberFormat('en-US');
const when = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const ACTIONS: { pattern: RegExp; method: string; title: string }[] = [
  { method: 'POST', pattern: /\/vouchers$/, title: 'Create a draft voucher' },
  { method: 'POST', pattern: /\/vouchers\/[^/]+\/submit$/, title: 'Submit a voucher for approval' },
  { method: 'POST', pattern: /\/vouchers\/[^/]+\/withdraw$/, title: 'Withdraw a voucher to draft' },
  { method: 'POST', pattern: /\/vouchers\/[^/]+\/approve$/, title: 'Approve a voucher' },
  { method: 'POST', pattern: /\/vouchers\/[^/]+\/reject$/, title: 'Reject a voucher' },
  { method: 'POST', pattern: /\/voucher-batches$/, title: 'Import vouchers' },
  { method: 'POST', pattern: /\/campaigns$/, title: 'Create a campaign' },
  {
    method: 'POST',
    pattern: /\/campaigns\/[^/]+\/(activate|pause|resume|end|archive)$/,
    title: '',
  },
];

const STATUS_TITLES: Record<string, string> = {
  ACTIVE: 'Activate a voucher',
  PAUSED: 'Pause a voucher',
};

/** The change in a few words, from what Confirm sends; Core's summary's opening words otherwise. */
export function changeTitle(card: AssistantConfirmation): string {
  const path = card.path.replace(/^\/v1\/console\/organizations\/[^/]+/, '');
  if (card.method === 'PATCH' && /^\/vouchers\/[^/]+$/.test(path)) {
    const status =
      typeof card.body.status === 'string' ? STATUS_TITLES[card.body.status] : undefined;
    return status ?? 'Change a voucher';
  }
  for (const action of ACTIONS) {
    if (action.method !== card.method) continue;
    const match = action.pattern.exec(path);
    if (!match) continue;
    if (action.title) return action.title;
    const verb = match[1];
    return `${verb[0].toUpperCase()}${verb.slice(1)} a campaign`;
  }
  const opening = card.summary.split(/[:.;]/)[0].trim();
  return opening.length > 0 && opening.length <= 60 ? opening : 'Make this change';
}

export interface ChangeRow {
  label: string;
  value: string;
}

const LABELS: Record<string, string> = {
  code: 'Code',
  title: 'Title',
  name: 'Name',
  description: 'Description',
  pointsCost: 'Points to claim',
  totalSupply: 'Quantity',
  perMemberLimit: 'Per member',
  startsAt: 'Opens',
  expiresAt: 'Claims close',
  endsAt: 'Ends',
  validForDays: 'Usable for',
  multiplierBps: 'Points multiplier',
  campaignId: 'Campaign',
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
      return Number.isFinite(value) ? `${money.format(value)} off` : null;
    case 'PERCENTAGE':
      return Number.isFinite(value) ? `${value}% off` : null;
    case 'FREE_ITEM':
      return 'A free item';
    default:
      return null;
  }
}

function valueOf(key: string, value: unknown): string | null {
  if (value === null || value === undefined || value === '') {
    // An unset limit reads as no limit; anything else unset is left out.
    if (key === 'totalSupply') return 'Unlimited';
    return null;
  }
  switch (key) {
    case 'pointsCost':
      return Number(value) === 0 ? 'Free' : `${count.format(Number(value))} points`;
    case 'totalSupply':
      return count.format(Number(value));
    case 'perMemberLimit':
      return `${count.format(Number(value))} per member`;
    case 'validForDays':
      return `${count.format(Number(value))} days after claiming`;
    case 'multiplierBps':
      return `×${Number(value) / 10_000}`;
    case 'startsAt':
    case 'expiresAt':
    case 'endsAt': {
      const time = Date.parse(String(value));
      return Number.isNaN(time) ? String(value) : when.format(time);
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
      parts.push(known ? `${value}% off` : kept ? 'Same percent off' : 'Percent off');
      if (vnd('maxDiscountVnd')) parts.push(`up to ${vnd('maxDiscountVnd')}`);
      break;
    case 'AMOUNT_OFF':
      parts.push(known ? `${money.format(value)} off` : kept ? 'Same amount off' : 'Amount off');
      break;
    case 'FREE_ITEM':
      parts.push(`Free ${text('item') || 'item'}`);
      break;
    case 'BUY_X_GET_Y':
      parts.push(
        `Buy ${String(terms.buyQuantity ?? 1)} get ${String(terms.getQuantity ?? 1)} free${text('item') ? `: ${text('item')}` : ''}`,
      );
      break;
    case 'FREE_SHIPPING':
      parts.push('Free delivery');
      if (vnd('maxDiscountVnd')) parts.push(`up to ${vnd('maxDiscountVnd')}`);
      break;
    case 'FIXED_PRICE':
      parts.push(`${text('item') || 'Special offer'} for ${vnd('priceVnd') || '…'}`);
      break;
    case 'CUSTOM':
      parts.push(text('benefit') || 'Custom voucher');
      break;
    default:
      return null;
  }
  if (vnd('minOrderVnd')) parts.push(`orders from ${vnd('minOrderVnd')}`);
  if (text('appliesTo')) parts.push(text('appliesTo'));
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
  if (typeof body.name === 'string' && body.name) rows.push({ label: 'Batch', value: body.name });
  rows.push({ label: 'Vouchers', value: count.format(items.length) });
  if (codes.length)
    rows.push({
      label: 'Codes',
      value:
        codes.length <= 4 ? codes.join(', ') : `${codes.slice(0, 3).join(', ')} … ${codes.at(-1)}`,
    });
  const offers = [...new Set(items.map((item) => offerOf(item)))];
  if (offers.length === 1 && offers[0]) rows.push({ label: 'Offer', value: offers[0] });
  else if (offers.some(Boolean)) rows.push({ label: 'Offer', value: 'Differs by voucher' });
  const costs = [...new Set(items.map((item) => Number(item.pointsCost)).filter(Number.isFinite))];
  if (costs.length === 1)
    rows.push({ label: 'Points to claim', value: `${count.format(costs[0])} points each` });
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
  if (discount) rows.set('discount', { label: offer ? 'Offer' : 'Discount', value: discount });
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
    rows.set('totalSupply', { label: 'Quantity', value: 'Unlimited' });
  const known = ORDER.filter((key) => rows.has(key)).map((key) => rows.get(key) as ChangeRow);
  const rest = [...rows.entries()].filter(([key]) => !ORDER.includes(key)).map(([, row]) => row);
  return [...known, ...rest];
}
