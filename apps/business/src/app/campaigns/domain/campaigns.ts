import {
  OctapError,
  type CampaignDto,
  type ConsoleCampaignsUpdateInput,
  type VoucherDto,
  type CampaignPerformanceRow,
  type CampaignStatus,
} from '@octap/internal-sdk';
import { dateFormat, fmt, t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

/**
 * Campaigns: a named promotion with a start and an end that can boost earned points,
 * group vouchers, or both. Plain functions with no React, so `node --test` can check them.
 */

export type Campaign = CampaignDto;

/** What the merchant sees: Core's status, or Ended (Expired for a draft) once the window is over. */
export type CampaignView = CampaignStatus | 'EXPIRED';

export const CAMPAIGN_VIEWS: Record<CampaignView, { label: string; tone: string }> = {
  DRAFT: {
    get label() {
      return t('campaigns.campaigns.draft');
    },

    tone: 'badge-ghost',
  },
  ACTIVE: {
    get label() {
      return t('campaigns.campaigns.active');
    },

    tone: 'badge-success',
  },
  PAUSED: {
    get label() {
      return t('campaigns.campaigns.paused');
    },

    tone: 'badge-warning',
  },
  ENDED: {
    get label() {
      return t('campaigns.campaigns.ended');
    },

    tone: 'badge-neutral',
  },
  ARCHIVED: {
    get label() {
      return t('campaigns.campaigns.archived');
    },

    tone: 'badge-ghost opacity-70',
  },
  EXPIRED: {
    get label() {
      return t('campaigns.campaigns.expiredDraft');
    },

    tone: 'badge-ghost',
  },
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
  activate: {
    from: ['DRAFT'],
    get label() {
      return t('campaigns.campaigns.activate');
    },
    get done() {
      return t('campaigns.campaigns.campaignActivated');
    },
  },
  pause: {
    from: ['ACTIVE'],
    get label() {
      return t('campaigns.campaigns.pause');
    },
    get done() {
      return t('campaigns.campaigns.campaignPaused');
    },
  },
  resume: {
    from: ['PAUSED'],
    get label() {
      return t('campaigns.campaigns.resume');
    },
    get done() {
      return t('campaigns.campaigns.campaignResumed');
    },
  },
  end: {
    from: ['ACTIVE', 'PAUSED'],
    get label() {
      return t('campaigns.campaigns.endNow');
    },
    get done() {
      return t('campaigns.campaigns.campaignEnded');
    },
  },
  archive: {
    from: ['DRAFT', 'EXPIRED', 'ACTIVE', 'PAUSED', 'ENDED'],
    get label() {
      return t('campaigns.campaigns.archive');
    },
    get done() {
      return t('campaigns.campaigns.campaignArchived');
    },
  },
};

/** What each Owner transition does, said in its confirm. */
export const TRANSITION_NOTES: Record<CampaignTransition, string> = {
  get activate() {
    return t('campaigns.campaignDetailPage.activatingApprovesItItsEarnBoost');
  },
  get pause() {
    return t('campaigns.campaignDetailPage.theEarnBoostStopsUntilYou');
  },
  get resume() {
    return t('campaigns.campaignDetailPage.theEarnBoostAppliesAgainUntil');
  },
  get end() {
    return t('campaigns.campaignDetailPage.itEndsNowAndCanNever');
  },
  get archive() {
    return t('campaigns.campaignDetailPage.itTakesNoNewVouchersAnd');
  },
};

/** Transitions that start a campaign: Core refuses them while the organization is closing. */
export const STARTS_CAMPAIGN: readonly CampaignTransition[] = ['activate', 'resume'];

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

const day = () => dateFormat({ day: 'numeric', month: 'short' });
const dayYear = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/** "1 Dec to 7 Dec 2026": the year once, unless the window spans two. */
export function describeWindow(campaign: Pick<Campaign, 'startsAt' | 'endsAt'>): string {
  const start = new Date(campaign.startsAt);
  const end = new Date(campaign.endsAt);
  const sameYear = start.getFullYear() === end.getFullYear();
  return t('campaigns.campaigns.window', {
    start: (sameYear ? day : dayYear)().format(start),
    end: dayYear().format(end),
  });
}

/** "2x points from 1 Dec to 7 Dec 2026", or that it only groups vouchers. */
export function describeBoost(
  campaign: Pick<Campaign, 'multiplierBps' | 'startsAt' | 'endsAt'>,
): string {
  if (campaign.multiplierBps === null) return t('campaigns.campaigns.noEarnBoostItGroupsVouchers');
  return t('campaigns.campaigns.multiplierbpsPointsFromCampaign', {
    multiplierBps: boostLabel(campaign.multiplierBps),
    campaign: describeWindow(campaign),
  });
}

const DAY_MS = 86_400_000;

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
    t('campaigns.campaigns.vouchersclaimedClaimedVouchersredeemedUs', {
      vouchersClaimed: countOf(figures.vouchersClaimed, 'voucher'),
      vouchersRedeemed: fmt.number(figures.vouchersRedeemed),
    }),
  ];
  if (campaign.multiplierBps !== null)
    parts.unshift(
      t('campaigns.campaigns.boosted', {
        earns: countOf(figures.boostedEarns, 'boostedEarn'),
        points: countOf(figures.boostedPoints, 'point'),
      }),
    );
  const partial = Date.parse(campaign.startsAt) < Date.parse(from);
  const text = parts.join(' · ');
  return partial ? t('campaigns.campaigns.inTheLast12Months', { text }) : text;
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

