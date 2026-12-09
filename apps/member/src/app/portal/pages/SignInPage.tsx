import { useState } from 'react';
import { Gift } from 'phosphor-react';
import { Card, MemberShell } from '@/app/layout/MemberShell';
import { usePortalSession } from '../session';

/** M0: the portal's front door. Read-only, and only the customer sees it. */
export default function SignInPage() {
  const { reason, signIn } = usePortalSession();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setProblem(null);
    const outcome = await signIn();
    setBusy(false);
    if (outcome.kind === 'blocked')
      setProblem(
        'Your browser blocked the sign-in window. Allow pop-ups for this page and try again.',
      );
    else if (outcome.kind === 'failed') setProblem(outcome.message);
    // Closing the Google window is not an error: the customer simply stays here.
  }

  if (reason === 'no-rewards') return <NoRewards busy={busy} problem={problem} onSwitch={start} />;

  return (
    <MemberShell width="narrow">
      <div className="flex flex-1 flex-col justify-center gap-6 py-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <img src="/favicon.svg" alt="OctaP" className="size-14" />
          <h1 className="text-2xl font-semibold tracking-tight">All your rewards in one place</h1>
          <p className="text-base-content/70">
            See your points and vouchers at every shop that uses OctaP.
          </p>
        </div>
        {reason === 'expired' && (
          <p className="rounded-box bg-info/10 px-4 py-3 text-center text-sm" role="status">
            Please sign in again.
          </p>
        )}
        <Card>
          <button
            type="button"
            className="btn btn-primary btn-lg min-h-12 w-full"
            onClick={start}
            disabled={busy}
          >
            {busy && <span className="loading loading-spinner loading-sm" aria-hidden />}
            Continue with Google
          </button>
          {problem && (
            <p className="text-sm text-error" role="alert">
              {problem}
            </p>
          )}
          <div className="flex flex-col gap-2 text-sm text-base-content/70">
            <p>Only you can see this page. It&apos;s read-only: nothing here spends your points.</p>
            <p>Use the same Google account you use at the shop.</p>
          </div>
        </Card>
      </div>
    </MemberShell>
  );
}

/** A Google account that is a member at no shop: the portal enrols nobody, so it is empty. */
function NoRewards({
  busy,
  problem,
  onSwitch,
}: {
  busy: boolean;
  problem: string | null;
  onSwitch: () => void;
}) {
  return (
    <MemberShell width="narrow">
      <Card>
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <Gift size={40} className="text-base-content/50" aria-hidden />
          <h1 className="text-lg font-semibold">No rewards yet</h1>
          <p className="text-sm text-base-content/70">
            When you join a shop&apos;s rewards with this Google account, it shows up here.
          </p>
          <button
            type="button"
            className="btn btn-outline min-h-11"
            onClick={onSwitch}
            disabled={busy}
          >
            Use a different Google account
          </button>
          {problem && (
            <p className="text-sm text-error" role="alert">
              {problem}
            </p>
          )}
        </div>
      </Card>
    </MemberShell>
  );
}
