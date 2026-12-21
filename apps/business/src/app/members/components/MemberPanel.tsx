import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { LineChart } from '@octap/shared/components/charts';
import {
  BracketsCurly,
  Briefcase,
  Cake,
  Eye,
  GenderIntersex,
  Heart,
  IdentificationBadge,
  MapPin,
  Megaphone,
  Money,
  Medal,
  PencilSimple,
  Phone,
  Scales,
  User,
  type Icon,
} from 'phosphor-react';
import { Button, ConfirmDialog, Modal, SidePanel, Select } from '@octap/shared/components';
import { maskPhone } from '@octap/shared/utils';
import {
  EvidenceMarker,
  failureReason,
  pendingReason,
  transactionState,
  useEvidenceLink,
  voucherOwnershipState,
} from '@octap/shared/evidence';
import type { LoyaltyTransactionDto, VoucherOwnershipDto } from '@octap/internal-sdk';
import { CopyButton } from '@/components/shared/Controls';
import { HistoryLink } from '@/app/audit/components/HistoryLink';
import { TraceButton } from '@/app/trace/components/TraceButton';
import { ErrorState, StatusBadge } from '@/components/shared/Display';
import { COPY_FILTER_LABELS, STATUS_TONE } from '@/app/rewards/domain/copies';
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
import { dateFormat, t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';
import { useLanguage } from '@octap/shared/language';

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
      // Six tenths of the screen on desktop; the full width on small screens.
      className="max-w-none md:w-6/10"
      title={
        <span className="flex items-center gap-3">
          <User size={24} aria-hidden />
          {t('members.memberPanel.memberDetails')}
        </span>
      }
      headerActions={memberId && <HistoryLink targetType="member" targetId={memberId} />}
    >
      {member.error ? (
        <div className="py-5">
          <ErrorState error={member.error} onRetry={() => void member.refetch()} />
        </div>
      ) : !member.data ? (
        <Loader
          variant="loading2"
          size="lg"
          showLabel
          label={t('members.memberPanel.loadingMemberDetails')}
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
export function Row({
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
export function RowValue({ value, emptyText }: { value: string | null; emptyText: string }) {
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
export function StatusControl({ member, owner }: { member: Member; owner: boolean }) {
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
      <Select
        size="xs"
        label={t('members.memberPanel.memberStatus')}
        className={cn('w-auto min-w-25 rounded-full font-medium', {
          'input-success text-success': member.status === 'ACTIVE',
          'input-error text-error': member.status === 'BLOCKED',
        })}
        value={member.status as MemberStatus}
        disabled={update.isPending}
        onValueChange={change}
        options={[
          { value: 'ACTIVE' as MemberStatus, label: t('members.memberPanel.active') },
          { value: 'BLOCKED' as MemberStatus, label: t('members.memberPanel.blocked') },
        ]}
      />
      <ConfirmDialog
        open={confirmBlock}
        onOpenChange={setConfirmBlock}
        title={t('members.memberPanel.blockThisMember')}
        description={t('members.memberPanel.theyCantEarnOrRedeemPoints')}
        confirmLabel={t('members.memberPanel.blockMember')}
        tone="error"
        loading={update.isPending}
        onConfirm={() =>
          update.mutate({ status: 'BLOCKED' }, { onSuccess: () => setConfirmBlock(false) })
        }
      />
    </>
  );
}

const formatMetadata = (metadata: unknown) => JSON.stringify(metadata ?? {}, null, 2);

/** The member's metadata, a JSON object. Opens in a dialog: editable by the Owner, read-only otherwise. */
export function MetadataRow({ member, owner }: { member: Member; owner: boolean }) {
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
      return setError(t('members.memberPanel.metadataMustBeValidJson'));
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      return setError(t('members.memberPanel.metadataMustBeAJsonObject'));
    update.mutate(
      { metadata: parsed as Record<string, unknown> },
      { onSuccess: () => setOpen(false) },
    );
  };

  return (
    <Row icon={BracketsCurly} label={t('members.memberPanel.metadata')}>
      <span className={cn(!keys && 'opacity-50')}>
        {keys ? countOf(keys, 'field') : t('members.memberPanel.none')}
      </span>
      <RowAction
        icon={owner ? PencilSimple : Eye}
        label={
          owner ? t('members.memberPanel.editMetadata') : t('members.memberPanel.viewMetadata')
        }
        onClick={show}
      />
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t('members.memberPanel.memberMetadata')}
        description={t('members.memberPanel.extraFieldsYourSystemsKeepOn')}
        footer={
          owner ? (
            <>
              <Button
                className="btn-ghost"
                disabled={update.isPending}
                onClick={() => setOpen(false)}
              >
                {t('members.memberPanel.cancel')}
              </Button>
              <Button
                className="btn-primary"
                disabled={text === formatMetadata(member.metadata)}
                loading={update.isPending}
                onClick={save}
              >
                {t('members.memberPanel.save')}
              </Button>
            </>
          ) : (
            <Button className="btn-primary" onClick={() => setOpen(false)}>
              {t('members.memberPanel.close')}
            </Button>
          )
        }
      >
        <textarea
          aria-label={t('members.memberPanel.memberMetadata')}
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
  const name = member.displayName ?? member.email ?? t('members.memberPanel.unnamedMember');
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
              <span className="text-xs opacity-60">
                {t('members.memberPanel.joinedJoinedat', {
                  joinedAt: fmtDate(member.joinedAt),
                })}
              </span>
            </div>
          </div>
        </div>

        {/* Wraps onto its own line below the profile when the panel is too narrow for both. */}
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 divide-x-2 divide-base-300">
            <Stat
              label={t('members.memberPanel.pointsAvailable')}
              value={balance.confirmedBalance}
              lead
            />
            <Stat label={t('members.memberPanel.pendingEarn')} value={balance.pendingEarn} />
            <Stat
              label={t('members.memberPanel.pendingRedemption')}
              value={balance.pendingRedemption}
            />
          </div>
          <p className="text-xs opacity-60">
            {t('members.memberPanel.lifetimeearnedEarnedAndLifetimeredeemedR', {
              lifetimeEarned: fmtNumber(balance.lifetimeEarned),
              lifetimeRedeemed: fmtNumber(balance.lifetimeRedeemed),
            })}
            {balance.stale && ` ${t('members.memberPanel.pendingTransactionsMayStillChangeThe')}`}
          </p>
        </div>
      </section>

      <dl className="-mx-6">
        <Row icon={IdentificationBadge} label={t('members.memberPanel.memberId')}>
          <RowValue value={member.id} emptyText="" />
          <CopyButton value={member.id} size="sm" />
        </Row>
        {membership && membership.mode !== 'OFF' && (
          <Row icon={Medal} label={t('members.memberPanel.level')}>
            <MemberLevel memberId={member.id} settings={membership} owner={owner} />
          </Row>
        )}
        <PhoneRow member={member} />
        <ProfileRows member={member} />
        <LedgerRow member={member} />
        <MetadataRow member={member} owner={owner} />
      </dl>

      <Section title={t('members.memberPanel.pointsHistory')}>
        <BalanceHistory member={member} />
      </Section>

      <Section title={t('members.memberPanel.vouchers')}>
        <Vouchers memberId={member.id} />
      </Section>

      <Section title={t('members.memberPanel.sandbox')}>
        <SandboxSection memberId={member.id} />
      </Section>
    </>
  );
}

/**
 * The member's phone number, last 4 digits only, and whether they verified it with a code.
 * The full number is in the API and the members export, never on screen.
 */
export function PhoneRow({ member }: { member: Member }) {
  return (
    <Row icon={Phone} label={t('members.memberPanel.phone')}>
      {member.phoneNumber ? (
        <>
          <span className="font-mono text-xs opacity-80">{maskPhone(member.phoneNumber)}</span>
          {member.phoneVerifiedAt ? (
            <span
              className="badge badge-soft badge-success badge-sm"
              title={t('members.memberPanel.verifiedWithACodeOnPhoneverifiedat', {
                phoneVerifiedAt: fmtDate(member.phoneVerifiedAt),
              })}
            >
              {t('members.memberPanel.verified')}
            </span>
          ) : (
            <span className="badge badge-soft badge-sm">
              {t('members.memberPanel.notVerified')}
            </span>
          )}
        </>
      ) : (
        // Core sends a number only with the member's consent, and doesn't say whether one
        // was withheld: "not shared" is true either way, without telling a business more.
        <span className="opacity-50" title={t('members.memberPanel.theMemberHasntSharedAPhone')}>
          {t('members.memberPanel.notSharedWithYou')}
        </span>
      )}
    </Row>
  );
}

/**
 * What the member told this business at sign-up, when its sign-in page asked (Settings → Sign-in):
 * date of birth, gender, address, occupation, monthly income, marital status, and the channels they
 * agreed to get offers on. Only what Core sent shows: a business that asks for nothing sees no extra
 * rows.
 */
export function ProfileRows({ member }: { member: Member }) {
  return (
    <>
      {member.dateOfBirth && (
        <Row icon={Cake} label={t('members.memberPanel.dateOfBirth')}>
          <span className="text-sm">
            {/* A calendar day, not a moment: read in UTC so no time zone moves it. */}
            {dateFormat({
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone: 'UTC',
            }).format(new Date(`${member.dateOfBirth}T00:00:00Z`))}
          </span>
        </Row>
      )}
      {member.gender && (
        <Row icon={GenderIntersex} label={t('members.memberPanel.gender')}>
          <span className="text-sm">{t(`members.memberPanel.genderValue.${member.gender}`)}</span>
        </Row>
      )}
      {member.address && (
        <Row icon={MapPin} label={t('members.memberPanel.address')}>
          <span className="min-w-0 text-sm break-words">{member.address}</span>
        </Row>
      )}
      {member.occupation && (
        <Row icon={Briefcase} label={t('members.memberPanel.occupation')}>
          <span className="min-w-0 text-sm break-words">{member.occupation}</span>
        </Row>
      )}
      {member.monthlyIncome && (
        <Row icon={Money} label={t('members.memberPanel.monthlyIncome')}>
          <span className="text-sm">
            {t(`members.memberPanel.incomeValue.${member.monthlyIncome}`)}
          </span>
        </Row>
      )}
      {member.maritalStatus && (
        <Row icon={Heart} label={t('members.memberPanel.maritalStatus')}>
          <span className="text-sm">
            {t(`members.memberPanel.maritalValue.${member.maritalStatus}`)}
          </span>
        </Row>
      )}
      <OffersRow member={member} />
    </>
  );
}

const CHANNELS = ['email', 'sms', 'zalo'] as const;

/** The channels the member agreed to get this business's offers on, each with when; none, no row. */
function OffersRow({ member }: { member: Member }) {
  const agreed = CHANNELS.flatMap((channel) => {
    const since = member.marketingConsent?.[channel];
    return since ? [{ channel, since }] : [];
  });
  if (!agreed.length) return null;
  return (
    <Row icon={Megaphone} label={t('members.memberPanel.offersBy')}>
      <span className="flex min-w-0 flex-wrap justify-end gap-1.5">
        {agreed.map(({ channel, since }) => (
          <span key={channel} className="badge badge-soft badge-success badge-sm">
            {t('members.memberPanel.channelSince', {
              channel: t(`members.memberPanel.channel.${channel}`),
              date: fmtDate(since),
            })}
          </span>
        ))}
      </span>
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
    <Row icon={Scales} label={t('members.memberPanel.verifiedBalance')}>
      <span className="flex-1 text-sm opacity-70">
        {member.balance.creditAccountId
          ? t('members.memberPanel.keptInTheMembersOwnAccount')
          : t('members.memberPanel.noAccountUntilTheMemberFirst')}
      </span>
      <Button
        className="btn-ghost btn-sm"
        onClick={() => open({ kind: 'balance', memberId: member.id })}
      >
        {t('members.memberPanel.checkTheBalance')}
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
export function BalanceHistory({ member }: { member: Member }) {
  const history = useMemberHistory(member.id);
  const { slug } = useOrganization();
  const balance = member.balance.confirmedBalance;
  const items = history.data?.items;
  const { language } = useLanguage();
  const line = useMemo(
    () => (items ? balanceHistory(items, balance) : []),
    // The language too: balanceHistory writes its dates and labels in it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, balance, language],
  );
  const state = {
    label: t('members.memberPanel.balance'),
    height: 200,
    loading: history.isPending,
    error: history.error,
    retrying: history.isFetching,
    onRetry: () => void history.refetch(),
    emptyMessage: t('members.memberPanel.noPointsActivityYet'),
    placeholder: (
      <Loader
        variant="loading2"
        label={t('members.memberPanel.loadingPointsHistory')}
        block
        className="h-full min-h-0"
      />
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
            `${t('members.memberPanel.drawnFromTheLatest', { n: fmtNumber(HISTORY_LIMIT) })} `}
          {t('members.memberPanel.reversalsAreMadeByYourSystem')}
        </p>
        <Link className="btn btn-ghost btn-sm" to={transactionsPath(slug, { member: member.id })}>
          {t('members.memberPanel.showMore')}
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
        const waiting = pendingReason(tx);
        return (
          <li key={tx.id} className="flex items-center gap-3 px-3 py-2 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {TX_LABEL[tx.transactionType] ?? tx.transactionType}
                {amount != null && (
                  <span className="font-normal opacity-70">
                    {t('members.memberPanel.amountPoints', {
                      amount: fmtNumber(amount),
                    })}
                  </span>
                )}
              </p>
              <p className="text-xs opacity-60">{fmtDate(tx.createdAt)}</p>
              {failure && (
                <p className="truncate text-xs text-error" title={failure.detail}>
                  {t('members.memberPanel.failedLabel', {
                    label: failure.label,
                  })}
                </p>
              )}
              {waiting && (
                <p className="truncate text-xs opacity-70" title={waiting.detail}>
                  {waiting.label}
                </p>
              )}
            </div>
            {state && (
              <EvidenceMarker
                state={state}
                onOpen={() => open({ kind: 'transaction', transactionId: tx.id })}
              />
            )}
            <TraceButton traceKey={tx.id} />
          </li>
        );
      })}
    </ul>
  );
}

/** The vouchers the member has claimed, with their serial codes. */
export function Vouchers({ memberId }: { memberId: string }) {
  const vouchers = useMemberVouchers(memberId);

  if (vouchers.isPending)
    return (
      <Loader
        variant="loading2"
        label={t('members.memberPanel.loadingVouchers')}
        block
        className="min-h-16"
      />
    );
  if (vouchers.error)
    return <ErrorState error={vouchers.error} onRetry={() => void vouchers.refetch()} />;
  if (!vouchers.data.length)
    return <p className="text-sm opacity-60">{t('members.memberPanel.noVouchersClaimed')}</p>;

  return (
    <ul className="divide-y divide-base-300 rounded-box border border-base-300">
      {vouchers.data.map((owned) => (
        <li key={owned.id} className="flex items-center gap-3 px-3 py-2 text-sm">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">
              {owned.voucher?.title ?? t('members.memberPanel.voucher')}
            </p>
            <p className="text-xs opacity-60">
              <span className="font-mono">{owned.serialCode}</span>
              {t('members.memberPanel.claimedClaimedat', {
                claimedAt: fmtDate(owned.claimedAt),
              })}
            </p>
          </div>
          {/* The voucher's Copies tab words and colours. Without how it was issued, a waiting copy
              is just Pending, as on that tab's filter. */}
          <span className={cn('badge badge-soft badge-sm', STATUS_TONE[owned.status])}>
            {COPY_FILTER_LABELS[owned.status]}
          </span>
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
