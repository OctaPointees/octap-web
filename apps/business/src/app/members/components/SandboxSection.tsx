import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@octap/shared/components';
import { useApiKeys } from '@/app/api-keys/hooks/useApiKeys';
import { useLicenseFeature } from '@/app/billing/hooks/useLicense';
import { PlanLockedButton } from '@/app/billing/components/PlanLock';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath, transactionsPath } from '@/app/organization/utils';
import { defaultDiscountVnd, hasSandboxWriteKey } from '@/app/sandbox/domain';
import { useSandboxBalance, useSandboxEarn, useSandboxRedeem } from '@/app/sandbox/useSandbox';
import { wholeNumber } from '@/app/settings/domain/program';
import { fmtNumber, fmtVnd } from '@/utils/format';
import { t } from '@octap/shared/i18n';

/**
 * The member in the sandbox: their sandbox balance, kept apart from the real one, a test
 * earn on a purchase and a test redemption for a discount, with the same rules as live. Both are
 * recorded under the newest sandbox write key, so the calls also show in the Request log.
 *
 * Without the sandbox in the license, Core refuses both (402): the buttons say so instead, and the
 * fields can't be filled or submitted, while the balance and history stay readable. Without a sandbox
 * write key, Core answers 409: the section says to create one first.
 */
export function SandboxSection({ memberId }: { memberId: string }) {
  const { slug, organization } = useOrganization();
  const balance = useSandboxBalance(memberId);
  const earn = useSandboxEarn(memberId);
  const redeem = useSandboxRedeem(memberId);
  const included = useLicenseFeature('sandbox');
  const keys = useApiKeys();
  // While the keys load, as while the license loads, Core has the last word.
  const noKey = keys.data !== undefined && !hasSandboxWriteKey(keys.data);
  const usable = included && !noKey;

  const [amount, setAmount] = useState('');
  const purchase = wholeNumber(amount);
  const [points, setPoints] = useState('');
  const [discount, setDiscount] = useState('');
  const pointsAmount = wholeNumber(points);
  // Left empty, the discount is what the points are worth at the program's point value.
  const suggested = defaultDiscountVnd(pointsAmount, organization.program?.pointValueVnd);
  const discountAmount = discount.trim() ? wholeNumber(discount) : suggested;
  const available = balance.data?.confirmedBalance ?? 0;

  const action = (label: string, busy: boolean, ready: boolean) =>
    included ? (
      <Button type="submit" className="btn-sm" loading={busy} disabled={!usable || !ready}>
        {label}
      </Button>
    ) : (
      <PlanLockedButton feature="sandbox" className="btn-sm">
        {label}
      </PlanLockedButton>
    );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        {balance.data ? (
          <>
            <span className="font-bold tabular-nums">
              {fmtNumber(balance.data.confirmedBalance)}
            </span>{' '}
            {t('members.sandboxSection.sandboxPointsEarnedInTotal', {
              earned: fmtNumber(balance.data.lifetimeEarned),
            })}
          </>
        ) : balance.error ? (
          <span className="opacity-60">
            {t('members.sandboxSection.couldntLoadTheSandboxBalance')}
          </span>
        ) : (
          <span className="opacity-60">{t('members.sandboxSection.loadingTheSandboxBalance')}</span>
        )}{' '}
        <span className="opacity-60">
          {t('members.sandboxSection.separateFromTheirRealPoints')}
        </span>
      </p>
      {included && noKey && (
        <p role="status" className="alert alert-warning alert-soft text-sm">
          {t('members.sandboxSection.createASandboxWriteKeyFirst')}{' '}
          <Link className="link" to={organizationPath(slug, 'api-keys')}>
            {t('members.sandboxSection.apiKeys')}
          </Link>
        </p>
      )}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          // Enter submits a one-field form even with its button locked: the lock holds here too.
          if (usable && purchase) earn.mutate(purchase, { onSuccess: () => setAmount('') });
        }}
      >
        <label className="flex flex-col gap-1 text-xs">
          {t('members.sandboxSection.purchaseAmount')}
          <input
            className="input input-sm w-44"
            inputMode="numeric"
            placeholder="100.000"
            value={amount}
            disabled={!usable}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        {action(t('members.sandboxSection.tryASandboxEarn'), earn.isPending, !!purchase)}
        <Link
          className="btn btn-ghost btn-sm"
          to={transactionsPath(slug, { member: memberId, env: 'sandbox' })}
        >
          {t('members.sandboxSection.sandboxHistory')}
        </Link>
      </form>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!usable || !pointsAmount || !discountAmount) return;
          redeem.mutate(
            { pointsAmount, discountAmount },
            {
              onSuccess: () => {
                setPoints('');
                setDiscount('');
              },
            },
          );
        }}
      >
        <label className="flex flex-col gap-1 text-xs">
          {t('members.sandboxSection.pointsToRedeem')}
          <input
            className="input input-sm w-32"
            inputMode="numeric"
            placeholder={available > 0 ? fmtNumber(Math.min(available, 100)) : undefined}
            value={points}
            disabled={!usable}
            onChange={(event) => setPoints(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          {t('members.sandboxSection.discountAmount')}
          <input
            className="input input-sm w-36"
            inputMode="numeric"
            placeholder={suggested ? fmtNumber(suggested) : undefined}
            value={discount}
            disabled={!usable}
            onChange={(event) => setDiscount(event.target.value)}
          />
        </label>
        {action(
          t('members.sandboxSection.tryASandboxRedeem'),
          redeem.isPending,
          !!pointsAmount && !!discountAmount,
        )}
      </form>
      {usable && suggested && !discount.trim() && (
        <p className="text-xs opacity-60">
          {t('members.sandboxSection.discountAtYourPointValue', { amount: fmtVnd(suggested) })}
        </p>
      )}
      <p className="text-xs opacity-60">
        {t('members.sandboxSection.usesYourNewestSandboxWriteKey')}{' '}
        <Link className="link" to={organizationPath(slug, 'api-keys')}>
          {t('members.sandboxSection.apiKeys')}
        </Link>
        .
      </p>
    </div>
  );
}
