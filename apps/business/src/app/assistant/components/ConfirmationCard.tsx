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

interface ConfirmationCardProps {
  chatId: string;
  card: AssistantConfirmation;
  /** The conversation's clock, so the time left and expiry move on while the chat is open. */
  now: number;
}

const HEADINGS: Record<ConfirmationState, string> = {
  pending: 'Confirm this change',
  done: 'Done',
  cancelled: 'Cancelled',
  expired: 'Expired',
  failed: 'Not made',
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
  return (
    <section
      aria-label={HEADINGS[state]}
      className={cn('my-2 rounded-field border p-3', {
        'border-primary/40 bg-primary/5': pending,
        'border-success/40 bg-success/5': state === 'done',
        'border-base-300 bg-base-200 text-base-content/70':
          state === 'cancelled' || state === 'expired',
        'border-error/40 bg-error/5': state === 'failed',
      })}
    >
      <div className="flex items-center gap-2 font-medium">
        <Icon className="size-4 shrink-0" aria-hidden />
        <span>{HEADINGS[state]}</span>
      </div>
      <p className="mt-1 text-sm break-words">{card.summary}</p>
      {card.message && <p className="mt-1 text-xs text-error">{card.message}</p>}
      {pending ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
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
          <span className="text-xs text-base-content/60">
            {left <= 1 ? 'Expires within a minute' : `Expires in ${left} minutes`}
          </span>
        </div>
      ) : (
        <p className="mt-1 text-xs text-base-content/60">
          {state === 'done' && card.resultId ? (
            <Link className="link" to={voucherPath(slug, card.resultId)}>
              Open the voucher
            </Link>
          ) : state === 'expired' ? (
            'Nothing was changed. Ask the assistant again to prepare it.'
          ) : state === 'cancelled' ? (
            'Nothing was changed.'
          ) : state === 'done' ? (
            'The change was made.'
          ) : null}
        </p>
      )}
    </section>
  );
}
