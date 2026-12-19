import { useState } from 'react';
import { format } from 'date-fns';
import { Button, Modal } from '@octap/shared/components';
import { CopyButton, FormField, TextInput } from '@/components/shared/Controls';
import { cn } from '@/utils/cn';
import { useInvite, type InvitePersona } from '../hooks/useTeam';
import { dateFnsLocale, t } from '@octap/shared/i18n';

/**
 * Invites a Business Developer or an Owner by email, then shows the one-time invitation link. An
 * Owner's invitation asks for a code from the inviting Owner's email first, as Make Owner does. Where email is set up,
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
  const invite = useInvite();
  const [email, setEmail] = useState('');
  const [persona, setPersona] = useState<InvitePersona>('BUSINESS_DEVELOPER');
  const created = invite.data;
  const link = created ? `${window.location.origin}/?invitation=${created.token}` : '';

  const close = (next: boolean) => {
    if (!next && created) onInvited(created.id);
    onOpenChange(next);
  };
  // After the close animation, so the link doesn't flip back to the form as it slides away.
  const reset = () => {
    setEmail('');
    setPersona('BUSINESS_DEVELOPER');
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
          : t('team.inviteDialog.inviteSomeone')
      }
      description={
        created
          ? t('team.inviteDialog.linkLineWorksOnce', {
              line: sentLine(created.email, created.emailDelivery),
              value: format(new Date(created.expiresAt), 'PP', { locale: dateFnsLocale() }),
            })
          : t('team.inviteDialog.chooseTheirRole')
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
            invite.mutate({ email: email.trim(), persona });
          }}
          className="flex flex-col gap-4"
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
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-1.5 text-sm font-medium">{t('team.inviteDialog.role')}</legend>
            {(
              [
                ['BUSINESS_DEVELOPER', 'developer', 'theyJoinAsADeveloperApi'],
                ['BUSINESS_OWNER', 'owner', 'ownerHint'],
              ] as const
            ).map(([value, label, hint]) => (
              <label
                key={value}
                className={cn('flex gap-3 rounded-field border p-3 transition-colors', {
                  'border-primary bg-primary/10': persona === value,
                  'cursor-pointer border-base-300 hover:border-base-content/30': persona !== value,
                })}
              >
                <input
                  type="radio"
                  name="invite-persona"
                  className="radio radio-primary radio-sm mt-0.5"
                  checked={persona === value}
                  onChange={() => setPersona(value)}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">
                    {t(`team.inviteDialog.${label}`)}
                  </span>
                  <span className="mt-0.5 block text-xs opacity-65">
                    {t(`team.inviteDialog.${hint}`)}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        </form>
      )}
    </Modal>
  );
}
