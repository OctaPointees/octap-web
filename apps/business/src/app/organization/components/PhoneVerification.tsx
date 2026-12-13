import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { onboardingKey } from '../hooks/useOnboarding';

const field = 'flex flex-col gap-1.5 text-sm font-medium';

/**
 * The phone step of the first setup: a Vietnamese mobile number, confirmed with a 6-digit code by
 * SMS. Creating an organization needs one, and a number belongs to one account only. Once it is
 * confirmed, the onboarding query reads the number again and the step moves on.
 */
export function PhoneVerification() {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const sent = await unwrap(api.console.sendPhoneCode({ phoneNumber }));
      setSentTo(sent.phoneNumber);
      setCode('');
      notify.success(t('organization.phoneVerification.weSentACode', { phone: sent.phoneNumber }));
    } catch (cause) {
      notify.error(cause, t('organization.phoneVerification.theCodeCouldNotBeSent'));
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sentTo) return;
    setBusy(true);
    try {
      await unwrap(api.console.verifyPhone({ phoneNumber: sentTo, code: code.trim() }));
      notify.success(t('organization.phoneVerification.phoneNumberVerified'));
      setSentTo(null);
      setPhoneNumber('');
      await queryClient.invalidateQueries({ queryKey: onboardingKey });
    } catch (cause) {
      notify.error(cause, t('organization.phoneVerification.thatCodeDidNotWork'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm opacity-70">
        {t('organization.phoneVerification.oneNumberOneAccount')}
      </p>
      {sentTo ? (
        <form key="code" onSubmit={confirm} className="grid max-w-sm gap-3">
          <label className={field}>
            {t('organization.phoneVerification.codeSentTo', { phone: sentTo })}
            <input
              className="input w-full font-normal tracking-widest"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
            />
          </label>
          <div className="flex gap-2">
            <Button className="btn-primary" loading={busy} type="submit">
              {t('organization.phoneVerification.verify')}
            </Button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => setSentTo(null)}
            >
              {t('organization.phoneVerification.useAnotherNumber')}
            </button>
          </div>
        </form>
      ) : (
        <form key="number" onSubmit={send} className="grid max-w-sm gap-3">
          <label className={field}>
            {t('organization.phoneVerification.mobileNumber')}
            <input
              className="input w-full font-normal"
              name="phoneNumber"
              type="tel"
              autoComplete="tel"
              placeholder="0912 345 678"
              required
              value={phoneNumber}
              onChange={(event) => setPhoneNumber(event.target.value)}
            />
          </label>
          <div>
            <Button className="btn-primary" loading={busy} type="submit">
              {t('organization.phoneVerification.sendCode')}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
