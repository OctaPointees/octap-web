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
import { t } from '@octap/shared/i18n';

const STATUS: Record<BalanceCheck, { icon: typeof CheckCircle; text: string; tone: string }> = {
  verifying: {
    icon: HourglassMedium,
    get text() {
      return t('portal.balanceCheck.verifying');
    },

    tone: 'text-info',
  },
  verified: {
    icon: CheckCircle,
    get text() {
      return t('portal.balanceCheck.verified');
    },

    tone: 'text-success',
  },
  'not-verified': {
    icon: WarningOctagon,
    get text() {
      return t('portal.balanceCheck.notVerified');
    },

    tone: 'text-error',
  },
  'cant-verify': {
    icon: CloudSlash,
    get text() {
      return t('portal.balanceCheck.cantVerifyNow');
    },

    tone: 'text-base-content/70',
  },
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
    ? explorerUrl(program.chain.network, {
        label: t('portal.balanceCheck.account'),
        id: accountId,
        kind: 'object',
      })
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
          {t('portal.balanceCheck.theRecordShowsADifferentBalance')}{' '}
          <Link to={`/help?shop=${program.membershipId}`} className="link">
            {t('portal.balanceCheck.tellName', {
              name: program.shop.name,
            })}
          </Link>
          .
        </p>
      )}
      {open && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-field bg-base-200 p-3 text-xs">
          <dt className="text-base-content/60">{t('portal.balanceCheck.checkedOn')}</dt>
          <dd>
            {t('portal.balanceCheck.suiNetworkFromYourBrowser', {
              network: program.chain.network,
            })}
          </dd>
          {accountId && (
            <>
              <dt className="text-base-content/60">{t('portal.balanceCheck.account')}</dt>
              <dd className="min-w-0 font-mono break-all">{shortId(accountId, 10, 6)}</dd>
            </>
          )}
          {href && (
            <dd className="col-span-2">
              <a className="link" href={href} target="_blank" rel="noreferrer">
                {t('portal.balanceCheck.checkItOnSuiYourself')}
              </a>
            </dd>
          )}
        </dl>
      )}
    </div>
  );
}
