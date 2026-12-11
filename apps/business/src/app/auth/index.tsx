import { Link, Navigate, useLocation } from 'react-router';
import { Fingerprint, ShieldCheck, Stack } from 'phosphor-react';
import { GoogleSignInForm, useAuth } from '@octap/shared/authentication';
import {
  useInvitationToken,
  type InvitationState,
} from '@/app/organization/hooks/useInvitationToken';
import { dashboardPath } from '@/app/organization/utils';
import { StatusBar } from '@/app/status/components/StatusBar';
import { returnPathOf } from './returnTo';
import { t } from '@octap/shared/i18n';
import { LanguageToggle } from '@octap/shared/language';

const PILLARS = [
  {
    icon: Stack,
    get title() {
      return t('auth.auth.yourOwnProgram');
    },
    get text() {
      return t('auth.auth.everyBusinessRunsItsOwnPoints');
    },
  },
  {
    icon: ShieldCheck,
    get title() {
      return t('auth.auth.verifiedRecords');
    },
    get text() {
      return t('auth.auth.everyPointAndVoucherIsVerified');
    },
  },
  {
    icon: Fingerprint,
    get title() {
      return t('auth.auth.nothingNewToLearn');
    },
    get text() {
      return t('auth.auth.membersSignInWithGoogleNo');
    },
  },
];

function AuthenticationBrandPanel() {
  return (
    <section
      className="relative lg:flex hidden flex-col justify-between overflow-hidden p-12 m-8 rounded-box text-white col-span-3"
      style={{ background: "url('/display/auth.png')", backgroundSize: 'cover' }}
    >
      <div className="relative flex items-center gap-3">
        <div className="size-14 rounded-box bg-primary p-2">
          <img src="/icons/logo_dark.png" className="w-full" alt="" />
        </div>
        <span className="text-xl font-bold">{t('auth.auth.octapConsole')}</span>
      </div>
      <div className="relative max-w-lg">
        <h1 className="text-4xl leading-tight font-bold">
          {t('auth.auth.loyaltyPointsYourCustomersCanTrust')}
        </h1>
        <p className="mt-4 opacity-75">{t('auth.auth.runALoyaltyProgramWithVerified')}</p>
        <ul className="mt-10 flex flex-col gap-6">
          {PILLARS.map((p) => (
            <li key={p.title} className="flex gap-4">
              <div className="h-fit rounded-box bg-white/10 p-2.5">
                <p.icon size={22} />
              </div>
              <div>
                <div className="font-semibold">{p.title}</div>
                <div className="text-sm opacity-70">{p.text}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="relative text-xs opacity-50">{t('auth.auth.s2026Octapoint')}</div>
    </section>
  );
}
/** The business login page: the brand panel and the shared Google sign-in form. */
export default function AuthenticationEntryPoint() {
  const { identity } = useAuth();
  const location = useLocation();
  // Invitation links point here (`/?invitation=…`); the token goes on to onboarding in router
  // state, never in the URL.
  const invitation = useInvitationToken({ redirecting: !!identity });
  if (identity) {
    if (invitation) {
      return <Navigate to="/onboarding" state={{ invitation } satisfies InvitationState} replace />;
    }
    // Back to the page the sign-in interrupted, such as a member an AI app linked to.
    const back = returnPathOf(location.state);
    if (back) return <Navigate to={back} replace />;
    const organizations = identity.organizations;
    const to =
      organizations.length === 1
        ? dashboardPath(organizations[0])
        : organizations.length
          ? '/organizations'
          : '/onboarding';
    return <Navigate to={to} replace />;
  }
  return (
    <div className="app-wrapper flex flex-col">
      <div className="grid min-h-0 flex-1 lg:grid-cols-5">
        <AuthenticationBrandPanel />

        <section className="relative flex place-center overflow-y-auto p-6 col-span-2">
          <LanguageToggle className="absolute top-6 right-6" />
          <div className="w-full max-w-md flex flex-col gap-6 scale-110">
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                {t('auth.auth.octapConsole')}
              </p>
              <h1 className="text-3xl font-bold mt-3">{t('auth.auth.signInWithGoogle')}</h1>
              <p className="text-sm opacity-70 mt-4">
                {t('auth.auth.useYourGoogleAccountYourOrganization')}
              </p>
            </div>

            <GoogleSignInForm />

            <p className="text-xs opacity-60">
              {t('auth.auth.bySigningInYouAgreeTo')}{' '}
              <Link to="/terms" target="_blank" className="link">
                {t('auth.auth.octapTerms')}
              </Link>
              .
            </p>
          </div>
        </section>
      </div>

      <StatusBar />
    </div>
  );
}
