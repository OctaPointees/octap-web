import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath, transactionsPath } from '@/app/organization/utils';
import { useSandboxBalance, useSandboxEarn } from '@/app/sandbox/useSandbox';
import { fmtNumber } from '@/utils/format';

/**
 * The member in the sandbox (OCT-433): their sandbox balance, kept apart from the real one, and a
 * test earn on a purchase, with the same rules as a live earn. It is recorded under the newest
 * sandbox write key, so the call also shows in the Request log.
 */
export function SandboxSection({ memberId }: { memberId: string }) {
  const { slug } = useOrganization();
  const balance = useSandboxBalance(memberId);
  const earn = useSandboxEarn(memberId);
  const [amount, setAmount] = useState('');
  const purchase = Number(amount.replace(/[.,\s]/g, ''));
  const valid = Number.isInteger(purchase) && purchase > 0;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        {balance.data ? (
          <>
            <span className="font-bold tabular-nums">
              {fmtNumber(balance.data.confirmedBalance)}
            </span>{' '}
            sandbox points, {fmtNumber(balance.data.lifetimeEarned)} earned in total.
          </>
        ) : balance.error ? (
          <span className="opacity-60">Couldn&apos;t load the sandbox balance.</span>
        ) : (
          <span className="opacity-60">Loading the sandbox balance…</span>
        )}{' '}
        <span className="opacity-60">Separate from their real points.</span>
      </p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) earn.mutate(purchase, { onSuccess: () => setAmount('') });
        }}
      >
        <label className="flex flex-col gap-1 text-xs">
          Purchase amount (₫)
          <input
            className="input input-sm w-44"
            inputMode="numeric"
            placeholder="100000"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <Button type="submit" className="btn-sm" loading={earn.isPending} disabled={!valid}>
          Try a sandbox earn
        </Button>
        <Link
          className="btn btn-ghost btn-sm"
          to={transactionsPath(slug, { member: memberId, env: 'sandbox' })}
        >
          Sandbox history
        </Link>
      </form>
      <p className="text-xs opacity-60">
        Uses your newest sandbox write key, from{' '}
        <Link className="link" to={organizationPath(slug, 'api-keys')}>
          API keys
        </Link>
        .
      </p>
    </div>
  );
}
