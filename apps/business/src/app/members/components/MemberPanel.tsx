import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { LineChart } from '@octap/shared/components/charts';
import {
  Barcode,
  BracketsCurly,
  Eye,
  IdentificationBadge,
  Medal,
  PencilSimple,
  Phone,
  Scales,
  User,
  type Icon,
} from 'phosphor-react';
import { Button, ConfirmDialog, Modal, SidePanel } from '@octap/shared/components';
import { maskPhone } from '@octap/shared/utils';
import {
  EvidenceMarker,
  failureReason,
  transactionState,
  useEvidenceLink,
  voucherOwnershipState,
} from '@octap/shared/evidence';
import type { LoyaltyTransactionDto, VoucherOwnershipDto } from '@octap/internal-sdk';
import { CopyButton } from '@/components/shared/Controls';
import { HistoryLink } from '@/app/audit/components/HistoryLink';
import { StatusBadge } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { cn } from '@/utils/cn';
import { fmtDate, fmtNumber } from '@/utils/format';
import {
  useMember,
  HISTORY_LIMIT,
  useMemberHistory,
  useMemberVouchers,
  useUpdateMember,
  type Member,
} from '../hooks/useMembers';
import { transactionsPath } from '@/app/organization/utils';
import { balanceHistory } from '../domain/balanceHistory';
import { initials } from './initials';
import { SandboxSection } from './SandboxSection';
import { MemberLevel } from './LevelRow';
import { useMembershipSettings } from '@/app/membership/hooks/useMembership';
import { Loader } from '@/components/shared/Loader';
import { TX_LABEL } from '@/app/transactions/domain/transactions';
import { useEvidence } from '@/app/evidence/useEvidence';

/** A titled block in the panel. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b border-base-300 py-5 last:border-b-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** A member opened from the list: balance, profile, the Owner's edits, and activity. */
export function MemberPanel({
  open,
  memberId,
  onClose,
}: {
  /** Shows the panel. `memberId` stays set while it slides away, so the content stays too. */
  open: boolean;
  memberId: string | null;
  onClose: () => void;
}) {
  const member = useMember(memberId);

  return (
    <SidePanel
      open={open}
      onOpenChange={(open) => !open && onClose()}
      // Half the screen on desktop; the full width on small screens.
      className="max-w-none md:w-6/10"
      title={
        <span className="flex items-center gap-3">
          <User size={24} aria-hidden />
          Member details
        </span>
      }
      headerActions={memberId && <HistoryLink targetType="member" targetId={memberId} />}
    >
      {member.error ? (
        <p role="alert" className="py-5 text-sm text-error">
          {member.error.message}
        </p>
      ) : !member.data ? (
        <Loader
          variant="loading2"
          size="lg"
          showLabel
          label="Loading member details"
          block
          className="min-h-64"
        />
      ) : (
        <MemberDetails key={member.data.id} member={member.data} />
      )}
    </SidePanel>
  );
}

/** One row of the member's details: an icon, its name, then the value and its actions. */
function Row({
  icon: RowIcon,
  label,
  children,
}: {
  icon: Icon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-14 items-center gap-3 border-b border-base-300 px-6 py-2 text-sm">
      <RowIcon size={22} className="shrink-0 opacity-70" aria-hidden />
      <dt className="w-36 shrink-0 font-medium">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center justify-end gap-1">{children}</dd>
    </div>
  );
}

/** A value in a row, or muted text when there is none. */
function RowValue({ value, emptyText }: { value: string | null; emptyText: string }) {
  return value ? (
    <span className="truncate font-mono text-xs opacity-80" title={value}>
      {value}
    </span>
  ) : (
    <span className="opacity-50">{emptyText}</span>
  );
}

/** An icon button at the end of a row, the same size as the copy button. */
function RowAction({
  icon: ActionIcon,
  label,
  onClick,
}: {
  icon: Icon;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      className="btn-ghost btn-sm btn-square min-w-0 text-lg"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <ActionIcon aria-hidden />
    </Button>
  );
}

type MemberStatus = 'ACTIVE' | 'BLOCKED';

/**
 * The member's status. The Owner changes it here: activating saves at once, blocking asks first,
 * since a blocked member can't earn or redeem. Anyone else sees the badge.
 */
