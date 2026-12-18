import type { SetupStage } from '../../settings/domain/program';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

/**
 * The trial step of the set-up checklist (O-6): how long the free trial has left, or null when the
 * organization isn't on one. Only an Owner can choose a plan.
 */
export function trialStep(
  license: { tier: string; daysLeft: number } | null | undefined,
  owner: boolean,
): { title: string; detail: string } | null {
  if (license?.tier !== 'TRIAL') return null;
  if (license.daysLeft <= 0)
    return {
      title: t('dashboard.setup.freeTrialEnded'),
      detail: owner
        ? t('dashboard.setup.chooseAPlanToKeepIssuing')
        : t('dashboard.setup.askYourOwnerToChooseA'),
    };
  const days = countOf(license.daysLeft, 'day');
  return {
    title: t('dashboard.setup.freeTrialDaysLeft', {
      days: days,
    }),
    detail: owner
      ? t('dashboard.setup.chooseAPlanToKeepYour')
      : t('dashboard.setup.askYourOwnerToChooseA2'),
  };
}

/** Pages that already say the program isn't live: the dashboard's checklist, and where rules are set. */
const SAYS_IT_ALREADY = new Set(['dashboard', 'settings']);

const WHY: Record<Exclude<SetupStage, 'live'>, (owner: boolean) => string> = {
  none: (owner) =>
    owner ? t('dashboard.setup.setYourPointsRules') : t('dashboard.setup.yourOwnerNeedsToSetThe'),
  review: () => t('dashboard.setup.octapIsReviewingYourPointsRules'),
  applying: () => t('dashboard.setup.octapIsSettingUpYourPoints'),
  checking: () => t('dashboard.setup.octapIsCheckingHowSettingUp'),
};

/**
 * The pages open before the points rules are live, by the name `pageOf` gives them:
 * - the dashboard's checklist, Settings where the rules are set, the plan and the inbox;
 * - what a developer integrates with in the sandbox while OctaP reviews the rules: API keys,
 *   Webhooks, the Request log, and Members, whose panel holds the sandbox earn and redeem. Core
 *   refuses live earns and redemptions until the rules are live, so these hold nothing live yet;
 * - Team, so an Owner can invite the Developer who integrates, or a second Owner.
 * `membership` is the old address of a settings page.
 */
const OPEN_BEFORE_LIVE = new Set([
  'dashboard',
  'settings',
  'billing',
  'notifications',
  'membership',
  'api-keys',
  'webhooks',
  'request-log',
  'members',
  'team',
]);

/**
 * Why a page is closed: every other page stays closed, for Owners and Developers alike, until the
 * points rules are live. Null when it is open.
 */
export function lockedReason(stage: SetupStage, page: string, owner: boolean): string | null {
  if (stage === 'live' || OPEN_BEFORE_LIVE.has(page)) return null;
  return t('dashboard.setup.opensOnceLive', { why: WHY[stage](owner) });
}

/**
 * The banner every other page shows until the points rules are live (O-8). `rules` sends an Owner
 * to set them; `setup` to the dashboard's checklist.
 */
export function notLiveBanner(
  stage: SetupStage,
  page: string | null,
  owner: boolean,
): { title: string; detail: string; action: 'rules' | 'setup' } | null {
  if (stage === 'live' || (page !== null && SAYS_IT_ALREADY.has(page))) return null;
  return {
    title: t('dashboard.setup.yourProgramIsntLiveYet'),
    detail: t('dashboard.setup.ownerMembersCantEarnPointsUntil', {
      owner: WHY[stage](owner),
    }),
    action: stage === 'none' && owner ? 'rules' : 'setup',
  };
}
