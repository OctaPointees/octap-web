import { ArrowLeft } from 'phosphor-react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '@octap/shared/authentication';
import { InvitationForm } from '../components/InvitationForm';
import { OrganizationRequestList } from '../components/OrganizationRequestList';
import { OrganizationSetup } from '../components/OrganizationSetup';
import { useInvitationToken } from '../hooks/useInvitationToken';
import { useOnboarding } from '../hooks/useOnboarding';
import { useOrganizationRequests } from '../hooks/useOrganizationRequests';
import { cn } from '@octap/shared/utils';
import { Loader } from '@/components/shared/Loader';
import { t } from '@octap/shared/i18n';

/**
 * `/onboarding`: create an organization, or accept the invitation that the login page passed
 * on in router state (an `?invitation=` here is moved out of the URL the same way). Both sit in the
 * same page frame as the organization list: the invitation is centered in it, with the way back
 * above it, and its card keeps a readable width. The form is centered alone until you have sent a
 * request; then your requests sit beside it. `?edit=<request id>` opens the same form on one of
 * your waiting applications, to change it while its eKYC hasn't passed.
 */
export default function OnboardingPage() {
  const { identity } = useAuth();
  const invitation = useInvitationToken();
  const onboarding = useOnboarding();
  const requests = useOrganizationRequests();
  const hasRequests = (requests.data?.length ?? 0) > 0 || requests.isError;
  const [search] = useSearchParams();
  const editId = search.get('edit');
  if (!identity) return null;
  if (editId) return <EditApplication requestId={editId} />;

  if (invitation)
    return (
      <section className="mx-auto w-full max-w-(--size-article) pt-4 pb-6">
        <div className="mx-auto flex max-w-xl flex-col gap-5">
          <BackToOrganizations />
          <InvitationForm token={invitation} />
        </div>
      </section>
    );

  return (
    <section className="mx-auto w-full max-w-(--size-article) pt-4 space-y-5">
      <div
        className={cn(
          'grid gap-8',
          hasRequests
            ? 'xl:grid-cols-[minmax(0,900px)_minmax(18rem,1fr)]'
            : 'mx-auto w-full max-w-225',
        )}
      >
        <div className="flex min-w-0 flex-col gap-5">
          <BackToOrganizations />
          <h1 className="text-2xl font-bold">
            {t('organization.onboardingPage.createAnOrganization')}
          </h1>
          {identity.organizations.length === 0 && (
            <p>{t('organization.onboardingPage.yourAccountHasNoActiveOrganization')}</p>
          )}

          {onboarding.isPending ? (
            <Loader label={t('organization.onboardingPage.loading')} block />
          ) : onboarding.data &&
            onboarding.data.organizationCount >= onboarding.data.organizationLimit ? (
            <p role="status" className="rounded-box border border-base-300 p-5 text-sm">
              {t('organization.onboardingPage.organizationLimitReached', {
                count: onboarding.data.organizationCount,
                limit: onboarding.data.organizationLimit,
              })}
            </p>
          ) : (
            <>
              {onboarding.data && (
                <p className="-mt-2 text-sm opacity-70">
                  {t('organization.onboardingPage.organizationsLeft', {
                    count: onboarding.data.organizationLimit - onboarding.data.organizationCount,
                    held: onboarding.data.organizationCount,
                    limit: onboarding.data.organizationLimit,
                  })}
                </p>
              )}
              {/* Without the onboarding answer the form still shows; Core says why it refuses. */}
              <OrganizationSetup />
            </>
          )}
        </div>
        <OrganizationRequestList />
      </div>
    </section>
  );
}

/** `?edit=`: the form on one of your waiting applications, or why it can't be changed. */
function EditApplication({ requestId }: { requestId: string }) {
  const requests = useOrganizationRequests();
  const application = requests.data?.find((item) => item.id === requestId);
  return (
    <section className="mx-auto w-full max-w-(--size-article) pt-4">
      <div className="mx-auto flex w-full max-w-225 flex-col gap-5">
        {application ? (
          <Link
            to={`/verify/${application.organizationId}`}
            className="inline-flex w-fit items-center gap-1.5 text-sm opacity-70 hover:opacity-100 hover:underline"
          >
            <ArrowLeft size={14} /> {t('organization.onboardingPage.backToVerification')}
          </Link>
        ) : (
          <BackToOrganizations />
        )}
        <h1 className="text-2xl font-bold">{t('organization.onboardingPage.editApplication')}</h1>
        {requests.isPending ? (
          <Loader label={t('organization.onboardingPage.loading')} block />
        ) : !application ? (
          <p role="status" className="rounded-box border border-base-300 p-5 text-sm">
            {t('organization.onboardingPage.applicationNotFound')}
          </p>
        ) : !application.editable ? (
          <p role="status" className="rounded-box border border-base-300 p-5 text-sm">
            {t('organization.onboardingPage.applicationLocked')}
          </p>
        ) : (
          <OrganizationSetup key={application.id} editing={application} />
        )}
      </div>
    </section>
  );
}

function BackToOrganizations() {
  return (
    <Link
      to="/organizations"
      className="inline-flex w-fit items-center gap-1.5 text-sm opacity-70 hover:opacity-100 hover:underline"
    >
      <ArrowLeft size={14} /> {t('organization.onboardingPage.backToOrganizations')}
    </Link>
  );
}
