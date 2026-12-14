import { useState } from 'react';
import { LockSimple, Plus } from 'phosphor-react';
import { Button, useRowFlash } from '@octap/shared/components';
import { EmptyState, PageHeader } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { useTeam } from './hooks/useTeam';
import { InvitationsCard } from './components/InvitationsCard';
import { InviteDialog } from './components/InviteDialog';
import { MembersCard } from './components/MembersCard';
import { FounderChangeCard } from './components/FounderChangeCard';
import { t } from '@octap/shared/i18n';

/**
 * The organization's members and Developer invitations. An organization may have several Owners;
 * Core lets only Owners read or change the team, so anyone else sees why the section is closed
 * instead of a failed request.
 */
export default function TeamPage() {
  const { owner } = useOrganization();
  const { staff, invitations } = useTeam();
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
          <MembersCard
            members={staff.data}
            loading={staff.isPending}
            error={staff.error}
            onRetry={() => void staff.refetch()}
          />
          <FounderChangeCard members={staff.data} />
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
