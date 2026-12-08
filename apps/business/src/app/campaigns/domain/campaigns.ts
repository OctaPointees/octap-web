import {
  OctapError,
  type CampaignDto,
  type CampaignPerformanceRow,
  type CampaignStatus,
} from '@octap/internal-sdk';

/**
 * Campaigns (OCT-350): a named promotion with a start and an end that can boost earned points,
 * group vouchers, or both. Plain functions with no React, so `node --test` can check them.
 */

export type Campaign = CampaignDto;

/** What the merchant sees: Core's status, or Ended (Expired for a draft) once the window is over. */
export type CampaignView = CampaignStatus | 'EXPIRED';

export const CAMPAIGN_VIEWS: Record<CampaignView, { label: string; tone: string }> = {
  DRAFT: { label: 'Draft', tone: 'badge-ghost' },
  ACTIVE: { label: 'Active', tone: 'badge-success' },
  PAUSED: { label: 'Paused', tone: 'badge-warning' },
  ENDED: { label: 'Ended', tone: 'badge-neutral' },
  ARCHIVED: { label: 'Archived', tone: 'badge-ghost opacity-70' },
  EXPIRED: { label: 'Expired draft', tone: 'badge-ghost' },
};

/** Core's limits for a campaign (`campaigns.service.ts`). */
export const CAMPAIGN_LIMITS = { name: 120, description: 1000, maxBoost: 10 };

const ended = (campaign: Pick<Campaign, 'endsAt'>, now: number) =>
  Date.parse(campaign.endsAt) <= now;

/**
 * The campaign as it stands at `now`. Core ends a campaign by itself once its window passes, but
 * only when it is next read, so a page left open would still say Active: this says Ended at once.
 */
export function campaignView(
  campaign: Pick<Campaign, 'status' | 'endsAt'>,
  now: number,
): CampaignView {
  if (!ended(campaign, now)) return campaign.status;
  if (campaign.status === 'ACTIVE' || campaign.status === 'PAUSED') return 'ENDED';
  if (campaign.status === 'DRAFT') return 'EXPIRED';
  return campaign.status;
}

export type CampaignTransition = 'activate' | 'pause' | 'resume' | 'end' | 'archive';

/** Each Owner transition, from the views Core accepts it in, with its words. */
export const TRANSITIONS: Record<
  CampaignTransition,
  { from: CampaignView[]; label: string; done: string }
> = {
  activate: { from: ['DRAFT'], label: 'Activate', done: 'Campaign activated' },
  pause: { from: ['ACTIVE'], label: 'Pause', done: 'Campaign paused' },
  resume: { from: ['PAUSED'], label: 'Resume', done: 'Campaign resumed' },
  end: { from: ['ACTIVE', 'PAUSED'], label: 'End now', done: 'Campaign ended' },
  archive: {
    from: ['DRAFT', 'EXPIRED', 'ACTIVE', 'PAUSED', 'ENDED'],
    label: 'Archive',
    done: 'Campaign archived',
  },
};

/** What the Owner can do to the campaign now. An expired draft can only be archived. */
export const transitionsFor = (campaign: Pick<Campaign, 'status' | 'endsAt'>, now: number) =>
  (Object.keys(TRANSITIONS) as CampaignTransition[]).filter((transition) =>
    TRANSITIONS[transition].from.includes(campaignView(campaign, now)),
  );

/** Whether new vouchers can join: not once it has ended or been archived. */
export const takesVouchers = (campaign: Pick<Campaign, 'status' | 'endsAt'>, now: number) =>
  ['DRAFT', 'ACTIVE', 'PAUSED'].includes(campaignView(campaign, now));

/** A boost in basis points as the merchant reads it: 20000 is "2x", 15000 is "1.5x". */
export const boostLabel = (bps: number) => `${Number((bps / 10_000).toFixed(2))}x`;

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const dayYear = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "1 Dec to 7 Dec 2026": the year once, unless the window spans two. */
export function describeWindow(campaign: Pick<Campaign, 'startsAt' | 'endsAt'>): string {
  const start = new Date(campaign.startsAt);
  const end = new Date(campaign.endsAt);
  const sameYear = start.getFullYear() === end.getFullYear();
  return `${(sameYear ? day : dayYear).format(start)} to ${dayYear.format(end)}`;
}

