import { useState } from 'react';
import { format } from 'date-fns';
import { Button, Modal } from '@octap/shared/components';
import { CopyButton, FormField, TextInput } from '@/components/shared/Controls';
import { useInviteDeveloper } from '../hooks/useTeam';
import { dateFnsLocale, t } from '@octap/shared/i18n';

/**
 * Invites a Developer by email, then shows the one-time invitation link. Where email is set up,
 * Core also emails it, and says whether it went out yet; the link is still shown, only here, until
 * the dialog closes, so the Owner can send it another way.
 */
/** What happened to the link: emailed, on its way, or only here to send by hand. */
function sentLine(email: string, delivery: 'SENDING' | 'SENT' | 'FAILED' | null): string {
  if (delivery === 'SENT') return t('team.inviteDialog.emailedLink', { email });
  if (delivery === 'SENDING') return t('team.inviteDialog.emailingLink', { email });
  if (delivery === 'FAILED') return t('team.inviteDialog.emailFailed', { email });
  return t('team.inviteDialog.sendThisLink', { email });
}

export function InviteDialog({
  open,
  onOpenChange,
  onInvited,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Once the link has been shown and the dialog is closing. */
  onInvited: (id: string) => void;
}) {
  const invite = useInviteDeveloper();
  const [email, setEmail] = useState('');
  const created = invite.data;
  const link = created ? `${window.location.origin}/?invitation=${created.token}` : '';

  const close = (next: boolean) => {
    if (!next && created) onInvited(created.id);
    onOpenChange(next);
  };
  // After the close animation, so the link doesn't flip back to the form as it slides away.
  const reset = () => {
    setEmail('');
    invite.reset();
  };

  return (
    <Modal
      open={open}
      onOpenChange={close}
      onExited={reset}
      title={
        created
          ? created.emailDelivery
            ? t('team.inviteDialog.invitationSent')
            : t('team.inviteDialog.invitationCreated')
          : t('team.inviteDialog.inviteADeveloper')
      }
      description={
        created
          ? t('team.inviteDialog.linkLineWorksOnce', {
              line: sentLine(created.email, created.emailDelivery),
              value: format(new Date(created.expiresAt), 'PP', { locale: dateFnsLocale() }),
            })
          : t('team.inviteDialog.theyJoinAsADeveloperApi')
      }
      footer={
        created ? (
          <Button className="btn-primary" onClick={() => close(false)}>
            {t('team.inviteDialog.done')}
          </Button>
        ) : (
          <>
            <Button className="btn-ghost" onClick={() => close(false)}>
              {t('team.inviteDialog.cancel')}
            </Button>
            <Button
              type="submit"
              form="invite-developer"
              className="btn-primary"
              loading={invite.isPending}
            >
              {t('team.inviteDialog.sendInvitation')}
            </Button>
          </>
        )
      }
    >
      {created ? (
        <div className="flex items-center gap-2 rounded-field border border-base-300 bg-base-200/60 p-2">
          <input
            aria-label={t('team.inviteDialog.invitationLink')}
            className="min-w-0 flex-1 bg-transparent px-1 font-mono text-sm outline-none"
            readOnly
            value={link}
            onFocus={(event) => event.target.select()}
          />
          <CopyButton value={link} label={t('team.inviteDialog.copy')} />
        </div>
      ) : (
        <form
          id="invite-developer"
          onSubmit={(event) => {
            event.preventDefault();
            invite.mutate(email.trim());
          }}
        >
          <FormField
            label={t('team.inviteDialog.developerEmail')}
            hint={t('team.inviteDialog.useTheGoogleAccountTheySign')}
          >
            <TextInput
              type="email"
              required
              autoFocus
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t('team.inviteDialog.nameCompanyCom')}
            />
          </FormField>
        </form>
      )}
    </Modal>
  );
}
