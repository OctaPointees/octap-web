import { Flask, Warning } from 'phosphor-react';
import { AccountControls, GoogleSignInForm, useAuth } from '@octap/shared/authentication';
import { Button } from '@octap/shared/components';
import { useDeliveryStatus } from './hooks';
import { Messages } from './Messages';
import { SendCode } from './SendCode';

const ENVIRONMENT = import.meta.env.VITE_ENVIRONMENT ?? 'local';

function Shell({ children, signedIn }: { children: React.ReactNode; signedIn: boolean }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img src="/favicon.svg" className="size-9" alt="" />
          <div>
            <h1 className="text-xl font-bold">Test messages</h1>
            <p className="text-xs opacity-60">OctaP internal · {ENVIRONMENT}</p>
          </div>
        </div>
        {signedIn && <AccountControls />}
      </header>
      <div role="note" className="alert alert-warning alert-soft text-sm">
        <Flask size={18} aria-hidden />
        <span>
          Dev and staging only. Codes here are never sent: Core keeps each SMS and email as a test
          message instead, for System Admins to read.
        </span>
      </div>
      {children}
    </div>
  );
}

/** Signed in as a System Admin, on a Core that mock-delivers codes: the page itself. */
function Workspace() {
  const status = useDeliveryStatus();
  if (status.isPending)
    return (
      <div className="flex justify-center py-24">
        <span className="loading loading-spinner loading-lg" aria-label="Checking Core" />
      </div>
    );
  if (status.error)
    return (
      <div role="alert" className="alert alert-error alert-soft">
        <span>{status.error instanceof Error ? status.error.message : "Couldn't reach Core."}</span>
        <Button className="btn-sm" onClick={() => void status.refetch()}>
          Try again
        </Button>
      </div>
    );
  if (status.data.delivery === 'off')
    return (
      <div className="card bg-base-100 shadow-xs">
        <div className="card-body items-center py-16 text-center">
          <h2 className="card-title">Codes aren't mock-delivered on this Core</h2>
          <p className="max-w-md text-sm opacity-70">
            Set <code>OTP_DELIVERY=mock</code> and <code>OTP_CODE_KEY</code> on Core to keep codes
            as test messages. Core refuses mock delivery on mainnet.
          </p>
        </div>
      </div>
    );
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <SendCode />
      <Messages />
    </div>
  );
}

export default function App() {
  const { identity, resuming, signOut } = useAuth();

  if (resuming)
    return (
      <Shell signedIn={false}>
        <div className="flex justify-center py-24">
          <span className="loading loading-spinner loading-lg" aria-label="Signing you in again" />
        </div>
      </Shell>
    );

  if (!identity)
    return (
      <Shell signedIn={false}>
        <div className="card mx-auto w-full max-w-md bg-base-100 shadow-xs">
          <div className="card-body gap-4">
            <h2 className="card-title">Sign in</h2>
            <p className="text-sm opacity-70">With the Google account of a System Admin.</p>
            <GoogleSignInForm />
          </div>
        </div>
      </Shell>
    );

  if (identity.user.systemRole !== 'SYSTEM_ADMIN')
    return (
      <Shell signedIn>
        <div className="card mx-auto w-full max-w-md bg-base-100 shadow-xs">
          <div className="card-body items-center gap-3 text-center">
            <Warning size={48} className="text-error" aria-hidden />
            <h2 className="card-title">System Admins only</h2>
            <p className="text-sm opacity-70">This account can't read test messages.</p>
            <Button className="btn-primary btn-sm" onClick={signOut}>
              Sign out
            </Button>
          </div>
        </div>
      </Shell>
    );

  return (
    <Shell signedIn>
      <Workspace />
    </Shell>
  );
}
