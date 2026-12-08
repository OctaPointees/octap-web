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

/**
 * Onboarding's last steps (OCT-348): once OctaP approves the organization, the Owner sets the
 * points rules and someone creates an API key. Shows until the program is live, with the
 * organization's state in one line. Points can't be issued until then.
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
      ? 'How members earn points, how long points last, and how many you can issue.'
      : 'Ask your Owner to set the points rules.',
    review: 'Sent. OctaP is reviewing them.',
    applying: 'Approved. OctaP is setting them up on the blockchain.',
    checking: "OctaP is checking how setting them up went. Don't send them again yet.",
  };
  const steps: { state: StepState; title: string; detail: string; action?: ReactNode }[] = [
    { state: 'done', title: 'Organization approved', detail: 'OctaP approved your organization.' },
    {
      state: stage === 'none' ? 'todo' : 'done',
      title: 'Set your points rules',
      detail: rulesDetail[stage],
      action: owner && (
        <Link className="btn btn-primary btn-sm" to={programSettingsPath(slug)}>
          Set points rules
        </Link>
      ),
    },
    {
      state: !keySummary ? 'unknown' : keySummary.active.length ? 'done' : 'todo',
      title: 'Create an API key',
      detail: 'Your server uses it to call OctaP and award points.',
      action: (
        <Link className="btn btn-sm" to={organizationPath(slug, 'api-keys')}>
          Create key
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
          Choose a plan
        </Link>
      ),
    });

  return (
    <section
      aria-label="Set up your loyalty program"
      className="rounded-box border border-primary/30 bg-primary/5 p-5"
    >
      <p className="text-sm font-medium text-primary">{SETUP_LINES[stage]}</p>
      <h2 className="mt-1 text-lg font-semibold">Finish setting up your loyalty program</h2>
      <p className="mt-1 text-sm opacity-70">
        Points can&apos;t be issued until your points rules are live. {REVIEW_REASON}
      </p>
      {requests.isPending ? (
        <Loader label="Checking your setup" className="mt-4" />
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
