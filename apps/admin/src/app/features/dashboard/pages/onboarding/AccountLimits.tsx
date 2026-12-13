import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { MagnifyingGlass } from 'phosphor-react';
import type { PlatformAccountLimitsFindResponse } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { dateFnsLocale, t } from '@octap/shared/i18n';

type Account = PlatformAccountLimitsFindResponse;
const MAX_LIMIT = 50;

/**
 * How many organizations one account may hold. Every account has the default (Core's
 * `ORGANIZATIONS_PER_ACCOUNT` setting); a System Admin finds an account by email and gives it its own
 * limit, or the default back, saying why. Every change is listed.
 */
export function AccountLimits() {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [account, setAccount] = useState<Account | null>(null);
  const [limit, setLimit] = useState('');
  const [reason, setReason] = useState('');

  const show = (found: Account) => {
    setAccount(found);
    setLimit(String(found.customLimit ?? found.organizationLimit));
    setReason('');
  };
  const find = useMutation({
    mutationFn: (value: string) => unwrap(api.platform.find({ email: value })),
    onSuccess: show,
    onError: (cause) => {
      setAccount(null);
      notify.error(cause, t('dashboard.accountLimits.notFound'));
    },
  });
  const save = useMutation({
    mutationFn: (next: number | null) =>
      unwrap(
        api.platform.setLimit({
          userId: account!.userId,
          body: { limit: next, reason: reason.trim() },
        }),
      ),
    onSuccess: (updated) => {
      show(updated);
      notify.success(
        t('dashboard.accountLimits.saved', { email: updated.email, n: updated.organizationLimit }),
      );
      void queryClient.invalidateQueries({ queryKey: ['onboarding'] });
    },
    onError: (cause) => notify.error(cause, t('dashboard.accountLimits.notSaved')),
  });

  const typed = Number(limit);
  const valid =
    Number.isInteger(typed) &&
    typed >= Math.max(1, account?.organizationCount ?? 1) &&
    typed <= MAX_LIMIT;
  const unchanged = account !== null && typed === account.customLimit;

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (email.trim()) find.mutate(email.trim());
  }

  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-4">
      <h2 className="font-semibold">{t('dashboard.accountLimits.title')}</h2>
      <p className="mb-3 text-xs opacity-60">{t('dashboard.accountLimits.description')}</p>
      <form onSubmit={search} className="flex max-w-xl gap-2">
        <input
          type="email"
          required
          className="input input-sm flex-1"
          placeholder={t('dashboard.accountLimits.email')}
          aria-label={t('dashboard.accountLimits.email')}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Button type="submit" className="btn-sm" icon={MagnifyingGlass} loading={find.isPending}>
          {t('dashboard.accountLimits.find')}
        </Button>
      </form>

      {account && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="grid content-start gap-3">
            <div>
              <p className="font-medium">{account.fullName}</p>
              <p className="text-sm opacity-70">{account.email}</p>
            </div>
            <dl className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <dt className="opacity-65">{t('dashboard.accountLimits.holds')}</dt>
                <dd className="text-lg font-bold tabular-nums">{account.organizationCount}</dd>
              </div>
              <div>
                <dt className="opacity-65">{t('dashboard.accountLimits.limit')}</dt>
                <dd className="text-lg font-bold tabular-nums">{account.organizationLimit}</dd>
              </div>
              <div>
                <dt className="opacity-65">{t('dashboard.accountLimits.default')}</dt>
                <dd className="text-lg font-bold tabular-nums">{account.defaultLimit}</dd>
              </div>
            </dl>
            <p className="text-xs opacity-70">
              {account.customLimit === null
                ? t('dashboard.accountLimits.hasDefault')
                : t('dashboard.accountLimits.hasOwn', { n: account.customLimit })}
            </p>
            <fieldset className="grid gap-2" disabled={save.isPending}>
              <label className="flex flex-col gap-1 text-sm font-medium">
                {t('dashboard.accountLimits.newLimit', {
                  min: Math.max(1, account.organizationCount),
                  max: MAX_LIMIT,
                })}
                <input
                  type="number"
                  className="input input-sm w-32"
                  min={Math.max(1, account.organizationCount)}
                  max={MAX_LIMIT}
                  step={1}
                  value={limit}
                  onChange={(event) => setLimit(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">
                {t('dashboard.accountLimits.reason')}
                <textarea
                  className="textarea textarea-sm w-full font-normal"
                  rows={2}
                  maxLength={1000}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  className="btn-sm btn-primary"
                  disabled={!valid || unchanged || !reason.trim()}
                  loading={save.isPending && save.variables !== null}
                  onClick={() => save.mutate(typed)}
                >
                  {t('dashboard.accountLimits.save')}
                </Button>
                {account.customLimit !== null && (
                  <Button
                    type="button"
                    className="btn-sm btn-ghost"
                    disabled={!reason.trim()}
                    loading={save.isPending && save.variables === null}
                    onClick={() => save.mutate(null)}
                  >
                    {t('dashboard.accountLimits.backToDefault', { n: account.defaultLimit })}
                  </Button>
                )}
              </div>
            </fieldset>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-medium">{t('dashboard.accountLimits.history')}</h3>
            {account.history.length === 0 ? (
              <p className="text-sm opacity-70">{t('dashboard.accountLimits.noChanges')}</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {account.history.map((change) => (
                  <li key={change.changedAt} className="border-l-2 border-base-300 pl-3">
                    <span className="font-medium tabular-nums">
                      {change.from ?? t('dashboard.accountLimits.defaultShort')} →{' '}
                      {change.to ?? t('dashboard.accountLimits.defaultShort')}
                    </span>{' '}
                    <span className="opacity-60">
                      {t('dashboard.accountLimits.byOn', {
                        who: change.changedBy ?? '–',
                        when: format(new Date(change.changedAt), 'PPp', {
                          locale: dateFnsLocale(),
                        }),
                      })}
                    </span>
                    <span className="block">{change.reason}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
