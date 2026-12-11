import type { ReactNode } from 'react';
import { ArrowSquareOut } from 'phosphor-react';
import { Link } from 'react-router';
import { explorerUrl, useLedgerNetwork } from '@octap/shared/evidence';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import {
  memberPath,
  organizationPath,
  requestLogPath,
  transactionsPath,
  voucherPath,
  webhooksPath,
} from '@/app/organization/utils';
import { cn } from '@/utils/cn';
import type { TraceLink } from '../domain/trace';

/* Pieces the Steps and Waterfall tabs share. */

/** A plain status that is not a verification: a copy's state, a reversal, a call's answer. */
export function WordBadge({ children, tone }: { children: ReactNode; tone?: 'error' }) {
  return (
    <span
      className={cn(
        'badge badge-soft badge-sm whitespace-nowrap',
        tone === 'error' ? 'badge-error' : 'badge-ghost',
      )}
    >
      {children}
    </span>
  );
}

/**
 * Where a person checks a write themselves: its id and the explorer link, the only place the trace
 * names Sui.
 */
export function VerifyDetails({ digest }: { digest: string }) {
  const network = useLedgerNetwork();
  const href = explorerUrl(network, { label: 'Sui transaction', kind: 'transaction', id: digest });
  return (
    <details className="mt-1">
      <summary className="cursor-pointer opacity-70">Details</summary>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="opacity-60">Sui transaction</dt>
        <dd className="font-mono break-all">{digest}</dd>
      </dl>
      {href && (
        <a
          className="link mt-1 inline-flex items-center gap-1"
          href={href}
          target="_blank"
          rel="noreferrer"
        >
          View on Sui explorer <ArrowSquareOut size={12} aria-hidden />
        </a>
      )}
    </details>
  );
}

/** A step's link, as a link to its screen. */
export function StepLink({
  link,
  label,
}: {
  link: Exclude<TraceLink, { type: 'suiTransaction' }>;
  label?: string;
}) {
  const { slug } = useOrganization();
  const [to, text] = (
    {
      request: [
        `${organizationPath(slug, 'request-log')}?request=${encodeURIComponent(link.id)}`,
        'Open the call',
      ],
      apiKey: [requestLogPath(slug, { credentialId: link.id }), 'Calls with this key'],
      member: [memberPath(slug, link.id), 'Member'],
      memberTransactions: [transactionsPath(slug, { member: link.id }), "Member's transactions"],
      voucherCopies: [voucherPath(slug, link.id, 'copies'), 'Voucher copies'],
      delivery: [webhooksPath(slug, { delivery: link.id }), 'Open the delivery'],
    } satisfies Record<Exclude<TraceLink['type'], 'suiTransaction'>, [string, string]>
  )[link.type];
  return (
    <Link className="link" to={to}>
      {label ?? text}
    </Link>
  );
}
