import { useState, type FormEvent } from 'react';
import { CheckCircle, PaperPlaneTilt, XCircle } from 'phosphor-react';
import type { OneTimeCodeChannel } from '@octap/internal-sdk';
import { Button, notify } from '@octap/shared/components';
import { useSendTestCode, useVerifyTestCode } from './hooks';

const PLACEHOLDER: Record<OneTimeCodeChannel, string> = {
  SMS: '0912 345 678',
  EMAIL: 'someone@example.com',
};

/**
 * Sends a `TEST` code to a phone number or an email address, then checks one, as a sign-up form
 * would. The code itself shows up in the list, as it would arrive by SMS or email.
 */
export function SendCode() {
  const [channel, setChannel] = useState<OneTimeCodeChannel>('SMS');
  const [destination, setDestination] = useState('');
  const [code, setCode] = useState('');
  const send = useSendTestCode();
  const verify = useVerifyTestCode();
  // The destination as Core keeps it, from the last send that worked: a resend refused (a 429 within
  // 60 seconds) keeps it, since the earlier code still works.
  const [sent, setSent] = useState<NonNullable<typeof send.data> | null>(null);

  const onSend = (event: FormEvent) => {
    event.preventDefault();
    send.mutate(
      { channel, destination },
      {
        onSuccess: (result) => {
          setSent(result);
          verify.reset();
          setCode('');
          notify.success('Code sent', `To ${result.destination}. It shows in the list.`);
        },
        onError: (error) => notify.error(error, "Couldn't send a code"),
      },
    );
  };

  const onVerify = (event: FormEvent) => {
    event.preventDefault();
    if (!sent) return;
    verify.mutate(
      { channel: sent.channel, destination: sent.destination, code },
      { onError: (error) => notify.error(error, "Couldn't check the code") },
    );
  };

  return (
    <section className="card bg-base-100 shadow-xs" aria-labelledby="send-title">
      <div className="card-body gap-4">
        <div>
          <h2 id="send-title" className="card-title text-base">
            Send a test code
          </h2>
          <p className="text-sm opacity-70">
            A test code, under the same rules as any code: 5 minutes, once, 60 seconds between
            codes.
          </p>
        </div>

        <form className="flex flex-col gap-3" onSubmit={onSend}>
          <div className="join w-full" role="radiogroup" aria-label="Channel">
            {(['SMS', 'EMAIL'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={channel === value}
                className={`btn btn-sm join-item flex-1 ${channel === value ? 'btn-primary' : ''}`}
                onClick={() => setChannel(value)}
              >
                {value === 'SMS' ? 'SMS' : 'Email'}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-sm">
            {channel === 'SMS' ? 'Phone number' : 'Email address'}
            <input
              className="input input-sm w-full"
              type={channel === 'SMS' ? 'tel' : 'email'}
              placeholder={PLACEHOLDER[channel]}
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
              required
            />
          </label>
          <Button type="submit" className="btn-primary btn-sm" loading={send.isPending}>
            <PaperPlaneTilt size={16} aria-hidden />
            Send code
          </Button>
        </form>

        {sent && (
          <form className="flex flex-col gap-2 border-t border-base-200 pt-4" onSubmit={onVerify}>
            <label className="flex flex-col gap-1 text-sm">
              Check a code sent to <span className="font-mono text-xs">{sent.destination}</span>
              <input
                className="input input-sm w-full font-mono tracking-widest"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
                required
              />
            </label>
            <Button
              type="submit"
              className="btn-sm"
              loading={verify.isPending}
              disabled={code.length !== 6}
            >
              Check code
            </Button>
            {verify.data && (
              <p
                role="status"
                className={`flex items-center gap-2 text-sm ${verify.data.valid ? 'text-success' : 'text-error'}`}
              >
                {verify.data.valid ? (
                  <>
                    <CheckCircle size={18} aria-hidden /> Right code. It's used now and won't work
                    again.
                  </>
                ) : (
                  <>
                    <XCircle size={18} aria-hidden /> Not accepted: wrong, expired, replaced, used
                    or locked.
                  </>
                )}
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
