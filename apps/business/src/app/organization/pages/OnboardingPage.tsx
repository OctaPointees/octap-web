import { ArrowLeft } from 'phosphor-react';
import { Link } from 'react-router';
import { useAuth } from '@octap/shared/authentication';
import { InvitationForm } from '../components/InvitationForm';
import { OrganizationRequestList } from '../components/OrganizationRequestList';
import { OrganizationSetup } from '../components/OrganizationSetup';
import { useInvitationToken } from '../hooks/useInvitationToken';
import { t } from '@octap/shared/i18n';

/**
 * `/onboarding`: create an organization, or accept the invitation that the login page passed
 * on in router state (an `?invitation=` here is moved out of the URL the same way). Both sit in the
 * same page frame as the organization list: the invitation is centered in it, with the way back
 * above it, and its card keeps a readable width.
 */
export default function OnboardingPage() {
  const { identity } = useAuth();
  const invitation = useInvitationToken();
  if (!identity) return null;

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
      <div className="grid gap-8 xl:grid-cols-[minmax(0,900px)_minmax(18rem,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <BackToOrganizations />
          <h1 className="text-2xl font-bold">
            {t('organization.onboardingPage.createAnOrganization')}
          </h1>
          {identity.organizations.length === 0 && (
            <p>{t('organization.onboardingPage.yourAccountHasNoActiveOrganization')}</p>
          )}

          <OrganizationSetup />
        </div>
        <OrganizationRequestList />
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
