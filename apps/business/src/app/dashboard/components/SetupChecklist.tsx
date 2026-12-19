import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useApiKeys } from '@/app/api-keys/hooks/useApiKeys';
import { useLicense } from '@/app/billing/hooks/useLicense';
import { trialStep } from '../domain/setup';
import { summarizeKeys } from '../domain/insights';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { checkoutPath, organizationPath, programSettingsPath } from '@/app/organization/utils';
import { REVIEW_REASON, SETUP_LINES, setupStage } from '@/app/settings/domain/program';
import { useProgramRequests } from '@/app/settings/hooks/useProgramRequests';
import { Loader } from '@/components/shared/Loader';
import { Step, type StepState } from './SetupStep';
import { t } from '@octap/shared/i18n';

/**
 * Onboarding's last steps: once OctaP approves the organization, an Owner sets the points rules,
 * and someone creates an API key, which is optional: the locked pages open once the rules are live,
 * key or not. Shows until the program is live, with the organization's state in one line. Points
 * can't be issued until then.
 */
export function SetupChecklist() {
  const { organization, owner, slug } = useOrganization();
  const requests = useProgramRequests();
  const keys = useApiKeys();
  const license = useLicense();
  const stage = setupStage(organization.program, requests.data);
  if (stage === 'live') return null;

  const keySummary = keys.data ? summarizeKeys(keys.data) : undefined;
  const rulesDetail: Record<typeof stage, string> = {
    none: owner
      ? t('dashboard.setupChecklist.howMembersEarnPointsHowLong')
      : t('dashboard.setupChecklist.askYourOwnerToSetThe'),
    review: t('dashboard.setupChecklist.sentOctapIsReviewingThem'),
    applying: t('dashboard.setupChecklist.approvedSettingThemUp'),
    checking: t('dashboard.setupChecklist.octapIsCheckingHowSettingThem'),
  };
  const steps: { state: StepState; title: string; detail: string; action?: ReactNode }[] = [
    {
      state: 'done',
      title: t('dashboard.setupChecklist.organizationApproved'),
      detail: t('dashboard.setupChecklist.octapApprovedYourOrganization'),
    },
    {
      state: stage === 'none' ? 'todo' : 'done',
      title: t('dashboard.setupChecklist.setYourPointsRules'),
      detail: rulesDetail[stage],
      action: owner && (
        <Link className="btn btn-primary btn-sm" to={programSettingsPath(slug)}>
          {t('dashboard.setupChecklist.setPointsRules')}
        </Link>
      ),
    },
    {
      state: !keySummary ? 'unknown' : keySummary.active.length ? 'done' : 'todo',
      title: t('dashboard.setupChecklist.createAnApiKey'),
      detail: t('dashboard.setupChecklist.yourServerUsesItToCall'),
      action: (
        <Link className="btn btn-sm" to={organizationPath(slug, 'api-keys')}>
          {t('dashboard.setupChecklist.createKey')}
        </Link>
      ),
    },
  ];
  const trial = trialStep(license.data?.license, owner);
  if (trial)
    steps.push({
      state: 'todo',
      ...trial,
      action: owner && (
        <Link className="btn btn-sm" to={checkoutPath(slug)}>
          {t('dashboard.setupChecklist.chooseAPlan')}
        </Link>
      ),
    });

  return (
    <section
      aria-label={t('dashboard.setupChecklist.setUpYourLoyaltyProgram')}
      className="rounded-box border border-primary/30 bg-primary/5 p-5"
    >
      <p className="text-sm font-medium text-primary">{SETUP_LINES[stage]}</p>
      <h2 className="mt-1 text-lg font-semibold">
        {t('dashboard.setupChecklist.finishSettingUpYourLoyaltyProgram')}
      </h2>
      <p className="mt-1 text-sm opacity-70">
        {t('dashboard.setupChecklist.pointsCantBeIssuedUntilYour', {
          REVIEW_REASON: REVIEW_REASON(),
        })}
      </p>
      {requests.isPending ? (
        <Loader label={t('dashboard.setupChecklist.checkingYourSetup')} className="mt-4" />
      ) : (
        <ol className="mt-4 flex flex-col gap-4">
          {steps.map((step) => (
            <Step key={step.title} {...step} />
          ))}
        </ol>
      )}
    </section>
  );
}
