import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@octap/shared/components';
import { useLicenseFeature } from '@/app/billing/hooks/useLicense';
import { PlanLockedButton } from '@/app/billing/components/PlanLock';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath, transactionsPath } from '@/app/organization/utils';
import { useSandboxBalance, useSandboxEarn, useSandboxRedeem } from '@/app/sandbox/useSandbox';
import { fmtNumber } from '@/utils/format';
import { t } from '@octap/shared/i18n';

/**
 * The member in the sandbox (OCT-433): their sandbox balance, kept apart from the real one, a test
 * earn on a purchase and a test redemption for a discount, with the same rules as live. It is recorded under the newest
 * sandbox write key, so the call also shows in the Request log. Without the sandbox in the license,
 * Core refuses the earn (402): the button says so instead, while the balance and history stay readable.
 */
export function SandboxSection({ memberId }: { memberId: string }) {
  const { slug } = useOrganization();
  const balance = useSandboxBalance(memberId);
  const earn = useSandboxEarn(memberId);
  const included = useLicenseFeature('sandbox');
  const redeem = useSandboxRedeem(memberId);
  const [amount, setAmount] = useState('');
  const purchase = wholeNumber(amount);
  const valid = purchase > 0;
  const [points, setPoints] = useState('');
  const [discount, setDiscount] = useState('');
  const redeemable = wholeNumber(points) > 0 && wholeNumber(discount) > 0;
  const available = balance.data?.confirmedBalance;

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
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) earn.mutate(purchase, { onSuccess: () => setAmount('') });
        }}
      >
        <label className="flex flex-col gap-1 text-xs">
          {t('members.sandboxSection.purchaseAmount')}
          <input
            className="input input-sm w-44"
            inputMode="numeric"
            placeholder="100000"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        {included ? (
          <Button type="submit" className="btn-sm" loading={earn.isPending} disabled={!valid}>
            {t('members.sandboxSection.tryASandboxEarn')}
          </Button>
        ) : (
          <PlanLockedButton feature="sandbox" className="btn-sm">
            {t('members.sandboxSection.tryASandboxEarn')}
          </PlanLockedButton>
        )}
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
          if (!redeemable) return;
          redeem.mutate(
            { pointsAmount: wholeNumber(points), discountAmount: wholeNumber(discount) },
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
            placeholder={available ? String(Math.min(available, 100)) : '100'}
            value={points}
            onChange={(event) => setPoints(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          {t('members.sandboxSection.discountAmount')}
          <input
            className="input input-sm w-36"
            inputMode="numeric"
            placeholder="10000"
            value={discount}
            onChange={(event) => setDiscount(event.target.value)}
          />
        </label>
        {included ? (
          <Button
            type="submit"
            className="btn-sm"
            loading={redeem.isPending}
            disabled={!redeemable}
          >
            {t('members.sandboxSection.tryASandboxRedeem')}
          </Button>
        ) : (
          <PlanLockedButton feature="sandbox" className="btn-sm">
            {t('members.sandboxSection.tryASandboxRedeem')}
          </PlanLockedButton>
        )}
      </form>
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

/** A whole number typed with or without thousands separators; 0 for anything else. */
function wholeNumber(text: string): number {
  const value = Number(text.replace(/[.,\s]/g, ''));
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}