function StatusControl({ member, owner }: { member: Member; owner: boolean }) {
  const update = useUpdateMember(member);
  const [confirmBlock, setConfirmBlock] = useState(false);
  if (!owner) return <StatusBadge status={member.status.toLowerCase()} />;

  const change = (status: MemberStatus) => {
    if (status === member.status) return;
    if (status === 'BLOCKED') setConfirmBlock(true);
    else update.mutate({ status });
  };

  return (
    <>
      <select
        aria-label="Member status"
        className={cn('select select-xs w-auto min-w-25 rounded-full font-medium', {
          'select-success': member.status === 'ACTIVE',
          'select-error': member.status === 'BLOCKED',
        })}
        value={member.status}
        disabled={update.isPending}
        onChange={(event) => change(event.target.value as MemberStatus)}
      >
        <option value="ACTIVE">Active</option>
        <option value="BLOCKED">Blocked</option>
      </select>
      <ConfirmDialog
        open={confirmBlock}
        onOpenChange={setConfirmBlock}
        title="Block this member?"
        description="They can't earn or redeem points until you make them active again. Their balance is kept."
        confirmLabel="Block member"
        tone="error"
        loading={update.isPending}
        onConfirm={() =>
          update.mutate({ status: 'BLOCKED' }, { onSuccess: () => setConfirmBlock(false) })
        }
      />
    </>
  );
}

/** The member's ID in the business's own POS or CRM. The Owner edits it in place. */
function ExternalIdRow({ member, owner }: { member: Member; owner: boolean }) {
  const update = useUpdateMember(member);
  const [draft, setDraft] = useState<string | null>(null);
  const current = member.externalMemberId;
  const save = () => {
    const next = draft?.trim() || null;
    if (next === current) return setDraft(null);
    update.mutate({ externalMemberId: next }, { onSuccess: () => setDraft(null) });
  };

  return (
    <Row icon={Barcode} label="External ID">
      {draft !== null ? (
        <form
          className="flex min-w-0 flex-1 items-center justify-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <input
            autoFocus
            aria-label="External ID"
            className="input input-sm w-full max-w-72 font-mono"
            value={draft}
            maxLength={160}
            placeholder="Your POS or CRM ID"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => event.key === 'Escape' && setDraft(null)}
          />
          <Button type="submit" className="btn-primary btn-sm" loading={update.isPending}>
            Save
          </Button>
          <Button
            className="btn-ghost btn-sm"
            disabled={update.isPending}
            onClick={() => setDraft(null)}
          >
            Cancel
          </Button>
        </form>
      ) : (
        <>
          <RowValue value={current} emptyText="Not linked" />
          {current && <CopyButton value={current} size="sm" />}
          {owner &&
            (current ? (
              <RowAction
                icon={PencilSimple}
                label="Edit external ID"
                onClick={() => setDraft(current)}
              />
            ) : (
              <Button className="btn-ghost btn-sm" onClick={() => setDraft('')}>
                Link
              </Button>
            ))}
        </>
      )}
    </Row>
  );
}

const formatMetadata = (metadata: unknown) => JSON.stringify(metadata ?? {}, null, 2);

/** The member's metadata, a JSON object. Opens in a dialog: editable by the Owner, read-only otherwise. */
function MetadataRow({ member, owner }: { member: Member; owner: boolean }) {
  const update = useUpdateMember(member);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const keys =
    member.metadata && typeof member.metadata === 'object'
      ? Object.keys(member.metadata).length
      : 0;
  const show = () => {
    setText(formatMetadata(member.metadata));
    setError('');
    setOpen(true);
  };
  const save = () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return setError('Metadata must be valid JSON.');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      return setError('Metadata must be a JSON object, like {"tier": "gold"}.');
    update.mutate(
      { metadata: parsed as Record<string, unknown> },
      { onSuccess: () => setOpen(false) },
    );
  };

  return (
    <Row icon={BracketsCurly} label="Metadata">
      <span className={cn(!keys && 'opacity-50')}>
        {keys ? `${fmtNumber(keys)} ${keys === 1 ? 'field' : 'fields'}` : 'None'}
      </span>
      <RowAction
        icon={owner ? PencilSimple : Eye}
        label={owner ? 'Edit metadata' : 'View metadata'}
        onClick={show}
      />
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Member metadata"
        description="Extra fields your systems keep on this member, as a JSON object."
        footer={
          owner ? (
            <>
              <Button
                className="btn-ghost"
                disabled={update.isPending}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button
                className="btn-primary"
                disabled={text === formatMetadata(member.metadata)}
                loading={update.isPending}
                onClick={save}
              >
                Save
              </Button>
            </>
          ) : (
            <Button className="btn-primary" onClick={() => setOpen(false)}>
              Close
            </Button>
          )
        }
      >
        <textarea
          aria-label="Member metadata"
          className={cn('textarea w-full font-mono text-xs', error && 'textarea-error')}
          rows={12}
          readOnly={!owner}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {error && (
          <p role="alert" className="mt-2 text-sm text-error">
            {error}
          </p>
        )}
      </Modal>
    </Row>
  );
}

