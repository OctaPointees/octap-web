import type { SetupStage } from '../../settings/domain/program';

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
      title: 'Free trial ended',
      detail: owner
        ? 'Choose a plan to keep issuing points.'
        : 'Ask your Owner to choose a plan to keep issuing points.',
    };
  const days = license.daysLeft === 1 ? '1 day' : `${license.daysLeft} days`;
  return {
    title: `Free trial: ${days} left`,
    detail: owner
      ? 'Choose a plan to keep your program running after the trial.'
      : 'Ask your Owner to choose a plan before the trial ends.',
  };
}

/** Pages that already say the program isn't live: the dashboard's checklist, and where rules are set. */
const SAYS_IT_ALREADY = new Set(['dashboard', 'settings']);

const WHY: Record<Exclude<SetupStage, 'live'>, (owner: boolean) => string> = {
  none: (owner) => (owner ? 'Set your points rules' : 'Your Owner needs to set the points rules'),
  review: () => 'OctaP is reviewing your points rules',
  applying: () => 'OctaP is setting up your points rules',
  checking: () => 'OctaP is checking how setting up your points rules went',
};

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
    title: "Your program isn't live yet",
    detail: `${WHY[stage](owner)}: members can't earn points until they're live.`,
    action: stage === 'none' && owner ? 'rules' : 'setup',
  };
}
