import { fmtDate, fmtNumber } from '@/utils/format';
import { kindOf, type Reward } from './draft';
import { KIND_ORDER, KINDS, type BenefitKind } from './kinds';
import { stageOf, type Stage } from './stage';
import { t } from '@octap/shared/i18n';

/** The statuses people filter by. Each covers one or more stages that mean the same to them. */
export const STATUS_OPTIONS = [
  {
    value: 'draft',
    get label() {
      return t('rewards.filters.draft');
    },

    stages: ['draft', 'failed'],
  },
  {
    value: 'rejected',
    get label() {
      return t('rewards.filters.rejected');
    },

    stages: ['rejected'],
  },
  {
    value: 'awaiting',
    get label() {
      return t('rewards.filters.awaitingApproval');
    },

    stages: ['pending_approval'],
  },
  {
    value: 'live',
    get label() {
      return t('rewards.filters.live');
    },

    stages: ['publishing', 'scheduled', 'live'],
  },
  {
    value: 'paused',
    get label() {
      return t('rewards.filters.paused');
    },

    stages: ['paused'],
  },
  {
    value: 'ended',
    get label() {
      return t('rewards.filters.ended');
    },

    stages: ['claims_closed', 'expired'],
  },
  {
    value: 'sold_out',
    get label() {
      return t('rewards.filters.soldOut');
    },

    stages: ['sold_out'],
  },
  // Drafts of an archived import (OCT-303): they never went live and can't any more.
  {
    value: 'archived',
    get label() {
      return t('rewards.filters.archived');
    },

    stages: ['archived'],
  },
] as const satisfies readonly { value: string; label: string; stages: readonly Stage[] }[];
export type StatusOption = (typeof STATUS_OPTIONS)[number]['value'];

/** An inclusive range of whole numbers. */
export type Range = [number, number];

/**
 * What the voucher list is narrowed to. Empty lists and `null` mean "any". Kept in the URL, so a
 * filtered list survives a reload and can be shared.
 */
export interface RewardFilters {
  status: StatusOption[];
  kinds: BenefitKind[];
  points: Range | null;
  claimed: Range | null;
  /** Claims close on or after this day (`yyyy-mm-dd`). */
  closesFrom: string | null;
  /** Claims close on or before this day (`yyyy-mm-dd`). */
  closesTo: string | null;
  /** Campaign IDs, and `NO_CAMPAIGN` for vouchers in none. */
  campaigns: string[];
}

/** The campaign filter's value for vouchers that belong to no campaign. */
export const NO_CAMPAIGN = 'none';

export type FilterKey = keyof RewardFilters;

export const NO_FILTERS: RewardFilters = {
  status: [],
  kinds: [],
  points: null,
  claimed: null,
  closesFrom: null,
  closesTo: null,
  campaigns: [],
};

/* ------------------------------------------------------------------ URL */

const PARAM = {
  status: 'status',
  kinds: 'type',
  points: 'points',
  claimed: 'claimed',
  closesFrom: 'closesFrom',
  closesTo: 'closesTo',
  campaigns: 'campaign',
} as const satisfies Record<FilterKey, string>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function readList<T extends string>(value: string | null, allowed: readonly T[]): T[] {
  if (!value) return [];
  const wanted = new Set(value.split(','));
  return allowed.filter((item) => wanted.has(item));
}

function readRange(value: string | null): Range | null {
  const match = value?.match(/^(\d+)-(\d+)$/);
  if (!match) return null;
  const [low, high] = [Number(match[1]), Number(match[2])];
  return low <= high ? [low, high] : [high, low];
}

const readDay = (value: string | null) => (value && DAY.test(value) ? value : null);

/** Campaign IDs aren't known until the campaigns load, so any well-formed one is kept. */
const readIds = (value: string | null) => [
  ...new Set(value?.split(',').filter((id) => /^[\w-]{1,64}$/.test(id)) ?? []),
];

/** The filters in a URL. Anything unknown or malformed is ignored, never an error. */
export function readFilters(params: URLSearchParams): RewardFilters {
  return {
    status: readList(
      params.get(PARAM.status),
      STATUS_OPTIONS.map((option) => option.value),
    ),
    kinds: readList(params.get(PARAM.kinds), KIND_ORDER),
    points: readRange(params.get(PARAM.points)),
    claimed: readRange(params.get(PARAM.claimed)),
    closesFrom: readDay(params.get(PARAM.closesFrom)),
    closesTo: readDay(params.get(PARAM.closesTo)),
    campaigns: readIds(params.get(PARAM.campaigns)),
  };
}

/** Writes the filters into `params`, leaving every other parameter alone. */
export function writeFilters(params: URLSearchParams, filters: RewardFilters) {
  const next = new URLSearchParams(params);
  const set = (key: FilterKey, value: string | null) =>
    value ? next.set(PARAM[key], value) : next.delete(PARAM[key]);
  set('status', filters.status.join(','));
  set('kinds', filters.kinds.join(','));
  set('points', filters.points && filters.points.join('-'));
  set('claimed', filters.claimed && filters.claimed.join('-'));
  set('closesFrom', filters.closesFrom);
  set('closesTo', filters.closesTo);
  set('campaigns', filters.campaigns.join(','));
  return next;
}

