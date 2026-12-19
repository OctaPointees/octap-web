import type {
  ConsoleIssuanceBudgetReadAlertsResponse,
  ConsoleIssuanceBudgetUpdateAlertsInput,
} from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

export type BudgetAlerts = ConsoleIssuanceBudgetReadAlertsResponse;
export type BudgetAlertSettings = ConsoleIssuanceBudgetUpdateAlertsInput;

/** The bounds Core enforces (`BUDGET_ALERT_LIMITS`). */
export const ALERT_LIMITS = {
  percents: { min: 1, max: 99, count: 5 },
  daysLeft: { min: 1, max: 365 },
  quietHours: { min: 1, max: 168 },
} as const;

/** What the form holds: text as typed, each optional alert with its own switch. */
export interface BudgetAlertsDraft {
  percents: string;
  daysOn: boolean;
  days: string;
  dailyOn: boolean;
  daily: string;
  quietOn: boolean;
  quiet: string;
  email: boolean;
}

export function toDraft(alerts: BudgetAlertSettings): BudgetAlertsDraft {
  return {
    percents: alerts.usedPercents.join(', '),
    daysOn: alerts.daysLeft !== null,
    days: String(alerts.daysLeft ?? 14),
    dailyOn: alerts.dailyPoints !== null,
    daily: alerts.dailyPoints === null ? '' : String(alerts.dailyPoints),
    quietOn: alerts.quietHours !== null,
    quiet: String(alerts.quietHours ?? 24),
    email: alerts.email,
  };
}

const wholeNumber = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);

/** The percentages typed, lowest first and each once, or the reason they can't be saved. */
export function parsePercents(text: string): number[] | string {
  const parts = text
    .split(/[\s,;]+/)
    .map((part) => part.replace(/%$/, ''))
    .filter(Boolean);
  if (parts.length === 0) return t('settings.budgetAlerts.atLeastOnePercent');
  const values = [...new Set(parts.map(wholeNumber))].sort((a, b) => a - b);
  const { min, max, count } = ALERT_LIMITS.percents;
  if (values.some((value) => !Number.isInteger(value) || value < min || value > max))
    return t('settings.budgetAlerts.percentRange', { min, max });
  if (values.length > count) return t('settings.budgetAlerts.atMostPercents', { count });
  return values;
}

export type DraftErrors = Partial<Record<'percents' | 'days' | 'daily' | 'quiet', string>>;

/** The settings to send, or what is wrong with each field. */
export function fromDraft(
  draft: BudgetAlertsDraft,
): { settings: BudgetAlertSettings; errors: null } | { settings: null; errors: DraftErrors } {
  const errors: DraftErrors = {};
  const percents = parsePercents(draft.percents);
  if (typeof percents === 'string') errors.percents = percents;
  const bounded = (on: boolean, text: string, min: number, max: number, key: keyof DraftErrors) => {
    if (!on) return null;
    const value = wholeNumber(text);
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      errors[key] = t('settings.budgetAlerts.wholeNumberRange', { min, max });
      return null;
    }
    return value;
  };
  const daysLeft = bounded(
    draft.daysOn,
    draft.days,
    ALERT_LIMITS.daysLeft.min,
    ALERT_LIMITS.daysLeft.max,
    'days',
  );
  const dailyPoints = bounded(draft.dailyOn, draft.daily, 1, Number.MAX_SAFE_INTEGER, 'daily');
  const quietHours = bounded(
    draft.quietOn,
    draft.quiet,
    ALERT_LIMITS.quietHours.min,
    ALERT_LIMITS.quietHours.max,
    'quiet',
  );
  if (Object.keys(errors).length) return { settings: null, errors };
  return {
    settings: {
      usedPercents: percents as number[],
      daysLeft,
      dailyPoints,
      quietHours,
      email: draft.email,
    },
    errors: null,
  };
}

/** Whether the draft says something other than what is saved. */
export function isDirty(draft: BudgetAlertsDraft, saved: BudgetAlertSettings): boolean {
  return JSON.stringify(draft) !== JSON.stringify(toDraft(saved));
}
