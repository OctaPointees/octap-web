import { useState } from 'react';
import { ConfirmDialog, notify } from '@octap/shared/components';
import type { MemberPortalProgram } from '@octap/internal-sdk';
import { Card } from '@/app/layout/MemberShell';
import { useProfile, usePrograms, useStopSharingPhone } from '@/queries/portal';
import { PortalShell } from '../components/PortalShell';
import { PortalProblem, PortalSkeleton } from '../components/PortalStates';
import { ShopLogo } from '../components/ShopParts';
import { usePortalSession } from '../session';
import { t } from '@octap/shared/i18n';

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
        <PortalSkeleton label={t('portal.accountPage.loadingYourAccount')} />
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
          t('portal.accountPage.shopCanNoLongerSeeYour', {
            shop: shop,
          }),
          t('portal.accountPage.toShareItAgainDoIt', {
            shop: shop,
          }),
        );
      },
      onError: () => {
        setAsking(null);
        notify.warning(
          t('portal.accountPage.weCouldntStopSharingRightNow'),
          t('portal.accountPage.pleaseTryAgainInAMoment'),
        );
      },
    });
  }

  return (
    <PortalShell>
      <h1 className="text-2xl font-semibold tracking-tight">{t('portal.accountPage.account')}</h1>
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
                <p className="font-semibold">
                  {profile.data.displayName ?? t('portal.accountPage.yourGoogleAccount')}
                </p>
                {profile.data.email && (
                  <p className="truncate text-sm text-base-content/70">{profile.data.email}</p>
                )}
              </div>
            </div>
          </Card>
          <button type="button" className="btn btn-ghost min-h-11 self-start" onClick={signOut}>
            {t('portal.accountPage.signOut')}
          </button>
        </div>

        <Card className="lg:col-span-2">
          <div className="flex flex-col gap-1">
            <h2 className="font-semibold">{t('portal.accountPage.yourPhoneNumber')}</h2>
            <p className="text-sm">
              {profile.data.phoneNumber ?? t('portal.accountPage.noPhoneNumberAdded')}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">{t('portal.accountPage.sharedWith')}</h3>
            {sharing.length === 0 ? (
              <p className="text-sm text-base-content/70">
                {t('portal.accountPage.youHaventSharedYourPhoneNumber')}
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
                      {t('portal.accountPage.stopSharing')}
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
        title={t('portal.accountPage.stopSharingYourPhoneNumber')}
        description={
          asking
            ? t('portal.accountPage.nameWillNoLongerSeeYour', {
                name: asking.shop.name,
              })
            : ''
        }
        confirmLabel={t('portal.accountPage.stopSharing')}
        tone="error"
        loading={stop.isPending}
        onConfirm={confirm}
      />
    </PortalShell>
  );
}
