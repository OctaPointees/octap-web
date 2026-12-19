import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { EnvelopeSimple } from 'phosphor-react';
import { Button, ConfirmDialog, useExitValue } from '@octap/shared/components';
import { StatusBadge } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { fmtDate, fmtDateTime } from '@/utils/format';
import { useResendInvitation, useRevokeInvitation, type Invitation } from '../hooks/useTeam';
import { TeamCard, TeamCardMessage, TeamCardLoader } from './TeamCard';
import { dateFnsLocale, t } from '@octap/shared/i18n';

/** Where the invitation email is, after the expiry line. Nothing when Core sends no email. */
function EmailLine({ delivery }: { delivery: Invitation['emailDelivery'] }) {
  if (!delivery) return null;
  return delivery === 'SENT' ? (
    <> · {t('team.invitationsCard.emailSent')}</>
  ) : delivery === 'SENDING' ? (
    <> · {t('team.invitationsCard.sendingEmail')}</>
  ) : (
    <span className="text-error"> · {t('team.invitationsCard.emailFailed')}</span>
  );
}

/**
 * Pending invitations up front, with resend (where Core emails them) and revoke; accepted, revoked
 * and expired ones folded away.
 */
export function InvitationsCard({
  invitations,
  loading,
  error,
  onRetry,
  isHighlighted,
}: {
  invitations?: Invitation[];
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  isHighlighted: (id: string) => boolean;
}) {
  const revoke = useRevokeInvitation();
  const resend = useResendInvitation();
  const resendingId = resend.isPending ? resend.variables.id : null;
  const [revoking, setRevoking] = useState<Invitation | null>(null);
  const revokingShown = useExitValue(revoking);
  const pending = invitations?.filter((invite) => invite.status === 'PENDING') ?? [];
  const past = invitations?.filter((invite) => invite.status !== 'PENDING') ?? [];
  const busyWith = revoke.isPending ? revoke.variables.id : null;

  return (
    <TeamCard
      title={t('team.invitationsCard.pendingInvitations')}
      count={invitations ? pending.length : undefined}
    >
      {loading ? (
        <TeamCardLoader label={t('team.invitationsCard.loadingInvitations')} />
      ) : error ? (
        <TeamCardMessage error={error} onRetry={onRetry} />
      ) : (
        <>
          {pending.length === 0 ? (
            <p className="px-5 py-6 text-center text-sm opacity-60">
              {t('team.invitationsCard.noPendingInvitationsInviteADeveloper')}
            </p>
          ) : (
            <ul className="animate-reveal divide-y divide-base-300">
              {pending.map((invite) => (
                <li
                  key={invite.id}
                  className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3', {
                    'animate-flash-row': isHighlighted(invite.id),
                  })}
                >
                  <span
                    aria-hidden
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border border-dashed border-base-300 text-base-content/60"
                  >
                    <EnvelopeSimple size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{invite.email}</p>
                    <p className="text-sm opacity-65" title={fmtDateTime(invite.expiresAt)}>
                      {t(
                        invite.persona === 'BUSINESS_OWNER'
                          ? 'team.invitationsCard.ownerExpiresValue'
                          : 'team.invitationsCard.developerExpiresValue',
                        {
                          value: formatDistanceToNow(new Date(invite.expiresAt), {
                            addSuffix: true,
                            locale: dateFnsLocale(),
                          }),
                        },
                      )}
                      <EmailLine delivery={invite.emailDelivery} />
                    </p>
                  </div>
                  <StatusBadge status="pending" />
                  <div className="flex justify-end gap-1">
                    {invite.emailDelivery && (
                      <Button
                        className="btn-ghost btn-sm"
                        loading={resendingId === invite.id}
                        // A queued email may wait hours between retries: a new link is always fine,
                        // Core stops the old one. Only a resend already running holds it.
                        disabled={!!resendingId}
                        title={t('team.invitationsCard.resendTitle')}
                        onClick={() => resend.mutate(invite)}
                      >
                        {t('team.invitationsCard.resend')}
                      </Button>
                    )}
                    <Button
                      className="btn-ghost btn-sm text-error"
                      loading={busyWith === invite.id}
                      disabled={!!busyWith}
                      onClick={() => setRevoking(invite)}
                    >
                      {t('team.invitationsCard.revoke')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {past.length > 0 && (
            <details className="group border-t border-base-300">
              <summary className="cursor-pointer list-none px-5 py-3 text-sm opacity-70 hover:opacity-100">
                <span className="group-open:hidden">{t('team.invitationsCard.show')}</span>
                <span className="hidden group-open:inline">
                  {t('team.invitationsCard.hide')}
                </span>{' '}
                {t('team.invitationsCard.pastInvitationsLength', {
                  length: past.length,
                })}
              </summary>
              <ul className="divide-y divide-base-300 border-t border-base-300">
                {past.map((invite) => (
                  <li
                    key={invite.id}
                    className="flex items-center gap-4 px-5 py-2.5 text-sm opacity-75"
                  >
                    <span className="min-w-0 flex-1 truncate">{invite.email}</span>
                    {/* Core keeps no time for an accept or a revoke: only an expiry has a date. */}
                    {invite.status === 'EXPIRED' && (
                      <span className="opacity-70">
                        {t('team.invitationsCard.expiredOn', { date: fmtDate(invite.expiresAt) })}
                      </span>
                    )}
                    <StatusBadge status={invite.status.toLowerCase()} />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      <ConfirmDialog
        open={!!revoking}
        onOpenChange={(open) => !open && setRevoking(null)}
        title={t('team.invitationsCard.revokeThisInvitation')}
        description={
          revokingShown?.email
            ? t('team.invitationsCard.theLinkSentToValueStops', { value: revokingShown.email })
            : t('team.invitationsCard.theLinkSentToThisAddressStops')
        }
        confirmLabel={t('team.invitationsCard.revoke')}
        tone="error"
        loading={revoke.isPending}
        onConfirm={() =>
          revoking && revoke.mutate(revoking, { onSuccess: () => setRevoking(null) })
        }
      />
    </TeamCard>
  );
}
