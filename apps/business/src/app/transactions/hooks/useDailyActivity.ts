import { useQuery } from '@tanstack/react-query';
import type { ProgramAnalyticsDay } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';

export const DAY_MS = 86_400_000;

/** How many days of activity are loaded: what the heatmap shows. Shorter charts use the end of it. */
export const ACTIVITY_DAYS = 64;

/** Midnight UTC, the day boundary Core's daily totals use. */
export const utcDay = (time: number) => time - (time % DAY_MS);
export const dayKey = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The last `count` days, today included, oldest first, as midnight UTC. */
export function lastDays(count: number, now = Date.now()) {
  const today = utcDay(now);
  return Array.from({ length: count }, (_, i) => today - (count - 1 - i) * DAY_MS);
}

/** One day's totals; a day Core sent nothing for counts as zero. */
export type DayActivity = { time: number; earned: number; redeemed: number };

/**
 * The organization's points earned and redeemed per day for the last `ACTIVITY_DAYS`, in one
 * request to Core's analytics summary. The heatmap and the dashboard's charts share it, so it is
 * fetched once. `days(count)` gives the last `count` days, zero-filled.
 */
export function useDailyActivity() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const start = lastDays(ACTIVITY_DAYS)[0];
  const query = useQuery({
    queryKey: ['console', 'organization', organizationId, 'analytics', 'daily', start] as const,
    queryFn: () =>
      unwrap(api.console.summaryAnalytics({ organizationId, from: new Date(start).toISOString() })),
    select: (summary) =>
      new Map<string, ProgramAnalyticsDay>(
        summary.dailyTrend.map((day) => [day.start.slice(0, 10), day] as const),
      ),
  });
  const days = (count: number): DayActivity[] | undefined =>
    query.data &&
    lastDays(count).map((time) => {
      const day = query.data.get(dayKey(time));
      return { time, earned: day?.earned ?? 0, redeemed: day?.redeemed ?? 0 };
    });
  return { ...query, days };
}