/** One balance figure. The first is the headline, so it is larger. */
function Stat({ label, value, lead = false }: { label: string; value: number; lead?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-5 first:pl-0">
      <p className="text-xs opacity-60">{label}</p>
      <p className={cn('font-bold tracking-tight tabular-nums', lead ? 'text-3xl' : 'text-2xl')}>
        {fmtNumber(value)}
      </p>
    </div>
  );
}

function MemberDetails({ member }: { member: Member }) {
  const { owner } = useOrganization();
  const membership = useMembershipSettings().data;
  const { balance } = member;
  const name = member.displayName ?? member.email ?? 'Unnamed member';
  const contact = member.displayName
    ? (member.email ?? maskPhone(member.phoneNumber))
    : maskPhone(member.phoneNumber);

  return (
    <>
      {/* Bleeds to the panel's edges, so its dividers run the full width like the rows below. */}
      <section className="-mx-6 -mt-3 flex flex-wrap items-center gap-x-10 gap-y-6 border-b border-base-300 px-6 py-6">
        <div className="flex min-w-0 flex-1 basis-72 items-center gap-5">
          <span
            aria-hidden
            className="flex size-24 shrink-0 items-center justify-center rounded-box border-2 border-base-300 bg-primary/5 text-2xl font-semibold text-primary"
          >
            {initials(name)}
          </span>
          <div className="flex min-w-0 flex-col items-start gap-1.5">
            <h3 className="max-w-full truncate text-xl font-bold" title={name}>
              {name}
            </h3>
            {contact && <p className="max-w-full truncate text-sm opacity-70">{contact}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <StatusControl member={member} owner={owner} />
              <span className="text-xs opacity-60">Joined {fmtDate(member.joinedAt)}</span>
            </div>
          </div>
        </div>

        {/* Wraps onto its own line below the profile when the panel is too narrow for both. */}
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 divide-x-2 divide-base-300">
            <Stat label="Points available" value={balance.confirmedBalance} lead />
            <Stat label="Pending earn" value={balance.pendingEarn} />
            <Stat label="Pending redemption" value={balance.pendingRedemption} />
          </div>
          <p className="text-xs opacity-60">
            {fmtNumber(balance.lifetimeEarned)} earned and {fmtNumber(balance.lifetimeRedeemed)}{' '}
            redeemed in total.{' '}
            {balance.stale && 'Pending transactions may still change the balance.'}
          </p>
        </div>
      </section>

      <dl className="-mx-6">
        <Row icon={IdentificationBadge} label="Member ID">
          <RowValue value={member.id} emptyText="" />
          <CopyButton value={member.id} size="sm" />
        </Row>
        {membership && membership.mode !== 'OFF' && (
          <Row icon={Medal} label="Level">
            <MemberLevel memberId={member.id} settings={membership} owner={owner} />
          </Row>
        )}
        <PhoneRow member={member} />
        <ExternalIdRow member={member} owner={owner} />
        <LedgerRow member={member} />
        <MetadataRow member={member} owner={owner} />
      </dl>

      <Section title="Points history">
        <BalanceHistory member={member} />
      </Section>

      <Section title="Vouchers">
        <Vouchers memberId={member.id} />
      </Section>

      <Section title="Sandbox">
        <SandboxSection memberId={member.id} />
      </Section>
    </>
  );
}

/**
 * The member's phone number, last 4 digits only (OCT-280), and whether they verified it with a code.
 * The full number is in the API and the members export, never on screen.
 */
function PhoneRow({ member }: { member: Member }) {
  return (
    <Row icon={Phone} label="Phone">
      {member.phoneNumber ? (
        <>
          <span className="font-mono text-xs opacity-80">{maskPhone(member.phoneNumber)}</span>
          {member.phoneVerifiedAt ? (
            <span
              className="badge badge-soft badge-success badge-sm"
              title={`Verified with a code on ${fmtDate(member.phoneVerifiedAt)}`}
            >
              Verified
            </span>
          ) : (
            <span className="badge badge-soft badge-sm">Not verified</span>
          )}
        </>
      ) : (
        // Core sends a number only with the member's consent (OCT-280), and doesn't say whether one
        // was withheld: "not shared" is true either way, without telling a business more.
        <span
          className="opacity-50"
          title="The member hasn't shared a phone number with your business."
        >
          Not shared with you
        </span>
      )}
    </Row>
  );
}

/**
 * Whether the balance above is the one on the member's own ledger account. Reading the ledger
 * takes a moment, so it is read when asked, in the evidence view, not every time a member opens.
 */
function LedgerRow({ member }: { member: Member }) {
  const { open } = useEvidenceLink();
  return (
    <Row icon={Scales} label="Public ledger">
      <span className="flex-1 text-sm opacity-70">
        {member.balance.creditAccountId
          ? 'The balance is kept on the member’s own ledger account.'
          : 'No ledger account until the member first earns.'}
      </span>
      <Button
        className="btn-ghost btn-sm"
        onClick={() => open({ kind: 'balance', memberId: member.id })}
      >
        Check the balance
      </Button>
    </Row>
  );
}

/** How many of the latest transactions the panel lists under the chart, each with its marker. */
const RECENT_COUNT = 5;

/**
 * The member's balance over time, from their latest transactions. The full list is on the
 * Transactions page, behind "Show more".
 */
function BalanceHistory({ member }: { member: Member }) {
  const history = useMemberHistory(member.id);
  const { slug } = useOrganization();
  const balance = member.balance.confirmedBalance;
  const items = history.data?.items;
  const line = useMemo(() => (items ? balanceHistory(items, balance) : []), [items, balance]);
  const state = {
    label: 'Balance',
    height: 200,
    loading: history.isPending,
    error: history.error,
    retrying: history.isFetching,
    onRetry: () => void history.refetch(),
    emptyMessage: 'No points activity yet.',
    placeholder: (
      <Loader variant="loading2" label="Loading points history" block className="h-full min-h-0" />
    ),
  };

  const recent = items?.slice(0, RECENT_COUNT) ?? [];
  return (
    <>
      <LineChart data={line} {...state} />
      {recent.length > 0 && <RecentTransactions items={recent} />}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs opacity-60">
          {history.data?.truncated &&
            `Drawn from the latest ${fmtNumber(HISTORY_LIMIT)} transactions. `}
          Reversals are made by your system, through the API.
        </p>
        <Link className="btn btn-ghost btn-sm" to={transactionsPath(slug, { member: member.id })}>
          Show more
        </Link>
      </div>
    </>
  );
}

/** The latest transactions, each with what the ledger says about it. */
function RecentTransactions({ items }: { items: LoyaltyTransactionDto[] }) {
  const { open } = useEvidenceLink();
  return (
    <ul className="divide-y divide-base-300 rounded-box border border-base-300">
      {items.map((tx) => {
        const state = transactionState(tx);
        const amount = tx.pointsAmount ?? tx.estimatedPoints;
        const failure = failureReason(tx);
        return (
          <li key={tx.id} className="flex items-center gap-3 px-3 py-2 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {TX_LABEL[tx.transactionType] ?? tx.transactionType}
                {amount != null && (
                  <span className="font-normal opacity-70"> · {fmtNumber(amount)} points</span>
                )}
              </p>
              <p className="text-xs opacity-60">{fmtDate(tx.createdAt)}</p>
              {failure && (
                <p className="truncate text-xs text-error" title={failure.detail}>
                  Failed: {failure.label}
                </p>
              )}
            </div>
            {state && (
              <EvidenceMarker
                state={state}
                onOpen={() => open({ kind: 'transaction', transactionId: tx.id })}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The vouchers the member has claimed, with their serial codes. */
function Vouchers({ memberId }: { memberId: string }) {
  const vouchers = useMemberVouchers(memberId);

  if (vouchers.isPending)
    return <Loader variant="loading2" label="Loading vouchers" block className="min-h-16" />;
  if (vouchers.error)
    return (
      <p role="alert" className="text-sm text-error">
        {vouchers.error.message}
      </p>
    );
  if (!vouchers.data.length) return <p className="text-sm opacity-60">No vouchers claimed.</p>;

  return (
    <ul className="divide-y divide-base-300 rounded-box border border-base-300">
      {vouchers.data.map((owned) => (
        <li key={owned.id} className="flex items-center gap-3 px-3 py-2 text-sm">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{owned.voucher?.title ?? 'Voucher'}</p>
            <p className="text-xs opacity-60">
              <span className="font-mono">{owned.serialCode}</span>, claimed{' '}
              {fmtDate(owned.claimedAt)}
            </p>
          </div>
          <StatusBadge status={owned.status.toLowerCase()} />
          <OwnedVoucherMarker owned={owned} memberId={memberId} />
        </li>
      ))}
    </ul>
  );
}

/**
 * What the ledger says about a member's voucher. Its status settles most of it; a cancelled one may
 * be a grant that never reached the ledger or a refund still on its way, so that one is read.
 */
function OwnedVoucherMarker({ owned, memberId }: { owned: VoucherOwnershipDto; memberId: string }) {
  const { open } = useEvidenceLink();
  const ref = { kind: 'memberVoucher', memberId, voucherOwnershipId: owned.id } as const;
  const known = voucherOwnershipState(owned.status);
  const read = useEvidence(ref, { enabled: !known });
  const state = known ?? read.data?.evidence?.state ?? null;
  if (!known && read.data && !read.data.evidence) return null;
  return <EvidenceMarker state={state} onOpen={() => open(ref)} compact />;
}
