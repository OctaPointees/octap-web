/** A customer's level as the store page shows it, or `null` when there is nothing to show. */
export interface MembershipView {
  level: string;
  /** Such as "1.5x points on every purchase", or `null` when the level gives no extra points. */
  extra: string | null;
  /** Such as "300 more points from purchases for Gold (2x points)". `null` at the top level, or when the store's own code sets levels. */
  next: string | null;
}

const BASE = 10_000;
const times = (bps: number) => `${bps / BASE}x`;

const remainingText = (rule: string, remaining: number, name: string) => {
  const left = remaining.toLocaleString('en-US');
  if (rule === 'MONEY_SPENT') return `Spend ${left} ₫ more for ${name}`;
  if (rule === 'PURCHASE_COUNT')
    return `${left} more ${remaining === 1 ? 'purchase' : 'purchases'} for ${name}`;
  // A level's own extra points don't count toward the next one, so say where the points must come from.
  return `${left} more ${remaining === 1 ? 'point' : 'points'} from purchases for ${name}`;
};

/**
 * Core's `GET /v1/membership/members/:id`, cut down to what the customer sees. Levels off: `null`.
 * No level yet: only how to reach the first one. Anything unexpected: `null`, so the page still works.
 */
export function toMembershipView(body: unknown): MembershipView | null {
  if (!body || typeof body !== 'object') return null;
  const { mode, level, progress } = body as {
    mode?: string;
    level?: { name?: unknown; multiplierBps?: unknown } | null;
    progress?: {
      rule?: unknown;
      next?: { name?: unknown; remaining?: unknown; multiplierBps?: unknown } | null;
    } | null;
  };
  if (mode !== 'OCTAP' && mode !== 'OWN_CODE') return null;
  const next = progress?.next;
  const nextText =
    next && typeof next.name === 'string' && typeof next.remaining === 'number'
      ? remainingText(String(progress?.rule), next.remaining, next.name) +
        (typeof next.multiplierBps === 'number' && next.multiplierBps > BASE
          ? ` (${times(next.multiplierBps)} points)`
          : '')
      : null;
  if (!level || typeof level.name !== 'string') {
    // No level yet: worth showing only if there is a first level to reach.
    return nextText ? { level: 'No level yet', extra: null, next: nextText } : null;
  }
  const bps = typeof level.multiplierBps === 'number' ? level.multiplierBps : BASE;
  return {
    level: level.name,
    extra: bps > BASE ? `${times(bps)} points on every purchase` : null,
    next: nextText,
  };
}
