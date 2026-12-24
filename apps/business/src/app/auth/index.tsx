import { Navigate, useLocation } from 'react-router';
import { Fingerprint, Moon, ShieldCheck, Stack, Sun } from 'phosphor-react';
import { GoogleSignInForm, useAuth } from '@octap/shared/authentication';
import { useTheme } from '@octap/shared/components';
import LineWaves from '@/components/shared/LineWaves';
import { TERMS_URL } from '@/components/layout/docs';
import {
  useInvitationToken,
  type InvitationState,
} from '@/app/organization/hooks/useInvitationToken';
import { dashboardPath } from '@/app/organization/utils';
import { StatusBar } from '@/app/status/components/StatusBar';
import { returnPathOf } from './returnTo';
import { t } from '@octap/shared/i18n';
import { LanguageToggle } from '@octap/shared/language';

/** The brand's magenta into violet, for the lines behind the page. */
const WAVE_COLORS = ['#9f0261', '#d6338a', '#7c3aed'] as const;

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
    <section className="relative lg:flex hidden flex-col justify-between overflow-hidden p-12 m-8 rounded-box text-base-content col-span-3">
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
              <div className="h-fit rounded-box bg-primary/10 p-2.5 text-primary">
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
  const { dark, toggle } = useTheme();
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
        : // An Owner of a closed organization still finds it in the list, for its sealed records.
          organizations.length || identity.archivedOrganizations?.length
          ? '/organizations'
          : '/onboarding';
    return <Navigate to={to} replace />;
  }
  return (
    <div className="app-wrapper relative isolate flex flex-col">
      <LineWaves
        color1={WAVE_COLORS[0]}
        color2={WAVE_COLORS[1]}
        color3={WAVE_COLORS[2]}
        lightMode={!dark}
        // On a light page the lines read darker and busier; softer there.
        opacity={dark ? 1 : 0.55}
        edgeFade={0.4}
        className="absolute inset-0 -z-10"
      />
      <div className="grid min-h-0 flex-1 lg:grid-cols-5">
        <AuthenticationBrandPanel />

        <section className="relative m-4 flex place-center overflow-y-auto rounded-box border border-base-content/10 bg-base-100/60 p-6 backdrop-blur-xl col-span-2 lg:m-8 lg:ml-0">
          <LanguageToggle className="absolute top-6 right-6" />
          <div className="w-full max-w-md flex flex-col gap-6 scale-110">
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                {t('auth.auth.octapConsole')}
              </p>
              <h1 className="text-3xl font-bold mt-3">{t('auth.auth.signInWithGoogle')}</h1>
              <p className="text-sm opacity-70 mt-4">{t('auth.auth.signInToOctapWithYour')}</p>
            </div>

            <GoogleSignInForm />

            <p className="text-xs opacity-60">
              {t('auth.auth.bySigningInYouAgreeTo')}{' '}
              <a href={TERMS_URL} target="_blank" rel="noreferrer" className="link">
                {t('auth.auth.octapTerms')}
              </a>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={toggle}
            className="btn btn-ghost btn-sm absolute bottom-4 left-1/2 -translate-x-1/2 gap-2 font-medium opacity-75 hover:opacity-100"
          >
            {dark ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
            {dark ? t('auth.auth.lightMode') : t('auth.auth.darkMode')}
          </button>
        </section>
      </div>

      <StatusBar />
    </div>
  );
}
