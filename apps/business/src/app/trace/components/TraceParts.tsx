import type { ReactNode } from 'react';
import { ArrowSquareOut } from 'phosphor-react';
import { Link } from 'react-router';
import { explorerUrl, useLedgerNetwork } from '@octap/shared/evidence';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import {
  historyPath,
  memberPath,
  organizationPath,
  requestLogPath,
  sealedPeriodPath,
  transactionsPath,
  voucherPath,
  webhooksPath,
} from '@/app/organization/utils';
import { useCameFrom } from '@/app/workspace/cameFrom';
import { cn } from '@/utils/cn';
import type { TraceLink } from '../domain/trace';
import { useTrailOnward } from '../hooks/useTraceLink';
import { t } from '@octap/shared/i18n';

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
  const href = explorerUrl(network, {
    label: t('trace.traceParts.suiTransaction'),
    kind: 'transaction',
    id: digest,
  });
  return (
    <details className="mt-1">
      <summary className="cursor-pointer opacity-70">{t('trace.traceParts.details')}</summary>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="opacity-60">{t('trace.traceParts.suiTransaction')}</dt>
        <dd className="font-mono break-all">{digest}</dd>
      </dl>
      {href && (
        <a
          className="link mt-1 inline-flex items-center gap-1"
          href={href}
          target="_blank"
          rel="noreferrer"
        >
          {t('trace.traceParts.viewOnSuiExplorer')} <ArrowSquareOut size={12} aria-hidden />
        </a>
      )}
    </details>
  );
}

/** A step's link to its screen, as a quiet ghost button rather than underlined text. */
export function StepLink({
  link,
  label,
}: {
  link: Exclude<TraceLink, { type: 'suiTransaction' }>;
  label?: string;
}) {
  const { slug } = useOrganization();
  // Leaving the trace for a page keeps the way back to it.
  const onward = useTrailOnward();
  // And the member's page has its Back come back here.
  const cameFrom = useCameFrom();
  const [to, text] = (
    {
      request: [
        `${organizationPath(slug, 'request-log')}?request=${encodeURIComponent(link.id)}`,
        t('trace.traceParts.openTheCall'),
      ],
      apiKey: [
        requestLogPath(slug, { credentialId: link.id }),
        t('trace.traceParts.callsWithThisKey'),
      ],
      member: [memberPath(slug, link.id), t('trace.traceParts.member')],
      memberTransactions: [
        transactionsPath(slug, { member: link.id }),
        t('trace.traceParts.membersTransactions'),
      ],
      voucherCopies: [voucherPath(slug, link.id, 'copies'), t('trace.traceParts.voucherCopies')],
      delivery: [webhooksPath(slug, { delivery: link.id }), t('trace.traceParts.openTheDelivery')],
      keyTransactions: [
        transactionsPath(slug, { key: link.id }),
        t('trace.traceParts.keysTransactions'),
      ],
      auditRows: [
        link.type === 'auditRows' ? historyPath(slug, link.targetType, link.id) : '',
        t('trace.traceParts.auditHistory'),
      ],
      mcpActivity: [
        `${organizationPath(slug, 'mcp-apps')}?${new URLSearchParams({ tab: 'activity', userId: link.id })}`,
        t('trace.traceParts.mcpActivity'),
      ],
      voucherGives: [
        link.type === 'voucherGives'
          ? `${organizationPath(slug, 'audit')}?${new URLSearchParams({
              tab: 'history',
              targetType: 'voucher',
              targetId: link.id,
              action: 'voucher.given',
              from: link.day,
              to: link.day,
              ...(link.actorId ? { actorType: 'USER', actorId: link.actorId } : {}),
            })}`
          : '',
        t('trace.traceParts.whoGaveIt'),
      ],
      sealedDay: [sealedPeriodPath(slug, link.id), t('trace.traceParts.sealedRecords')],
    } satisfies Record<Exclude<TraceLink['type'], 'suiTransaction'>, [string, string]>
  )[link.type];
  return (
    <Link
      className="btn btn-ghost btn-xs border border-base-300 font-medium"
      to={to}
      state={link.type === 'member' ? { ...onward, ...cameFrom } : onward}
    >
      {label ?? text}
    </Link>
  );
}
