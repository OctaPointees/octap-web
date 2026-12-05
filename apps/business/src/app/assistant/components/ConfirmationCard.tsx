import { useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle, Clock, Prohibit, ShieldCheck, WarningCircle } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { voucherPath } from '@/app/organization/utils';
import { cn } from '@/utils/cn';
import type { AssistantConfirmation, ConfirmationState } from '../data/conversation';
import { minutesLeft, stateAt } from '../data/confirmations';
import { useAssistant } from '../hooks/useAssistant';
import { changeRows, changeTitle } from '../domain/confirmationView';

interface ConfirmationCardProps {
  chatId: string;
  card: AssistantConfirmation;
  /** The conversation's clock, so the time left and expiry move on while the chat is open. */
  now: number;
}

const BADGES: Record<ConfirmationState, { label: string; tone: string }> = {
  pending: { label: 'Waiting for you', tone: 'badge-primary' },
  done: { label: 'Done', tone: 'badge-success' },
  cancelled: { label: 'Cancelled', tone: 'badge-neutral' },
  expired: { label: 'Expired', tone: 'badge-neutral' },
  failed: { label: 'Not made', tone: 'badge-error' },
};

/**
 * A change the assistant prepared (OCT-422). Nothing happens until the user presses Confirm, which makes
 * it as the user; Cancel drops it. Once decided, or past its expiry, the card only says what became of
 * it, and stays so after a reload: it is never clickable again.
 */
export function ConfirmationCard({ chatId, card, now }: ConfirmationCardProps) {
  const { confirm, cancel } = useAssistant();
  const { slug } = useOrganization();
  const [busy, setBusy] = useState<'confirm' | 'cancel' | null>(null);
  const state = stateAt(card, now);
  const pending = state === 'pending';

  const run = async (action: 'confirm' | 'cancel') => {
    if (busy) return;
    setBusy(action);
    try {
      await (action === 'confirm' ? confirm : cancel)(chatId, card);
    } finally {
      setBusy(null);
    }
  };

  const Icon = {
    pending: ShieldCheck,
    done: CheckCircle,
    cancelled: Prohibit,
    expired: Clock,
    failed: WarningCircle,
  }[state];
  const left = minutesLeft(card, now);
  const title = changeTitle(card);
  const rows = changeRows(card);
  return (
    <section
      aria-label={`${title}: ${BADGES[state].label}`}
      className={cn('my-2 max-w-md overflow-hidden rounded-field border', {
        'border-primary/40 bg-base-100': pending,
        'border-success/40 bg-success/5': state === 'done',
        'border-base-300 bg-base-200 text-base-content/70':
          state === 'cancelled' || state === 'expired',
        'border-error/40 bg-error/5': state === 'failed',
      })}
    >
      <header className="flex items-center gap-2 px-3 pt-3">
        <Icon
          className={cn('size-4 shrink-0', {
            'text-primary': pending,
            'text-success': state === 'done',
          })}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
        <span className={cn('badge badge-soft badge-xs shrink-0', BADGES[state].tone)}>
          {BADGES[state].label}
        </span>
      </header>
      {rows.length > 0 ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 px-3 pt-2 text-sm">
          {rows.map((row) => (
            <div key={row.label} className="contents">
              <dt className="text-base-content/60">{row.label}</dt>
              <dd className="min-w-0 break-words">{row.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="px-3 pt-2 text-sm break-words">{card.summary}</p>
      )}
      {card.message && <p className="px-3 pt-2 text-xs text-error">{card.message}</p>}
      {pending ? (
        <footer className="mt-3 flex flex-wrap items-center gap-2 border-t border-base-300 px-3 py-2">
          <Button
            className="btn-primary btn-sm"
            loading={busy === 'confirm'}
            disabled={busy !== null}
            onClick={() => void run('confirm')}
          >
            Confirm
          </Button>
          <Button
            className="btn-ghost btn-sm"
            loading={busy === 'cancel'}
            disabled={busy !== null}
            onClick={() => void run('cancel')}
          >
            Cancel
          </Button>
          <span className="ml-auto text-xs text-base-content/60">
            {left <= 1 ? 'Expires within a minute' : `Expires in ${left} min`}
          </span>
        </footer>
      ) : (
        <footer className="px-3 pt-2 pb-3 text-xs text-base-content/60">
          {state === 'done' && card.resultId ? (
            <Link className="link link-primary" to={voucherPath(slug, card.resultId)}>
              Open the voucher
            </Link>
          ) : state === 'done' ? (
            'The change was made.'
          ) : state === 'expired' ? (
            'Nothing was changed. Ask the assistant again to prepare it.'
          ) : state === 'cancelled' ? (
            'Nothing was changed.'
          ) : null}
        </footer>
      )}
    </section>
  );
}
