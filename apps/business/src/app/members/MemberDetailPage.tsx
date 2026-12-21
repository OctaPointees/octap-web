import {
  ArrowCircleDown,
  ArrowCircleUp,
  ArrowLeft,
  Coins,
  IdentificationBadge,
  Medal,
  Scales,
  Ticket,
} from 'phosphor-react';
import { Link, useParams } from 'react-router';
import { Button } from '@octap/shared/components';
import { useEvidenceLink } from '@octap/shared/evidence';
import { maskPhone } from '@octap/shared/utils';
import { t } from '@octap/shared/i18n';
import { HistoryLink } from '@/app/audit/components/HistoryLink';
import { useMembershipSettings } from '@/app/membership/hooks/useMembership';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { transactionsPath } from '@/app/organization/utils';
import { CopyButton } from '@/components/shared/Controls';
import { Card, ErrorState, PageHeader, StatCard } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtDate, fmtNumber } from '@/utils/format';
import { useBackToCameFrom } from '@/app/workspace/cameFrom';
import {
  BalanceHistory,
  MetadataRow,
  PhoneRow,
  ProfileRows,
  Row,
  RowValue,
  StatusControl,
  Vouchers,
} from './components/MemberPanel';
import { MemberLevel } from './components/LevelRow';
import { SandboxSection } from './components/SandboxSection';
import { initials } from './components/initials';
import { useMember, useMemberVouchers, type Member } from './hooks/useMembers';

/**
 * One member on a page of its own. Every link to a member opens here for now; the side panel is
 * kept for later. The balance leads as figures across the top, activity takes the wide column and
 * the profile sits beside it; on a small screen it all stacks.
 */
export default function MemberDetailPage() {
  const { memberId = '' } = useParams();
  // Back to the page the member was opened from; with no way to tell, to the Members list.
  const backTo = useBackToCameFrom({ to: '..', label: t('members.members.members') });
  const member = useMember(memberId || null);

  const back = (
    <Link
      to={backTo.to}
      state={backTo.state}
      relative="path"
      className="link mt-6 inline-flex items-center gap-1 text-sm"
    >
      <ArrowLeft /> {backTo.label}
    </Link>
  );
  if (member.error)
    return (
      <>
        {back}
        <ErrorState error={member.error} onRetry={() => void member.refetch()} />
      </>
    );
  if (!member.data)
    return (
      <>
        {back}
        <Loader
          variant="loading2"
          size="lg"
          showLabel
          label={t('members.memberPanel.loadingMemberDetails')}
          block
          className="min-h-64"
        />
      </>
    );
  return (
    <>
      {back}
      <MemberPage key={member.data.id} member={member.data} />
    </>
  );
}

function MemberPage({ member }: { member: Member }) {
  const { owner } = useOrganization();
  const name = member.displayName ?? member.email ?? t('members.memberPanel.unnamedMember');
  const contact = member.displayName
    ? (member.email ?? maskPhone(member.phoneNumber))
    : maskPhone(member.phoneNumber);

  return (
    // A trial of G2 (squircle) corners, on this page only for now.
    <div className="corners-smooth">
      <PageHeader
        icon={
          <span
            aria-hidden
            className="flex size-16 shrink-0 items-center justify-center rounded-box border-2 border-base-300 bg-primary/5 text-xl font-semibold text-primary"
          >
            {initials(name)}
          </span>
        }
        title={<span className="block max-w-full truncate">{name}</span>}
        description={
          <span className="flex flex-wrap items-center gap-x-2">
            {contact && <span>{contact}</span>}
            {contact && <span aria-hidden>·</span>}
            <span>
              {t('members.memberPanel.joinedJoinedat', { joinedAt: fmtDate(member.joinedAt) })}
            </span>
          </span>
        }
        actions={
          <>
            <StatusControl member={member} />
            <HistoryLink targetType="member" targetId={member.id} />
          </>
        }
      />

      <BalanceFigures member={member} />

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-2">
          <Card title={t('members.memberPanel.pointsHistory')} bodyClassName="flex flex-col gap-3">
            <BalanceHistory member={member} />
          </Card>
          <Card title={t('members.memberPanel.vouchers')}>
            <Vouchers memberId={member.id} />
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Card title={t('members.memberPage.profile')} bodyClassName="p-0 pt-2">
            <ProfileList member={member} owner={owner} />
          </Card>
          <LedgerCard member={member} />
          <Card title={t('members.memberPanel.sandbox')}>
            <SandboxSection memberId={member.id} />
          </Card>
        </div>
      </div>
    </div>
  );
}