/** "2x points from 1 Dec to 7 Dec 2026", or that it only groups vouchers. */
export function describeBoost(
  campaign: Pick<Campaign, 'multiplierBps' | 'startsAt' | 'endsAt'>,
): string {
  if (campaign.multiplierBps === null) return 'No earn boost: it groups vouchers';
  return `${boostLabel(campaign.multiplierBps)} points from ${describeWindow(campaign)}`;
}

const DAY_MS = 86_400_000;
const count = new Intl.NumberFormat('en-US');
const plural = (n: number, one: string, many = `${one}s`) =>
  `${count.format(n)} ${n === 1 ? one : many}`;

/** The list's figures cover the last year: Core reads at most 366 days at a time. */
export function figuresWindow(now: number) {
  return { from: new Date(now - 365 * DAY_MS).toISOString(), to: new Date(now).toISOString() };
}

/**
 * The Transactions link behind a campaign's boosted earns: the confirmed earns it boosted, as the
 * figure counts them. A campaign that started before the figures' 12 months keeps to them, so the
 * list holds the same earns as the number.
 */
export function boostedEarnsLink(
  campaign: Pick<Campaign, 'id' | 'startsAt'>,
  from: string,
  to: string,
) {
  const partial = Date.parse(campaign.startsAt) < Date.parse(from);
  return {
    campaign: campaign.id,
    type: 'earn' as const,
    status: 'confirmed' as const,
    ...(partial && { from: from.slice(0, 10), to: to.slice(0, 10) }),
  };
}

/**
 * What a campaign did, for its row in the list: the earns it boosted and the points they gave, if
 * it boosts, and its vouchers claimed and used. Core counts only within `from`, so a campaign that
 * started before then says so.
 */
export function describeFigures(
  campaign: Pick<Campaign, 'multiplierBps' | 'startsAt'>,
  figures: Pick<
    CampaignPerformanceRow,
    'boostedEarns' | 'boostedPoints' | 'vouchersClaimed' | 'vouchersRedeemed'
  >,
  from: string,
): string {
  const parts = [
    `${plural(figures.vouchersClaimed, 'voucher')} claimed, ${count.format(figures.vouchersRedeemed)} used`,
  ];
  if (campaign.multiplierBps !== null)
    parts.unshift(
      `${plural(figures.boostedEarns, 'boosted earn')}, ${plural(figures.boostedPoints, 'point')}`,
    );
  const partial = Date.parse(campaign.startsAt) < Date.parse(from);
  return parts.join(' · ') + (partial ? ' in the last 12 months' : '');
}

/**
 * A boost typed by the merchant ("2", "1.5x") as basis points: more than 1x, at most 10x, in steps
 * of 0.01x. Blank means no boost (`null`); anything else is `undefined`.
 */
export function boostFromText(text: string): number | null | undefined {
  const trimmed = text.trim().replace(/x$/i, '').trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return undefined;
  const bps = Math.round(Number(trimmed) * 10_000);
  return bps > 10_000 && bps <= CAMPAIGN_LIMITS.maxBoost * 10_000 ? bps : undefined;
}

/** Core's refusals, as a sentence for the merchant. */
export function campaignMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'Something went wrong.';
  if (!(error instanceof OctapError)) return error.message;
  if (error.status === 403) return 'Only the Owner can do this.';
  if (error.status === 404) return 'This campaign no longer exists.';
  if (error.status === 409)
    return `This campaign can't do that now: it may have ended or been archived meanwhile. ${error.message}`;
  if (error.status === 422)
    return `The earn boost can't apply: the loyalty program or the campaign isn't ready. ${error.message}`;
  if (error.status === null || error.status >= 500)
    return 'Core could not complete the request. Try again.';
  return error.message;
}
