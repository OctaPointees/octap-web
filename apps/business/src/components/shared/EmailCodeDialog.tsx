import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { OctapError } from '@octap/internal-sdk';
import { Button, Modal } from '@octap/shared/components';
import { setEmailCodeHandler, unwrap, useAuth } from '@octap/shared/authentication';
import { t } from '@octap/shared/i18n';
import { FormField, TextInput } from '@/components/shared/Controls';

/** One ask: the organization, and how to tell the refused requests the outcome. */
interface Ask {
  organizationId: string;
  settle: (done: boolean) => void;
  done: Promise<boolean>;
}

/**
 * The code Core asks for before a change that affects customers (`EMAIL_CODE_REQUIRED`): sent to the
 * user's own sign-in email, typed here, and checked. Mounted once; the API client opens it for any
 * refused change and sends that change again once the code checked out, so a page needs nothing of
 * its own. Changes refused at the same time wait for the same code.
 */
export function EmailCodeDialog() {
  const { api } = useAuth();
  const formId = useId();
  const ask = useRef<Ask | null>(null);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  async function send(organization: string) {
    setSending(true);
    setError('');
    try {
      const sent = await unwrap(api.console.sendEmailCode({ organizationId: organization }));
      setSentTo(sent.sentTo);
    } catch (cause) {
      setError(messageOf(cause, t('common.emailCode.notSent')));
    } finally {
      setSending(false);
    }
  }

  useEffect(
    () =>
      setEmailCodeHandler((organization) => {
        if (ask.current?.organizationId === organization) return ask.current.done;
        // Another organization's ask still open: it gives up, this one takes its place.
        ask.current?.settle(false);
        let settle: (done: boolean) => void = () => undefined;
        const done = new Promise<boolean>((resolve) => (settle = resolve));
        ask.current = { organizationId: organization, settle, done };
        setOrganizationId(organization);
        setSentTo(null);
        setCode('');
        void send(organization);
        return done;
      }),
    // `api` changes only with the signed-in user, who starts with no ask open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [api],
  );

  function finish(done: boolean) {
    ask.current?.settle(done);
    ask.current = null;
    setOrganizationId(null);
  }

  async function check(event: FormEvent) {
    event.preventDefault();
    if (!organizationId) return;
    if (!/^\d{6}$/.test(code)) return setError(t('common.emailCode.typeSixDigits'));
    setChecking(true);
    setError('');
    try {
      await unwrap(api.console.verifyEmailCode({ organizationId, body: { code } }));
      finish(true);
    } catch (cause) {
      setError(messageOf(cause, t('common.emailCode.wrongCode')));
    } finally {
      setChecking(false);
    }
  }

  return (
    <Modal
      open={organizationId !== null}
      onOpenChange={(open) => !open && !checking && finish(false)}
      onExited={() => {
        setCode('');
        setError('');
        setSentTo(null);
      }}
      size="sm"
      title={t('common.emailCode.title')}
      description={t('common.emailCode.description')}
      footer={
        <>
          <Button className="btn-ghost" disabled={checking} onClick={() => finish(false)}>
            {t('common.emailCode.cancel')}
          </Button>
          <Button type="submit" form={formId} className="btn-primary" loading={checking}>
            {t('common.emailCode.confirm')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(event) => void check(event)} className="flex flex-col gap-3">
        <FormField
          label={
            sentTo ? t('common.emailCode.sentTo', { email: sentTo }) : t('common.emailCode.sending')
          }
        >
          <TextInput
            className="w-40 font-mono tracking-widest"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          />
        </FormField>
        <div>
          <Button
            className="btn-sm btn-ghost"
            loading={sending}
            disabled={!organizationId}
            onClick={() => organizationId && void send(organizationId)}
          >
            {t('common.emailCode.sendAgain')}
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

/** Core's own message (a wait before asking again, codes not set up), or `fallback`. */
function messageOf(cause: unknown, fallback: string): string {
  return cause instanceof OctapError && cause.status !== null && cause.message
    ? cause.message
    : fallback;
}
