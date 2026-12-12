import { fmtDate, fmtNumber, fmtVnd } from '@/utils/format';
import type { Reward, RewardDraft } from './draft';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

const endOf = (day: string) => fmtDate(`${day}T23:59:59`);
const vnd = (value: string) =>
  value.trim() && Number.isFinite(Number(value)) ? fmtVnd(Number(value)) : '…';

/** The offer alone, without its conditions: "20% off, up to 50.000 ₫". */
export function describeOffer(draft: RewardDraft): string {
  const parts: string[] = [];
  switch (draft.kind) {
    case 'PERCENT_OFF':
      parts.push(t('common.offer.percentOff', { value: draft.value || '…' }));
      if (draft.maxDiscountVnd)
        parts.push(
          t('rewards.describe.upToMaxdiscountvnd', {
            maxDiscountVnd: vnd(draft.maxDiscountVnd),
          }),
        );
      break;
    case 'AMOUNT_OFF':
      parts.push(t('common.offer.amountOff', { value: vnd(draft.value) }));
      break;
    case 'FREE_ITEM':
      parts.push(
        t('rewards.describe.freeValue', {
          value: draft.item || 'item',
        }),
      );
      break;
    case 'BUY_X_GET_Y':
      parts.push(
        t('rewards.describe.buyValueGetValue2FreeValue3', {
          value: draft.buyQuantity || '…',
          value2: draft.getQuantity || '…',
          value3: draft.item ? `: ${draft.item}` : '',
        }),
      );
      break;
    case 'FREE_SHIPPING':
      parts.push(t('rewards.describe.freeDelivery'));
      if (draft.maxDiscountVnd)
        parts.push(
          t('rewards.describe.upToMaxdiscountvnd', {
            maxDiscountVnd: vnd(draft.maxDiscountVnd),
          }),
        );
      break;
    case 'FIXED_PRICE':
      parts.push(
        t('common.offer.itemFor', {
          item: draft.item || t('rewards.describe.specialOffer'),
          price: vnd(draft.priceVnd),
        }),
      );
      break;
    case 'CUSTOM':
      parts.push(draft.benefit || t('rewards.describe.customVoucher'));
      break;
  }
  return parts.join(', ');
}

/**
 * A title that says what the offer is, for the form to fill in until the merchant types their own:
 * "20% off, up to 50.000 ₫". Empty while the offer is still missing what it needs.
 */
export function suggestTitle(draft: RewardDraft): string {
  const offer = describeOffer(draft);
  if (offer.includes('…')) return '';
  switch (draft.kind) {
    case 'FREE_ITEM': {
      // "Free any drink, size M", not "Free Any drink, size M".
      const item = draft.item.trim();
      return item
        ? t('rewards.describe.freeValueValue2', {
            value: item.charAt(0).toLowerCase(),
            value2: item.slice(1),
          })
        : '';
    }
    case 'BUY_X_GET_Y':
    case 'FIXED_PRICE':
      return draft.item.trim() ? offer : '';
    case 'CUSTOM':
      return draft.benefit.trim() ? offer : '';
    default:
      return offer;
  }
}

/** What the member gets, in one line: "20% off, up to 50.000 ₫, orders from 200.000 ₫". */
export function describeBenefit(draft: RewardDraft): string {
  const parts = [describeOffer(draft)];
  if (draft.minOrderVnd)
    parts.push(
      t('rewards.describe.ordersFromMinordervnd', {
        minOrderVnd: vnd(draft.minOrderVnd),
      }),
    );
  if (draft.appliesTo) parts.push(draft.appliesTo);
  return parts.join(', ');
}

/**
 * How long a member can use their voucher: "Use within 14 days of getting it, by 31 Dec 2027 at the
 * latest", "Use by 31 Dec 2027", or "No expiry".
 */
export function describeValidity(draft: Pick<RewardDraft, 'expiry' | 'validForDays' | 'closesOn'>) {
  const days = Number(draft.validForDays);
  if (draft.expiry === 'days') {
    const own = t('rewards.describe.useWithinValueOfGettingIt', {
      value: days > 0 ? countOf(days, 'day') : t('rewards.describe.someDays'),
    });
    return draft.closesOn
      ? t('rewards.describe.ownByClosesonAtTheLatest', {
          own: own,
          closesOn: endOf(draft.closesOn),
        })
      : own;
  }
  return draft.closesOn
    ? t('rewards.describe.useByCloseson', {
        closesOn: endOf(draft.closesOn),
      })
    : t('rewards.describe.noExpiry');
}

/** The claim dates under their own label: "1 Dec to 31 Dec 2026", "Until …", or "Open, …". */
export function describeClaimDates(draft: Pick<RewardDraft, 'startsOn' | 'closesOn'>) {
  const opens = draft.startsOn ? fmtDate(`${draft.startsOn}T00:00:00`) : '';
  const closes = draft.closesOn ? endOf(draft.closesOn) : '';
  if (opens && closes) return t('rewards.describe.fromTo', { opens, closes });
  if (closes)
    return t('rewards.describe.untilCloses', {
      closes: closes,
    });
  if (opens)
    return t('rewards.describe.fromOpensNoClosingDate', {
      opens: opens,
    });
  return t('rewards.describe.openNoClosingDate');
}

/** When members can claim it: "Claims 1 Dec to 31 Dec 2026", "Claims until …", or open. */
export function describeClaimWindow(draft: Pick<RewardDraft, 'startsOn' | 'closesOn'>) {
  const dates = describeClaimDates(draft);
  return t('rewards.describe.claimsValueValue2', {
    value: dates[0]!.toLowerCase(),
    value2: dates.slice(1),
  });
}

/** "Up to 3 per member", or "No per-member limit". */
export function describeMemberLimit(draft: Pick<RewardDraft, 'perMemberLimit'>) {
  const limit = Number(draft.perMemberLimit);
  return limit > 0
    ? t('rewards.describe.upToLimitPerMember', {
        limit: fmtNumber(limit),
      })
    : t('rewards.describe.noPerMemberLimit');
}

/** "12 of 100 claimed, 88 left", or "12 claimed, unlimited". */
export function describeSupply(reward: Pick<Reward, 'totalSupply' | 'claimedCount'>) {
  if (reward.totalSupply == null)
    return t('rewards.describe.claimedcountClaimedUnlimited', {
      claimedCount: fmtNumber(reward.claimedCount),
    });
  const left = Math.max(reward.totalSupply - reward.claimedCount, 0);
  return t('rewards.describe.claimedcountOfTotalsupplyClaimedLeftLeft', {
    claimedCount: fmtNumber(reward.claimedCount),
    totalSupply: fmtNumber(reward.totalSupply),
    left: fmtNumber(left),
  });
}

/** "Free", or "500 points". */
export const describePoints = (points: number) =>
  points === 0 ? t('rewards.describe.free') : countOf(points, 'point');

/** The ticket stub's price: points for an exchange, otherwise how the member gets it for free. */
export function ticketPrice(draft: Pick<RewardDraft, 'useCase' | 'pointsCost'>): string {
  if (draft.useCase === 'gift') return t('rewards.describe.gift');
  if (draft.useCase === 'giveaway') return t('rewards.describe.free');
  return draft.pointsCost.trim()
    ? describePoints(Number(draft.pointsCost))
    : t('rewards.describe.unknownPoints');
}
