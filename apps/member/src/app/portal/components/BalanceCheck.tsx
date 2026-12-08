import { useState } from 'react';
import { CloudSlash, ShieldCheck, WarningOctagon } from 'phosphor-react';
import type { MemberPortalProgram } from '@octap/internal-sdk';
import { useBalanceCheck } from '@/queries/balance-check';
import { formatWhen, points } from '@/app/receipts/receipt-words';

/**
 * "Double-check this balance": the customer's own browser reads the public record, not OctaP, and
 * says in plain words whether it matches. Only this panel reports trouble; the balance above stays
 * as it is.
 */
export function BalanceCheckResult({
  program,
  check,
  onShare,
}: {
  program: MemberPortalProgram;
  check: ReturnType<typeof useBalanceCheck>['check'];
  onShare: () => void;
}) {
  switch (check.state) {
    case 'idle':
      return null;
    case 'checking':
    case 'rechecking':
      return (
        <p className="flex items-center gap-2 text-sm" role="status">
          <span className="loading loading-spinner loading-sm" aria-hidden />
          {check.state === 'checking'
            ? 'Checking the public record…'
            : 'Not matching yet. Checking again…'}
        </p>
      );
    case 'matches':
      return (
        <div className="flex flex-col gap-1 text-sm" role="status">
          <p className="flex items-center gap-2 font-medium text-success">
            <ShieldCheck size={18} weight="fill" aria-hidden />
            Matches the public record
          </p>
          <p className="text-base-content/70">
            {program.pointsOnTheWay > 0
              ? `${points(program.pointsOnTheWay)} are still being recorded and will show up soon.`
              : `Checked ${formatWhen(check.at.toISOString())}.`}
          </p>
        </div>
      );
    case 'mismatch':
      return (
        <div className="flex flex-col gap-2 text-sm" role="alert">
          <p className="flex items-center gap-2 font-medium text-error">
            <WarningOctagon size={18} weight="fill" aria-hidden />
            This doesn&apos;t match the public record.
          </p>
          <button
            type="button"
            className="btn btn-sm btn-outline min-h-11 self-start"
            onClick={onShare}
          >
            Share details
          </button>
        </div>
      );
    case 'unavailable':
      return (
        <p className="flex items-center gap-2 text-sm text-base-content/80" role="status">
          <CloudSlash size={18} aria-hidden />
          We couldn&apos;t reach the public record right now. Try again later.
        </p>
      );
  }
}

/** "What's this?": the public record in one sentence. */
export function WhatsThis({ shop }: { shop: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="link text-sm text-base-content/70"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        What&apos;s this?
      </button>
      {open && (
        <p className="basis-full text-sm text-base-content/70">
          A shared record of every points change. {shop} and OctaP can add to it, but can&apos;t
          edit what&apos;s already there.
        </p>
      )}
    </>
  );
}