/**
 * What is wrong with a new campaign's window, or `null`. Neither end can be in the past: the start
 * may be the current minute (the time field has no seconds), and the end must be after now.
 */
export function windowProblem(start: Date, end: Date, now: number): string | null {
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
    return t('campaigns.campaignParts.pickWhenItStartsAndEnds');
  if (end <= start) return t('campaigns.campaignParts.itMustEndAfterItStarts');
  if (end.getTime() <= now) return t('campaigns.campaignParts.itMustEndInTheFuture');
  if (start.getTime() < now - (now % 60_000))
    return t('campaigns.campaignParts.itCantStartInThePast');
  return null;
}

/** Core's refusals, as a sentence for the merchant. */
export function campaignMessage(error: unknown): string {
  if (!(error instanceof Error)) return t('campaigns.campaigns.somethingWentWrong');
  if (!(error instanceof OctapError)) return error.message;
  if (error.status === 403) return t('campaigns.campaigns.onlyTheOwnerCanDoThis');
  if (error.status === 404) return t('campaigns.campaigns.thisCampaignNoLongerExists');
  if (error.status === 409)
    return t('campaigns.campaigns.thisCampaignCantDoThatNow', {
      message: error.message,
    });
  if (error.status === 422)
    return t('campaigns.campaigns.theEarnBoostCantApplyThe', {
      message: error.message,
    });
  if (error.status === null || error.status >= 500)
    return t('campaigns.campaigns.coreCouldNotCompleteTheRequest');
  return error.message;
}

/** What an edit can change, field by field. */
export type CampaignField = keyof ConsoleCampaignsUpdateInput;

const ALL_FIELDS: CampaignField[] = [
  'name',
  'description',
  'startsAt',
  'endsAt',
  'multiplierBps',
  'autoApply',
];

/**
 * What the signed-in user can change on the campaign now, as Core allows it: a draft (an expired one
 * too, to give it new dates) entirely, by anyone on the team; an approved one only by the Owner, and
 * never its start or boost, which earns were already boosted with. Nothing once ended or archived.
 */
export function editableFields(
  campaign: Pick<Campaign, 'status' | 'endsAt'>,
  owner: boolean,
  now: number,
): CampaignField[] {
  const view = campaignView(campaign, now);
  if (view === 'DRAFT' || view === 'EXPIRED') return ALL_FIELDS;
  if ((view === 'ACTIVE' || view === 'PAUSED') && owner)
    return ['name', 'description', 'endsAt', 'autoApply'];
  return [];
}

/** Only what differs from the campaign, so Core is sent just the edit (and audits just that). */
export function campaignChanges(
  campaign: Pick<Campaign, CampaignField>,
  next: Required<ConsoleCampaignsUpdateInput>,
): ConsoleCampaignsUpdateInput {
  const changes: ConsoleCampaignsUpdateInput = {};
  const same = (a: unknown, b: unknown) =>
    typeof a === 'string' && typeof b === 'string' && !Number.isNaN(Date.parse(a))
      ? Date.parse(a) === Date.parse(b)
      : a === b;
  for (const field of ALL_FIELDS)
    if (!same(campaign[field], next[field])) Object.assign(changes, { [field]: next[field] });
  return changes;
}

/**
 * The vouchers that can be added to the campaign: those not in it already, and not expired or
 * archived. One in another campaign moves here, unless that campaign is closed (`closed`, the ids
 * of campaigns that no longer take vouchers): a closed campaign keeps its vouchers, as Core does.
 * In the order of the voucher list.
 */
export const addableVouchers = <T extends Pick<VoucherDto, 'campaignId' | 'status'>>(
  vouchers: T[],
  campaignId: string,
  closed: ReadonlySet<string> = new Set(),
) =>
  vouchers.filter(
    (voucher) =>
      voucher.campaignId !== campaignId &&
      !(voucher.campaignId && closed.has(voucher.campaignId)) &&
      voucher.status !== 'EXPIRED' &&
      voucher.status !== 'ARCHIVED',
  );

/** As Core takes them: JPEG, PNG or WebP, up to 5 MB, and 8 detail pictures besides the cover. */
export const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PICTURE_MAX_BYTES = 5 * 1024 * 1024;
export const MAX_DETAIL_PICTURES = 8;

/**
 * Whether this person may change the campaign's pictures now, as Core decides: anyone on the team
 * on a draft, only the Owner once it is approved (active or paused), nobody once it has ended.
 */
export function picturesEditable(campaign: Pick<Campaign, 'status'>, owner: boolean): boolean {
  if (campaign.status === 'DRAFT') return true;
  return owner && (campaign.status === 'ACTIVE' || campaign.status === 'PAUSED');
}

/** Why a file can't be sent, before sending it; null when it can. */
export function pictureProblem(file: Pick<File, 'type' | 'size'>): string | null {
  if (!PICTURE_TYPES.includes(file.type)) return t('campaigns.campaignPictures.wrongType');
  if (file.size > PICTURE_MAX_BYTES) return t('campaigns.campaignPictures.tooLarge');
  return null;
}
