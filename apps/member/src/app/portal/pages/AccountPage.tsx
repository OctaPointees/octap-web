import { useState } from 'react';
import { ConfirmDialog, notify } from '@octap/shared/components';
import type { MemberPortalProgram } from '@octap/internal-sdk';
import { Card } from '@/app/layout/MemberShell';
import { useProfile, usePrograms, useStopSharingPhone } from '@/queries/portal';
import { PortalShell } from '../components/PortalShell';
import { PortalProblem, PortalSkeleton } from '../components/PortalStates';
import { ShopLogo } from '../components/ShopParts';
import { usePortalSession } from '../session';

/**
 * M4 Account. "Stop sharing" is the portal's only write: it takes back one shop's view of the
 * customer's phone number, and touches no points or vouchers. There is no undo here: sharing
 * again is done at the shop.
 */
export default function AccountPage() {
  const profile = useProfile();
  const programs = usePrograms();
  const { signOut } = usePortalSession();
  const stop = useStopSharingPhone();
  const [asking, setAsking] = useState<MemberPortalProgram | null>(null);

  if (profile.isError || programs.isError)
    return (
      <PortalShell>
        <PortalProblem
          onRetry={() => {
            void profile.refetch();
            void programs.refetch();
          }}
        />
      </PortalShell>
    );
  if (!profile.data || !programs.data)
    return (
      <PortalShell>
        <PortalSkeleton label="Loading your account" />
      </PortalShell>
    );

  const sharing = programs.data.programs.filter((program) => program.sharesPhone);

  function confirm() {
    if (!asking) return;
    const shop = asking.shop.name;
    stop.mutate(asking.membershipId, {
      onSuccess: () => {
        setAsking(null);
        notify.success(
          `${shop} can no longer see your phone number.`,
          `To share it again, do it at ${shop}.`,
        );
      },
      onError: () => {
        setAsking(null);
        notify.warning("We couldn't stop sharing right now.", 'Please try again in a moment.');
      },
    });
  }

  return (
    <PortalShell>
      <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-4">
          <Card>
            <div className="flex items-center gap-3">
              {profile.data.avatarUrl && (
                <img
                  src={profile.data.avatarUrl}
                  alt=""
                  className="size-12 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="min-w-0">
                <p className="font-semibold">{profile.data.displayName ?? 'Your Google account'}</p>
                {profile.data.email && (
                  <p className="truncate text-sm text-base-content/70">{profile.data.email}</p>
                )}
              </div>
            </div>
          </Card>
          <button type="button" className="btn btn-ghost min-h-11 self-start" onClick={signOut}>
            Sign out
          </button>
        </div>

        <Card className="lg:col-span-2">
          <div className="flex flex-col gap-1">
            <h2 className="font-semibold">Your phone number</h2>
            <p className="text-sm">{profile.data.phoneNumber ?? 'No phone number added.'}</p>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Shared with</h3>
            {sharing.length === 0 ? (
              <p className="text-sm text-base-content/70">
                You haven&apos;t shared your phone number with any shop.
              </p>
            ) : (
              <ul className="flex flex-col">
                {sharing.map((program) => (
                  <li
                    key={program.membershipId}
                    className="flex min-h-11 items-center gap-3 border-b border-base-300 py-2 last:border-b-0"
                  >
                    <ShopLogo shop={program.shop} size="sm" />
                    <span className="min-w-0 flex-1 truncate">{program.shop.name}</span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm min-h-11"
                      onClick={() => setAsking(program)}
                    >
                      Stop sharing
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={!!asking}
        onOpenChange={(open) => !open && !stop.isPending && setAsking(null)}
        title="Stop sharing your phone number?"
        description={
          asking
            ? `${asking.shop.name} will no longer see your phone number. Your points stay the same.`
            : ''
        }
        confirmLabel="Stop sharing"
        tone="error"
        loading={stop.isPending}
        onConfirm={confirm}
      />
    </PortalShell>
  );
}
