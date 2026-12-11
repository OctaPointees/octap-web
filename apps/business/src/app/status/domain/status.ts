import { OctapError, type HealthCheckResponse } from '@octap/internal-sdk';
import { ledgerNetworkOf, type LedgerNetwork } from '@octap/shared/evidence';
import { t } from '@octap/shared/i18n';

export type SystemState = 'checking' | 'ok' | 'degraded' | 'down' | 'offline' | 'unknown';

/** In plain words: merchants don't need to know which piece of infrastructure is involved. */
export const SYSTEM_STATES: Record<SystemState, { title: string; detail: string }> = {
  checking: {
    get title() {
      return t('status.status.checkingStatus');
    },
    get detail() {
      return t('status.status.askingOctapHowItIsDoing');
    },
  },
  ok: {
    get title() {
      return t('status.status.allSystemsNormal');
    },
    get detail() {
      return t('status.status.allServicesAreResponding');
    },
  },
  degraded: {
    get title() {
      return t('status.status.verificationDelayed');
    },
    get detail() {
      return t('status.status.newVouchersAndPointsMayTake');
    },
  },
  down: {
    get title() {
      return t('status.status.octapIsUnavailable');
    },
    get detail() {
      return t('status.status.someActionsWontWorkUntilIts');
    },
  },
  offline: {
    get title() {
      return t('status.status.youreOffline');
    },
    get detail() {
      return t('status.status.changesWontSaveUntilYouReconnect');
    },
  },
  unknown: {
    get title() {
      return t('status.status.statusUnavailable');
    },
    get detail() {
      return t('status.status.theStatusCheckDidntAnswerEverything');
    },
  },
};

/** A health report, or null for anything else, like a page from a proxy that skips `/health`. */
export function readHealth(value: unknown): HealthCheckResponse | null {
  if (typeof value !== 'object' || value === null) return null;
  const report = value as Partial<HealthCheckResponse>;
  const known = report.status === 'ok' || report.status === 'degraded' || report.status === 'down';
  return known && report.checks ? (report as HealthCheckResponse) : null;
}

/**
 * What to tell the user. No response or a 5xx means OctaP can't be reached. Any other failure says
 * nothing about OctaP itself, so it is reported as unknown instead of raising an alarm.
 */
export function systemState({
  online,
  pending,
  report,
  error,
}: {
  online: boolean;
  pending: boolean;
  report: HealthCheckResponse | null;
  error: unknown;
}): SystemState {
  if (!online) return 'offline';
  if (error) {
    const status = error instanceof OctapError ? error.status : null;
    return status === null || status >= 500 ? 'down' : 'unknown';
  }
  if (pending) return 'checking';
  return report?.status ?? 'unknown';
}

/** How long ago, for the status bar. `now` is passed in so it can tick. */
export function ago(time: number, now: number) {
  const minutes = Math.floor((now - time) / 60_000);
  if (minutes < 1) return t('status.ago.justNow');
  if (minutes < 60) return t('status.ago.minutes', { n: minutes });
  return t('status.ago.hours', { n: Math.floor(minutes / 60) });
}

/** Which Sui network this deployment is on. Core doesn't report it, so it is set per deployment. */
export const suiNetwork = (): LedgerNetwork | null =>
  ledgerNetworkOf(import.meta.env.VITE_SUI_NETWORK);

/** The portal's build, added by the Vite config. Empty when the commit isn't known. */
export const buildCommit = (): string => import.meta.env.VITE_APP_COMMIT ?? '';