/** The balance as four figures, with the lifetime totals under the first. */
function BalanceFigures({ member }: { member: Member }) {
  const { balance } = member;
  const { slug } = useOrganization();
  const vouchers = useMemberVouchers(member.id);
  const ready = vouchers.data?.filter((copy) => copy.status === 'AVAILABLE').length;
  return (
    <section
      aria-label={t('members.memberPanel.balance')}
      className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <StatCard
        label={t('members.memberPanel.pointsAvailable')}
        tone="teal"
        icon={Coins}
        to={transactionsPath(slug, { member: member.id })}
        explanation={t('members.memberPage.pointsAvailableExplanation')}
        value={fmtNumber(balance.confirmedBalance)}
        hint={
          balance.stale
            ? t('members.memberPanel.pendingTransactionsMayStillChangeThe')
            : t('members.memberPanel.lifetimeearnedEarnedAndLifetimeredeemedR', {
                lifetimeEarned: fmtNumber(balance.lifetimeEarned),
                lifetimeRedeemed: fmtNumber(balance.lifetimeRedeemed),
              })
        }
      />
      <StatCard
        label={t('members.memberPanel.pendingEarn')}
        tone="amber"
        icon={ArrowCircleUp}
        to={transactionsPath(slug, { member: member.id, type: 'earn', status: 'pending' })}
        explanation={t('members.memberPage.pendingEarnExplanation')}
        value={fmtNumber(balance.pendingEarn)}
      />
      <StatCard
        label={t('members.memberPanel.pendingRedemption')}
        tone="amber"
        icon={ArrowCircleDown}
        to={transactionsPath(slug, { member: member.id, type: 'redeem', status: 'pending' })}
        explanation={t('members.memberPage.pendingRedemptionExplanation')}
        value={fmtNumber(balance.pendingRedemption)}
      />
      <StatCard
        label={t('members.memberPage.vouchersHeld')}
        tone="blue"
        icon={Ticket}
        hint={ready !== undefined && t('members.memberPage.readyToUse', { n: fmtNumber(ready) })}
        explanation={t('members.memberPage.vouchersHeldExplanation')}
        value={vouchers.data ? fmtNumber(vouchers.data.length) : '–'}
      />
    </section>
  );
}

/** The panel's detail rows, in a card: its dividers end at the card's edges, the last one dropped. */
function ProfileList({ member, owner }: { member: Member; owner: boolean }) {
  const membership = useMembershipSettings().data;
  return (
    // The last row's divider would double the card's own border.
    <dl className="[&>div:last-child]:border-b-0">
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
      <MetadataRow member={member} owner={owner} />
    </dl>
  );
}

/**
 * Whether the balance is the one on the member's own ledger account. Reading the ledger takes a
 * moment, so it is read when asked, in the evidence view.
 */
function LedgerCard({ member }: { member: Member }) {
  const { open } = useEvidenceLink();
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Scales size={18} aria-hidden /> {t('members.memberPanel.verifiedBalance')}
        </span>
      }
      bodyClassName="flex flex-col items-start gap-3"
    >
      <p className="text-sm opacity-70">
        {member.balance.creditAccountId
          ? t('members.memberPanel.keptInTheMembersOwnAccount')
          : t('members.memberPanel.noAccountUntilTheMemberFirst')}
      </p>
      <Button
        className="btn-sm btn-outline"
        onClick={() => open({ kind: 'balance', memberId: member.id })}
      >
        {t('members.memberPanel.checkTheBalance')}
      </Button>
    </Card>
  );
}
