import { useId, useRef, useState } from 'react';
import { CheckCircle, Gift, MagnifyingGlass, WarningCircle, X } from 'phosphor-react';
import { explorerUrl, useLedgerNetwork } from '@octap/shared/evidence';
import { Button, Modal } from '@octap/shared/components';
import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import {
  GIVE_REASON_MAX,
  giveErrorMessage,
  giveProgress,
  giveReasonError,
  giveStockLine,
  keepGiveKey,
  type GivePick,
} from '../domain/give';
import type { Reward } from '../domain/draft';
import { useGiveMemberSearch, useGivenCopy, useGiveVoucher } from '../hooks/useGiveVoucher';

/**
 * "Give to a member": the Owner picks one member and writes why, and OctaP issues them a free copy
 * under the API grant's rules. The reason stays with the copy, visible to the team, and never goes
 * on the ledger. After the give, the dialog follows the copy until the ledger records it.
 */
export function GiveDialog({
  reward,
  open,
  onClose,
}: {
  reward: Reward;
  open: boolean;
  onClose: () => void;
}) {
  const [member, setMember] = useState<GivePick | null>(null);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [given, setGiven] = useState<{ serialCode: string; memberName: string } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // One key per give. Kept for a retry after no answer, so Core resumes instead of giving twice.
  const key = useRef<string | null>(null);
  const give = useGiveVoucher(reward.id);
  const reasonError = giveReasonError(reason);
  const reasonId = useId();

  const reset = () => {
    setMember(null);
    setReason('');
    setTouched(false);
    setGiven(null);
    setFailure(null);
    key.current = null;
    give.reset();
  };
  const close = () => {
    onClose();
    reset();
  };
  // A new member or reason is a new give.
  const change = (apply: () => void) => {
    apply();
    key.current = null;
    setFailure(null);
  };

  const submit = () => {
    setTouched(true);
    if (!member || reasonError) return;
    key.current ??= crypto.randomUUID();
    setFailure(null);
    give.mutate(
      { memberId: member.id, reason, idempotencyKey: key.current },
      {
        onSuccess: (copy) => {
          key.current = null;
          setGiven({ serialCode: copy.serialCode, memberName: member.name });
        },
        onError: (error) => {
          if (!keepGiveKey(error)) key.current = null;
          setFailure(
            giveErrorMessage(error, {
              memberName: member.name,
              perMemberLimit: reward.perMemberLimit,
            }),
          );
        },
      },
    );
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && close()}
      title={given ? 'Voucher given' : 'Give to a member'}
      description={reward.title}
      size="sm"
      footer={
        given ? (
          <Button className="btn-primary" onClick={close}>
            Done
          </Button>
        ) : (
          <>
            <Button className="btn-ghost" onClick={close}>
              Cancel
            </Button>
            <Button
              className="btn-primary"
              disabled={!member || (touched && !!reasonError)}
              loading={give.isPending}
              onClick={submit}
            >
              <Gift size={16} className="mr-1.5" /> Give
            </Button>
          </>
        )
      }
    >
      {given ? (
        <GivenProgress reward={reward} given={given} />
      ) : (
        <div className="flex flex-col gap-5">
          <p className="text-sm opacity-70">{giveStockLine(reward, fmtNumber)}</p>
          <MemberPicker
            picked={member}
            onPick={(pick) => change(() => setMember(pick))}
            disabled={give.isPending}
          />
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium" htmlFor={reasonId}>
              Reason
            </label>
            <textarea
              id={reasonId}
              className={cn('textarea w-full', touched && reasonError && 'textarea-error')}
              rows={3}
              aria-invalid={touched && !!reasonError}
              aria-describedby={`${reasonId}-hint`}
              placeholder="Birthday treat, a thank-you for feedback…"
              value={reason}
              disabled={give.isPending}
              onChange={(event) => change(() => setReason(event.target.value))}
              onBlur={() => setTouched(true)}
            />
            <div id={`${reasonId}-hint`} className="flex justify-between gap-3 text-xs">
              <span className="flex flex-col gap-0.5">
                {touched && reasonError && <span className="text-error">{reasonError}</span>}
                <span className="opacity-60">
                  Visible to your team. Don't include contact details.
                </span>
              </span>
              <span
                className={cn(
                  'shrink-0 tabular-nums opacity-60',
                  reason.trim().length > GIVE_REASON_MAX && 'text-error opacity-100',
                )}
              >
                {fmtNumber(reason.trim().length)}/{fmtNumber(GIVE_REASON_MAX)}
              </span>
            </div>
          </div>
          {failure && (
            <div role="alert" className="alert alert-error alert-soft text-sm">
              <WarningCircle size={18} aria-hidden />
              <span>{failure}</span>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

/** Search by name or external id; the picked member replaces the search until changed. */
function MemberPicker({
  picked,
  onPick,
  disabled,
}: {
  picked: GivePick | null;
  onPick: (pick: GivePick | null) => void;
  disabled: boolean;
}) {
  const [q, setQ] = useState('');
  const search = useGiveMemberSearch(q);
  const listId = useId();

  if (picked)
    return (
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Member</span>
        <div className="flex items-center gap-3 rounded-field border border-base-300 px-3 py-2">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{picked.name}</span>
            {picked.detail && (
              <span className="block truncate text-xs opacity-60">{picked.detail}</span>
            )}
          </span>
          <Button
            className="btn-ghost btn-xs"
            disabled={disabled}
            aria-label={`Change member: ${picked.name}`}
            onClick={() => onPick(null)}
          >
            <X size={14} /> Change
          </Button>
        </div>
      </div>
    );

  const query = q.trim();
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium" htmlFor={`${listId}-q`}>
        Member
      </label>
      <label className="input w-full">
        <MagnifyingGlass size={14} className="opacity-50" aria-hidden />
        <input
          id={`${listId}-q`}
          type="search"
          autoFocus
          placeholder="Name or external id"
          aria-controls={listId}
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />
        {search.isFetching && <span className="loading loading-spinner loading-xs" />}
      </label>
      <div id={listId} role="listbox" aria-label="Members found" className="flex flex-col">
        {query.length < 2 ? (
          <p className="py-1 text-xs opacity-60">Type at least two characters.</p>
        ) : search.data?.length === 0 ? (
          <p className="py-1 text-xs opacity-60">No member matches “{query}”.</p>
        ) : (
          search.data?.map((pick) => (
            <button
              key={pick.id}
              type="button"
              role="option"
              aria-selected={false}
              aria-disabled={pick.disabled}
              disabled={pick.disabled}
              onClick={() => onPick(pick)}
              className="flex cursor-pointer items-center gap-3 rounded-field px-2 py-1.5 text-left hover:bg-base-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{pick.name}</span>
                {(pick.detail || pick.note) && (
                  <span className="block truncate text-xs opacity-60">
                    {pick.note ?? pick.detail}
                  </span>
                )}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

/** The given copy, from issued to recorded on the ledger. */
function GivenProgress({
  reward,
  given,
}: {
  reward: Reward;
  given: { serialCode: string; memberName: string };
}) {
  const copy = useGivenCopy(reward.id, given.serialCode);
  const network = useLedgerNetwork();
  const progress = giveProgress(copy.data);
  const href =
    copy.data?.claimDigest &&
    explorerUrl(network, { label: 'Claimed', kind: 'transaction', id: copy.data.claimDigest });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        <span className="font-medium">{given.memberName}</span> gets{' '}
        <span className="font-mono text-xs">{given.serialCode}</span>.
      </p>
      <ol className="flex flex-col gap-3 text-sm" aria-live="polite">
        <li className="flex items-center gap-2">
          <CheckCircle size={18} weight="fill" className="text-success" aria-hidden />
          Copy reserved for them
        </li>
        <li className="flex items-center gap-2">
          {progress === 'issuing' ? (
            <>
              <span className="loading loading-spinner loading-xs text-primary" aria-hidden />
              Recording on Sui…
            </>
          ) : progress === 'recorded' ? (
            <>
              <CheckCircle size={18} weight="fill" className="text-success" aria-hidden />
              Recorded on Sui
              {href && (
                <a href={href} target="_blank" rel="noreferrer" className="link text-xs">
                  View ⛓
                </a>
              )}
            </>
          ) : (
            <>
              <WarningCircle size={18} weight="fill" className="text-error" aria-hidden />
              The ledger did not record it, so the copy was cancelled.
            </>
          )}
        </li>
      </ol>
      {progress === 'issuing' && (
        <p className="text-xs opacity-60">
          You can close this. The copy shows “Claiming…” in the list until the ledger has it.
        </p>
      )}
    </div>
  );
}
