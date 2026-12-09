import { useState } from 'react';
import { Link } from 'react-router';
import {
  CaretDown,
  CheckCircle,
  CloudSlash,
  HourglassMedium,
  WarningOctagon,
} from 'phosphor-react';
import type { MemberPortalProgram } from '@octap/internal-sdk';
import { explorerUrl, shortId } from '@octap/shared/evidence';
import { cn } from '@octap/shared/utils';
import type { BalanceCheck } from '@/queries/balance-check';

const STATUS: Record<BalanceCheck, { icon: typeof CheckCircle; text: string; tone: string }> = {
  verifying: { icon: HourglassMedium, text: 'Verifying…', tone: 'text-info' },
  verified: { icon: CheckCircle, text: 'Verified', tone: 'text-success' },
  'not-verified': { icon: WarningOctagon, text: 'Not verified', tone: 'text-error' },
  'cant-verify': { icon: CloudSlash, text: "Can't verify now", tone: 'text-base-content/70' },
};

/**
 * The balance's status, under the points: Verified, Verifying…, Not verified or Can't verify now.
 * Opening it shows where it was checked, the only place on the page that names Sui.
 */
export function BalanceStatus({
  program,
  check,
}: {
  program: MemberPortalProgram;
  check: BalanceCheck;
}) {
  const [open, setOpen] = useState(false);
  const { icon: Icon, text, tone } = STATUS[check];
  const accountId = program.chain.creditAccountId;
  const href = accountId
    ? explorerUrl(program.chain.network, { label: 'Account', id: accountId, kind: 'object' })
    : null;
  return (
    <div className="flex flex-col gap-2 text-sm">
      <button
        type="button"
        className={cn('inline-flex min-h-11 items-center gap-1.5 self-start font-medium', tone)}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon size={18} weight={check === 'verifying' ? 'bold' : 'fill'} aria-hidden />
        {text}
        <CaretDown
          size={12}
          className={cn('transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      {check === 'not-verified' && (
        <p className="text-base-content/80">
          The record shows a different balance.{' '}
          <Link to={`/help?shop=${program.membershipId}`} className="link">
            Tell {program.shop.name}
          </Link>
          .
        </p>
      )}
      {open && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-field bg-base-200 p-3 text-xs">
          <dt className="text-base-content/60">Checked on</dt>
          <dd>Sui {program.chain.network}, from your browser</dd>
          {accountId && (
            <>
              <dt className="text-base-content/60">Account</dt>
              <dd className="min-w-0 font-mono break-all">{shortId(accountId, 10, 6)}</dd>
            </>
          )}
          {href && (
            <dd className="col-span-2">
              <a className="link" href={href} target="_blank" rel="noreferrer">
                Check it on Sui yourself
              </a>
            </dd>
          )}
        </dl>
      )}
    </div>
  );
}
