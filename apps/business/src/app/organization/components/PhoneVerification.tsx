import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DeviceMobile } from 'phosphor-react';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { onboardingKey } from '../hooks/useOnboarding';

const field = 'flex flex-col gap-1.5 text-sm font-medium';

/**
 * The first onboarding step: a Vietnamese mobile number, confirmed with a 6-digit code by SMS.
 * Applying for an organization needs one, and a number belongs to one account only.
 */
export function PhoneVerification({ current }: { current?: string | null }) {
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
      notify.success(`We sent a code to ${sent.phoneNumber}`);
    } catch (cause) {
      notify.error(cause, 'The code could not be sent');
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
      notify.success('Phone number verified');
      setSentTo(null);
      setPhoneNumber('');
      await queryClient.invalidateQueries({ queryKey: onboardingKey });
    } catch (cause) {
      notify.error(cause, 'That code did not work');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="phone-verification"
      className="rounded-box border border-base-300 bg-base-100 p-5"
    >
      <h2 id="phone-verification" className="flex items-center gap-2 font-semibold">
        <DeviceMobile size={18} />{' '}
        {current ? 'Change your phone number' : 'Verify your phone number'}
      </h2>
      <p className="mt-1 text-sm opacity-70">
        {current
          ? `Your verified number is ${current}.`
          : 'Before you create an organization, confirm a Vietnamese mobile number. One number belongs to one OctaP account.'}
      </p>

      {sentTo ? (
        <form key="code" onSubmit={confirm} className="mt-4 grid max-w-sm gap-3">
          <label className={field}>
            Code sent to {sentTo}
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
              Verify
            </Button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => setSentTo(null)}
            >
              Use another number
            </button>
          </div>
        </form>
      ) : (
        <form key="number" onSubmit={send} className="mt-4 grid max-w-sm gap-3">
          <label className={field}>
            Mobile number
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
              Send code
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
