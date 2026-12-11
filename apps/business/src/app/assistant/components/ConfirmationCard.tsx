import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle, Clock, Prohibit, Question, ShieldCheck, WarningCircle } from 'phosphor-react';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath, voucherPath } from '@/app/organization/utils';
import { cn } from '@/utils/cn';
import type { AssistantConfirmation, ChainState, ConfirmationState } from '../data/conversation';
import {
  CHAIN_POLL_MS,
  CHAIN_WATCH_MS,
  MAY_HAVE_BEEN_MADE,
  chainStateOf,
  checkPageOf,
  minutesLeft,
  publishedVoucherOf,
  stateAt,
} from '../data/confirmations';
import { useAssistant } from '../hooks/useAssistant';
import { changeRows, changeTitle } from '../domain/confirmationView';
import { t } from '@octap/shared/i18n';

interface ConfirmationCardProps {
  chatId: string;
  card: AssistantConfirmation;
  /** The conversation's clock, so the time left and expiry move on while the chat is open. */
  now: number;
}

const BADGES: Record<ConfirmationState, { label: string; tone: string }> = {
  pending: {
    get label() {
      return t('assistant.confirmationCard.waitingForYou');
    },

    tone: 'badge-primary',
  },
  done: {
    get label() {
      return t('assistant.confirmationCard.done');
    },

    tone: 'badge-success',
  },
  cancelled: {
    get label() {
      return t('assistant.confirmationCard.cancelled');
    },

    tone: 'badge-neutral',
  },
  expired: {
    get label() {
      return t('assistant.confirmationCard.expired');
    },

    tone: 'badge-neutral',
  },
  failed: {
    get label() {
      return t('assistant.confirmationCard.notMade');
    },

    tone: 'badge-error',
  },
  unknown: {
    get label() {
      return t('assistant.confirmationCard.checkFirst');
    },

    tone: 'badge-warning',
  },
};

/** A confirmed change that takes a voucher live is done only once it is: what the badge says until then. */
const CHAIN_BADGES: Record<ChainState, { label: string; tone: string }> = {
  publishing: {
    get label() {
      return t('assistant.confirmationCard.publishing');
    },

    tone: 'badge-warning',
  },
  live: {
    get label() {
      return t('assistant.confirmationCard.live');
    },

    tone: 'badge-success',
  },
  failed: {
    get label() {
      return t('assistant.confirmationCard.publishFailed');
    },

    tone: 'badge-error',
  },
  waiting_approval: {
    get label() {
      return t('assistant.confirmationCard.waitingForAnOwner');
    },

    tone: 'badge-warning',
  },
};

const CHAIN_NOTES: Record<ChainState, string> = {
  get publishing() {
    return t('assistant.confirmationCard.doneTheVoucherGoesLiveOnce');
  },
  get live() {
    return t('assistant.confirmationCard.liveMembersCanClaimIt');
  },
  get failed() {
    return t('assistant.confirmationCard.itDidntGoLiveOpenThe');
  },
  get waiting_approval() {
    return t('assistant.confirmationCard.anOwnerHasToApproveIt');
  },
};

/**
 * A change the assistant prepared (OCT-422). Nothing happens until the user presses Confirm, which makes
 * it as the user; Cancel drops it. Once decided, or past its expiry, the card only says what became of
 * it, and stays so after a reload: it is never clickable again.
 */