/* ------------------------------------------------------------ Matching */

/** The smallest and largest values in the list, for a slider's ends. */
export function boundsOf(rewards: Reward[], value: (reward: Reward) => number): Range {
  if (!rewards.length) return [0, 0];
  const values = rewards.map(value);
  return [Math.min(...values), Math.max(...values)];
}

/** The day part of an ISO time, in the viewer's time zone, to compare with a date field. */
function localDay(iso: string) {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const inRange = (value: number, range: Range | null) =>
  !range || (value >= range[0] && value <= range[1]);

export function matchesFilters(reward: Reward, filters: RewardFilters, now = Date.now()) {
  if (filters.status.length) {
    const stage = stageOf(reward, now);
    const wanted = STATUS_OPTIONS.filter((option) => filters.status.includes(option.value));
    if (!wanted.some((option) => (option.stages as readonly Stage[]).includes(stage))) return false;
  }
  if (filters.kinds.length && !filters.kinds.includes(kindOf(reward))) return false;
  if (filters.campaigns.length && !filters.campaigns.includes(reward.campaignId ?? NO_CAMPAIGN))
    return false;
  if (!inRange(reward.pointsCost, filters.points)) return false;
  if (!inRange(reward.claimedCount, filters.claimed)) return false;
  if (filters.closesFrom || filters.closesTo) {
    // A voucher with no closing date never matches a closing-date filter.
    if (!reward.expiresAt) return false;
    const day = localDay(reward.expiresAt);
    if (filters.closesFrom && day < filters.closesFrom) return false;
    if (filters.closesTo && day > filters.closesTo) return false;
  }
  return true;
}

/* --------------------------------------------------------------- Chips */

/** One active filter, as a removable chip. `keys` are what removing it clears. */
export interface FilterChip {
  id: string;
  label: string;
  keys: FilterKey[];
}

/** "Live, Paused" or "Live, Paused +2": short enough for a chip. */
function listLabel(labels: string[]) {
  return labels.length <= 2
    ? labels.join(', ')
    : `${labels.slice(0, 2).join(', ')} +${labels.length - 2}`;
}

const dayLabel = (day: string) => fmtDate(`${day}T00:00:00`);

/**
 * The active filters as chips, in the order the panel shows them. `campaignName` names a campaign
 * by its ID; until the campaigns load it may not know one.
 */
export function filterChips(
  filters: RewardFilters,
  campaignName: (id: string) => string | undefined = () => undefined,
): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.status.length)
    chips.push({
      id: 'status',
      keys: ['status'],
      label: listLabel(
        STATUS_OPTIONS.filter((option) => filters.status.includes(option.value)).map(
          (option) => option.label,
        ),
      ),
    });
  if (filters.kinds.length)
    chips.push({
      id: 'kinds',
      keys: ['kinds'],
      label: listLabel(filters.kinds.map((kind) => KINDS[kind].label)),
    });
  if (filters.campaigns.length)
    chips.push({
      id: 'campaigns',
      keys: ['campaigns'],
      label: listLabel(
        filters.campaigns.map((id) =>
          id === NO_CAMPAIGN
            ? t('rewards.filters.noCampaign')
            : (campaignName(id) ?? t('rewards.filters.aCampaign')),
        ),
      ),
    });
  if (filters.points)
    chips.push({
      id: 'points',
      keys: ['points'],
      label: t('rewards.filters.pointsRange', {
        from: fmtNumber(filters.points[0]),
        to: fmtNumber(filters.points[1]),
      }),
    });
  if (filters.claimed)
    chips.push({
      id: 'claimed',
      keys: ['claimed'],
      label: t('rewards.filters.claimedRange', {
        from: fmtNumber(filters.claimed[0]),
        to: fmtNumber(filters.claimed[1]),
      }),
    });
  if (filters.closesFrom || filters.closesTo)
    chips.push({
      id: 'closes',
      keys: ['closesFrom', 'closesTo'],
      label:
        filters.closesFrom && filters.closesTo
          ? t('rewards.filters.closesClosesfromClosesto', {
              closesFrom: dayLabel(filters.closesFrom),
              closesTo: dayLabel(filters.closesTo),
            })
          : filters.closesFrom
            ? t('rewards.filters.closesFromClosesfrom', {
                closesFrom: dayLabel(filters.closesFrom),
              })
            : t('rewards.filters.closesByValue', {
                value: dayLabel(filters.closesTo!),
              }),
    });
  return chips;
}

/** `filters` without the given ones. */
export function withoutFilters(filters: RewardFilters, keys: FilterKey[]): RewardFilters {
  const next = { ...filters };
  for (const key of keys) (next as Record<FilterKey, unknown>)[key] = NO_FILTERS[key];
  return next;
}
