import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { programSettingsPath } from '@/app/organization/utils';
import { setupStage } from '@/app/settings/domain/program';
import { useProgramRequests } from '@/app/settings/hooks/useProgramRequests';
import { Loader } from '@/components/shared/Loader';
import { Step, type StepState } from './SetupStep';
import { t } from '@octap/shared/i18n';

/**
 * Onboarding's last steps: once OctaP approves the organization, an Owner sets the points rules.
 * Shows until the program is live, with the organization's state in one line. Points can't be issued
 * until then, and Members, API keys, Webhooks and the Request log open then too (Khánh,
 * 2026-12-20), so creating a key isn't a step here.
 */
export function SetupChecklist() {
  const { organization, owner, slug } = useOrganization();
  const requests = useProgramRequests();
  const stage = setupStage(organization.program, requests.data);
  if (stage === 'live') return null;

  // No subtitle under a step whose title says enough (Khánh, 2026-12-20); the rest tell where it stands.
  const rulesDetail: Record<typeof stage, string | undefined> = {
    none: owner ? undefined : t('dashboard.setupChecklist.askYourOwnerToSetThe'),
    review: t('dashboard.setupChecklist.sentOctapIsReviewingThem'),
    applying: t('dashboard.setupChecklist.approvedSettingThemUp'),
    checking: t('dashboard.setupChecklist.octapIsCheckingHowSettingThem'),
  };
  const steps: { state: StepState; title: string; detail?: string; action?: ReactNode }[] = [
    {
      state: 'done',
      title: t('dashboard.setupChecklist.organizationApproved'),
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
  ];
  return (
    <section
      aria-label={t('dashboard.setupChecklist.setUpYourLoyaltyProgram')}
      className="rounded-box border border-primary/30 bg-primary/5 p-5"
    >
      <h2 className="text-lg font-semibold">
        {t('dashboard.setupChecklist.finishSettingUpYourLoyaltyProgram')}
      </h2>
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