export function ConfirmationCard({ chatId, card, now }: ConfirmationCardProps) {
  const { confirm, cancel, store } = useAssistant();
  const { api } = useAuth();
  const { slug, organizationId } = useOrganization();
  const [busy, setBusy] = useState<'confirm' | 'cancel' | null>(null);
  /** Whether this card is still asking Core about publishing; it stops after `CHAIN_WATCH_MS`. */
  const [watching, setWatching] = useState(true);
  const state = stateAt(card, now);
  const pending = state === 'pending';
  const chain = state === 'done' ? card.chain : undefined;
  const voucherId = publishedVoucherOf(card) ?? card.resultId;
  const { confirmationId } = card;

  // Like the harness's chain sensor: "done" means on-chain, so follow the worker until it is, and
  // save what it found, so a reload and the assistant's next answer know it too.
  useEffect(() => {
    if (chain !== 'publishing' || !voucherId || !watching) return;
    let stopped = false;
    let timer = 0;
    const started = Date.now();
    const check = async () => {
      if (stopped) return;
      try {
        const voucher = await unwrap(api.console.detailRewards({ organizationId, id: voucherId }));
        const next = chainStateOf(voucher);
        if (!stopped && next !== 'publishing') {
          store.changeConfirmation(chatId, confirmationId, { state: 'done', chain: next });
          return;
        }
      } catch {
        // A failed read is tried again until the time is up.
      }
      if (stopped) return;
      if (Date.now() - started >= CHAIN_WATCH_MS) setWatching(false);
      else timer = window.setTimeout(() => void check(), CHAIN_POLL_MS);
    };
    timer = window.setTimeout(() => void check(), 0);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [chain, voucherId, watching, api, organizationId, store, chatId, confirmationId]);

  const run = async (action: 'confirm' | 'cancel') => {
    if (busy) return;
    setBusy(action);
    try {
      await (action === 'confirm' ? confirm : cancel)(chatId, card);
    } finally {
      setBusy(null);
    }
  };

  const badge = chain
    ? chain === 'publishing' && !watching
      ? { label: t('assistant.confirmationCard.stillPublishing'), tone: 'badge-warning' }
      : CHAIN_BADGES[chain]
    : BADGES[state];
  const Icon = {
    pending: ShieldCheck,
    done: CheckCircle,
    cancelled: Prohibit,
    expired: Clock,
    failed: WarningCircle,
    unknown: Question,
  }[state];
  const left = minutesLeft(card, now);
  const title = changeTitle(card);
  // Maybe made: say so, whatever an earlier press left on the card, and point where to check.
  const message = state === 'unknown' ? MAY_HAVE_BEEN_MADE() : card.message;
  const check = checkPageOf(card);
  const rows = changeRows(card);
  return (
    <section
      aria-label={`${title}: ${badge.label}`}
      className={cn('my-2 max-w-md overflow-hidden rounded-field border', {
        'border-primary/40 bg-base-100': pending,
        'border-success/40 bg-success/5':
          state === 'done' && chain !== 'failed' && chain !== 'publishing',
        'border-warning/40 bg-warning/5':
          chain === 'publishing' || chain === 'waiting_approval' || state === 'unknown',
        'border-base-300 bg-base-200 text-base-content/70':
          state === 'cancelled' || state === 'expired',
        'border-error/40 bg-error/5': state === 'failed' || chain === 'failed',
      })}
    >
      <header className="flex items-center gap-2 px-3 pt-3">
        {chain === 'publishing' && watching ? (
          <span className="loading loading-spinner size-4 shrink-0 text-warning" aria-hidden />
        ) : (
          <Icon
            className={cn('size-4 shrink-0', {
              'text-primary': pending,
              'text-success': state === 'done' && (!chain || chain === 'live'),
              'text-error': chain === 'failed',
            })}
            aria-hidden
          />
        )}
        <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
        <span className={cn('badge badge-soft badge-xs shrink-0', badge.tone)}>{badge.label}</span>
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
      {message && (
        <p className={cn('px-3 pt-2 text-xs', state === 'unknown' ? 'text-warning' : 'text-error')}>
          {message}
        </p>
      )}
      {pending ? (
        <footer className="mt-3 flex flex-wrap items-center gap-2 border-t border-base-300 px-3 py-2">
          <Button
            className="btn-primary btn-sm"
            loading={busy === 'confirm'}
            disabled={busy !== null}
            onClick={() => void run('confirm')}
          >
            {t('assistant.confirmationCard.confirm')}
          </Button>
          <Button
            className="btn-ghost btn-sm"
            loading={busy === 'cancel'}
            disabled={busy !== null}
            onClick={() => void run('cancel')}
          >
            {t('assistant.confirmationCard.cancel')}
          </Button>
          <span className="ml-auto text-xs text-base-content/60">
            {left <= 1
              ? t('assistant.confirmationCard.expiresWithinAMinute')
              : t('assistant.confirmationCard.expiresInLeftMin', {
                  left: left,
                })}
          </span>
        </footer>
      ) : (
        <footer className="px-3 pt-2 pb-3 text-xs text-base-content/60">
          {chain ? (
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={cn({ 'text-error': chain === 'failed' })}>
                {chain === 'publishing' && !watching
                  ? t('assistant.confirmationCard.notLiveYetMembersCanClaim')
                  : CHAIN_NOTES[chain]}
              </span>
              {chain === 'publishing' && !watching && (
                <Button className="btn-ghost btn-xs" onClick={() => setWatching(true)}>
                  {t('assistant.confirmationCard.checkAgain')}
                </Button>
              )}
              {voucherId && (
                <Link className="link link-primary" to={voucherPath(slug, voucherId)}>
                  {t('assistant.confirmationCard.openTheVoucher')}
                </Link>
              )}
            </span>
          ) : state === 'done' && card.resultId ? (
            <Link className="link link-primary" to={voucherPath(slug, card.resultId)}>
              {t('assistant.confirmationCard.openTheVoucher')}
            </Link>
          ) : state === 'done' ? (
            t('assistant.confirmationCard.theChangeWasMade')
          ) : state === 'unknown' ? (
            check?.voucherId ? (
              <Link className="link link-primary" to={voucherPath(slug, check.voucherId)}>
                {t('assistant.confirmationCard.openTheVoucher')}
              </Link>
            ) : check ? (
              <Link className="link link-primary" to={organizationPath(slug, check.page)}>
                {check.page === 'campaigns'
                  ? t('assistant.confirmationCard.openCampaigns')
                  : t('assistant.confirmationCard.openVouchers')}
              </Link>
            ) : null
          ) : state === 'expired' ? (
            t('assistant.confirmationCard.nothingWasChangedAskTheAssistant')
          ) : state === 'cancelled' ? (
            t('assistant.confirmationCard.nothingWasChanged')
          ) : null}
        </footer>
      )}
    </section>
  );
}
