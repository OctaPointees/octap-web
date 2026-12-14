import type { ReactNode } from 'react';
import { Key, NotePencil, UsersThree, WarningCircle, type Icon } from 'phosphor-react';
import { Link, useNavigate } from 'react-router';
import { OctapError } from '@octap/internal-sdk';
import { useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { initials } from '@/app/members/components/initials';
import { cn } from '@/utils/cn';
import { useAcceptInvitation } from '../hooks/useAcceptInvitation';
import { useOnboarding } from '../hooks/useOnboarding';
import { PhoneVerification } from './PhoneVerification';
import { dashboardPath } from '../utils';
import { t } from '@octap/shared/i18n';

const TOKEN = /^[a-f0-9]{64}$/;
/** Core's 409 `code` for an invitee with no verified phone number: verify one, then accept again. */
const PHONE_REQUIRED = 'PHONE_REQUIRED';

const phoneRequired = (error: unknown) =>
  error instanceof OctapError &&
  error.status === 409 &&
  (error.body as { code?: unknown } | null)?.code === PHONE_REQUIRED;

const CAN_DO: { icon: Icon; text: string }[] = [
  {
    icon: Key,
    get text() {
      return t('organization.invitationForm.createReadOnlyApiKeysFor');
    },
  },
  {
    icon: NotePencil,
    get text() {
      return t('organization.invitationForm.createAndEditVoucherDrafts');
    },
  },
  {
    icon: UsersThree,
    get text() {
      return t('organization.invitationForm.viewMembersVouchersAndThePoints');
    },
  },
];

type Problem = { title: string; detail: string; next: 'switch' | 'leave' };

const INVALID: Problem = {
  get title() {
    return t('organization.invitationForm.thisInvitationLinkIsntValid');
  },
  get detail() {
    return t('organization.invitationForm.checkThatYouOpenedTheFull');
  },

  next: 'leave',
};

/** Core's answers that retrying can't fix. Anything else leaves the invitation ready to retry. */
function problemOf(error: unknown): Problem | null {
  // Not a dead end: the form asks for the phone number instead.
  if (phoneRequired(error)) return null;
  const status = error instanceof OctapError ? error.status : null;
  if (status === 403)
    return {
      title: t('organization.invitationForm.thisInvitationIsForAnotherAccount'),
      detail: t('organization.invitationForm.signInWithTheGoogleAccount'),
      next: 'switch',
    };
  if (status === 404) return INVALID;
  if (status === 409)
    return {
      title: t('organization.invitationForm.youAlreadyHaveAccess'),
      detail: t('organization.invitationForm.yourAccountIsAlreadyPartOf'),
      next: 'leave',
    };
  if (status === 410)
    return {
      title: t('organization.invitationForm.thisInvitationIsNoLongerAvailable'),
      detail: t('organization.invitationForm.itExpiredWasRevokedOrHas'),
      next: 'leave',
    };
  return null;
}

/** The notch and perforated line that make the card read as a pass. */
function Perforation() {
  const notch =
    'absolute -top-2.5 size-5 rotate-45 rounded-full border border-base-300 bg-base-200';
  return (
    <div aria-hidden className="relative">
      <div className="mx-5 border-t-2 border-dashed border-base-300" />
      <span className={cn(notch, '-left-2.5 border-b-transparent border-l-transparent')} />
      <span className={cn(notch, '-right-2.5 border-t-transparent border-r-transparent')} />
    </div>
  );
}

const leaveLink = (label: ReactNode, primary: boolean) => (
  <Link
    to="/organizations"
    replace
    className={cn('btn w-full', { 'btn-primary': primary, 'btn-ghost': !primary })}
  >
    {label}
  </Link>
);

/**
 * Accepts a Developer invitation from its link. Core can't describe an invitation before it is
 * accepted, so this explains the role instead of naming the organization. The token is a
 * credential, so it is never shown. Every team member has a verified phone number, so an account
 * without one verifies it here first (`PHONE_REQUIRED`); the same link then works.
 */
export function InvitationForm({ token }: { token: string }) {
  const { identity, signOut } = useAuth();
  const accept = useAcceptInvitation();
  const navigate = useNavigate();
  const onboarding = useOnboarding();
  const problem = TOKEN.test(token) ? problemOf(accept.error) : INVALID;
  const phoneVerified = !!onboarding.data?.phoneVerifiedAt;
  // Asked before accepting when the account has none, or when Core refused for want of one.
  const needsPhone =
    !problem && !phoneVerified && (!!onboarding.data || phoneRequired(accept.error));
  const failed = !!accept.error && !problem && !phoneRequired(accept.error);
  const user = identity?.user;

  return (
    <article className="rounded-box border border-base-300 bg-base-100 shadow-sm">
      <div className="flex flex-col gap-4 p-6">
        <div className="mb-2">
          <h1 className="text-2xl font-bold tracking-tight">
            {problem?.title ?? t('organization.invitationForm.youreInvited')}
          </h1>
          <p className="mt-1 text-sm opacity-70" role={problem ? 'alert' : undefined}>
            {problem?.detail ?? t('organization.invitationForm.joinAnOrganizationOnOctapAs')}
          </p>
        </div>

        {!problem && (
          <ul className="flex flex-col gap-2.5 text-sm">
            {CAN_DO.map(({ icon: ItemIcon, text }) => (
              <li key={text} className="flex items-start gap-2.5">
                <ItemIcon size={18} className="mt-px shrink-0 text-primary" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        )}
      </div>

      <Perforation />

      <div className="flex flex-col gap-4 p-6">
        {user && (
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
            >
              {initials(user.fullName)}
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="text-xs opacity-60">{t('organization.invitationForm.signedInAs')}</p>
              <p className="truncate font-medium" title={user.email}>
                {user.email}
              </p>
            </div>
            {problem?.next !== 'switch' && (
              <Button className="btn-ghost btn-xs min-w-0 shrink-0" onClick={signOut}>
                {t('organization.invitationForm.switch')}
              </Button>
            )}
          </div>
        )}

        {failed && (
          <p role="alert" className="flex items-start gap-2 text-sm text-error">
            <WarningCircle size={18} weight="fill" className="mt-px shrink-0" aria-hidden />
            {t('organization.invitationForm.couldntAcceptTheInvitationCheckYour')}
          </p>
        )}

        {problem?.next === 'switch' ? (
          <div className="flex flex-col gap-1">
            <Button className="btn-primary w-full" onClick={signOut}>
              {t('organization.invitationForm.useAnotherAccount')}
            </Button>
            {leaveLink(t('organization.invitationForm.notNow'), false)}
          </div>
        ) : problem ? (
          leaveLink(t('organization.invitationForm.goToOrganizations'), true)
        ) : needsPhone ? (
          <section className="flex flex-col gap-3" aria-labelledby="invitation-phone">
            <div>
              <h2 id="invitation-phone" className="font-semibold">
                {t('organization.invitationForm.verifyYourPhoneToJoin')}
              </h2>
              <p className="mt-1 text-sm opacity-70">
                {t('organization.invitationForm.everyTeamMemberHasAPhone')}
              </p>
            </div>
            <PhoneVerification />
            {leaveLink(t('organization.invitationForm.notNow'), false)}
          </section>
        ) : (
          <div className="flex flex-col gap-1">
            <Button
              className="btn-primary w-full"
              loading={accept.isPending}
              onClick={() =>
                accept.mutate(token, {
                  onSuccess: (organization) => {
                    notify.success(
                      t('organization.invitationForm.invitationAccepted'),
                      organization
                        ? t('organization.invitationForm.youveJoinedName', {
                            name: organization.name,
                          })
                        : undefined,
                    );
                    // Replaced, so going back can't return to a used invitation.
                    navigate(organization ? dashboardPath(organization) : '/organizations', {
                      replace: true,
                    });
                  },
                })
              }
            >
              {t('organization.invitationForm.acceptInvitation')}
            </Button>
            {leaveLink(t('organization.invitationForm.notNow'), false)}
          </div>
        )}
      </div>
    </article>
  );
}
