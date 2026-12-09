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

const PILLARS = [
  {
    icon: Stack,
    title: 'Your own program',
    text: 'Every business runs its own points, kept apart from everyone else’s.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified records',
    text: 'Every point and voucher is verified, and anyone can check it.',
  },
  {
    icon: Fingerprint,
    title: 'Nothing new to learn',
    text: 'Members sign in with Google. No wallet, no fees.',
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
        <span className="text-xl font-bold">OctaP Console</span>
      </div>
      <div className="relative max-w-lg">
        <h1 className="text-4xl leading-tight font-bold">
          Loyalty points your customers can trust.
        </h1>
        <p className="mt-4 opacity-75">
          Run a loyalty program with verified records, in an app your customers already know how to
          use.
        </p>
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
      <div className="relative text-xs opacity-50">© 2026 OctaPoint</div>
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

        <section className="flex place-center overflow-y-auto p-6 col-span-2">
          <div className="w-full max-w-md flex flex-col gap-6 scale-110">
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                OctaP Console
              </p>
              <h1 className="text-3xl font-bold mt-3">Sign in with Google</h1>
              <p className="text-sm opacity-70 mt-4">
                Use your Google account. Your organization and permissions are provided by OctaP
                Core.
              </p>
            </div>

            <GoogleSignInForm />

            <p className="text-xs opacity-60">
              By signing in you agree to the{' '}
              <Link to="/terms" target="_blank" className="link">
                OctaP Terms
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
