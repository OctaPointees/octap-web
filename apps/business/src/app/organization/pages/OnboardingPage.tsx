import { ArrowLeft } from 'phosphor-react';
import { Link } from 'react-router';
import { useAuth } from '@octap/shared/authentication';
import { InvitationForm } from '../components/InvitationForm';
import { OrganizationRequestList } from '../components/OrganizationRequestList';
import { OrganizationSetup } from '../components/OrganizationSetup';
import { useInvitationToken } from '../hooks/useInvitationToken';
import { PhoneVerification } from '../components/PhoneVerification';
import { useOnboarding } from '../hooks/useOnboarding';
import { Loader } from '@/components/shared/Loader';

/**
 * `/onboarding`: create an organization, or accept the invitation that the login page passed
 * on in router state (an `?invitation=` here is moved out of the URL the same way). Both sit in the
 * same page frame as the organization list: the invitation is centered in it, with the way back
 * above it, and its card keeps a readable width.
 */
export default function OnboardingPage() {
  const { identity } = useAuth();
  const invitation = useInvitationToken();
  const onboarding = useOnboarding();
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
          <h1 className="text-2xl font-bold">Create an organization</h1>
          {identity.organizations.length === 0 && (
            <p>
              Your account has no active organization access. Request a new organization or accept
              an invitation.
            </p>
          )}

          {onboarding.isPending ? (
            <Loader label="Loading" block />
          ) : !onboarding.data?.phoneVerifiedAt ? (
            // Applying needs a verified phone; without the answer, the form still shows and Core
            // says why it refuses.
            onboarding.isError ? (
              <OrganizationSetup />
            ) : (
              <PhoneVerification />
            )
          ) : onboarding.data.organizationCount >= onboarding.data.organizationLimit ? (
            <p role="status" className="rounded-box border border-base-300 p-5 text-sm">
              Your account already holds {onboarding.data.organizationCount} organizations, counting
              requests waiting for approval. An account can hold at most{' '}
              {onboarding.data.organizationLimit}.
            </p>
          ) : (
            <OrganizationSetup />
          )}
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
      <ArrowLeft size={14} /> Back to organizations
    </Link>
  );
}
