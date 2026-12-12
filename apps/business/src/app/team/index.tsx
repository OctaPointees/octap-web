import { useState } from 'react';
import { LockSimple, Plus } from 'phosphor-react';
import { Button, useRowFlash } from '@octap/shared/components';
import { EmptyState, PageHeader } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { fmtDate } from '@/utils/format';
import { usePendingTransfer } from './hooks/useOwnershipTransfer';
import { useTeam } from './hooks/useTeam';
import { InvitationsCard } from './components/InvitationsCard';
import { InviteDialog } from './components/InviteDialog';
import { MembersCard } from './components/MembersCard';
import { t } from '@octap/shared/i18n';

/**
 * The organization's members and Developer invitations. Core lets only the Owner read or change
 * them, so anyone else sees why the section is closed instead of a failed request.
 */
export default function TeamPage() {
  const { owner } = useOrganization();
  const { staff, invitations } = useTeam();
  const transfer = usePendingTransfer().data;
  const [inviting, setInviting] = useState(false);
  const { flashRow, isFlashing } = useRowFlash();

  return (
    <>
      <PageHeader
        title={t('team.team.team')}
        description={t('team.team.whoCanOpenThisOrganizationIn')}
        actions={
          owner && (
            <Button className="btn-primary btn-sm" onClick={() => setInviting(true)}>
              <Plus size={16} className="mr-1.5" /> {t('team.team.inviteDeveloper')}
            </Button>
          )
        }
      />

      {owner ? (
        <div className="flex flex-col gap-6">
          {transfer && (
            <div role="status" className="alert alert-info alert-soft text-sm">
              <span>
                {t('team.team.making')}{' '}
                <strong>
                  {transfer.targetName ?? transfer.targetEmail ?? t('team.team.aDeveloper')}
                </strong>
                {transfer.targetName && transfer.targetEmail && ` (${transfer.targetEmail})`}{' '}
                {t('team.team.theOwnerIsWaitingForA', {
                  createdAt: fmtDate(transfer.createdAt),
                })}
              </span>
            </div>
          )}
          <MembersCard
            members={staff.data}
            loading={staff.isPending}
            error={staff.error}
            onRetry={() => void staff.refetch()}
          />
          <InvitationsCard
            invitations={invitations.data}
            loading={invitations.isPending}
            error={invitations.error}
            onRetry={() => void invitations.refetch()}
            isHighlighted={isFlashing}
          />
          <InviteDialog open={inviting} onOpenChange={setInviting} onInvited={flashRow} />
        </div>
      ) : (
        <EmptyState
          icon={LockSimple}
          title={t('team.team.youCantViewThisSection')}
          description={t('team.team.onlyTheOrganizationsOwnerCanSee')}
        />
      )}
    </>
  );
}
