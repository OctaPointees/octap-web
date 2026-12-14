import { useState } from 'react';
import { useAuth } from '@octap/shared/authentication';
import { Button, ConfirmDialog, useExitValue, useRowFlash } from '@octap/shared/components';
import { StatusBadge } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { useMemberAccess, type TeamMember } from '../hooks/useTeam';
import { TeamCard, TeamCardMessage, TeamCardLoader } from './TeamCard';
import { t } from '@octap/shared/i18n';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('');

/**
 * Everyone with access: Owners first, then Business Developers. An organization may have several of
 * each. An Owner suspends or restores a Developer, or makes one another Owner; nobody changes an
 * Owner's access, so co-Owners can't lock each other out. Ownership is never handed over.
 */
export function MembersCard({
  members,
  loading,
  error,
  onRetry,
}: {
  members?: TeamMember[];
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}) {
  const { identity } = useAuth();
  const access = useMemberAccess();
  const { flashRow, isFlashing } = useRowFlash();
  const [suspending, setSuspending] = useState<TeamMember | null>(null);
  const suspendingShown = useExitValue(suspending);
  const [promoting, setPromoting] = useState<TeamMember | null>(null);
  const promotingShown = useExitValue(promoting);
  const sorted = [...(members ?? [])].sort(
    (a, b) =>
      Number(b.persona === 'BUSINESS_OWNER') - Number(a.persona === 'BUSINESS_OWNER') ||
      a.fullName.localeCompare(b.fullName),
  );
  const busyWith = access.isPending ? access.variables.member.id : null;

  return (
    <TeamCard title={t('team.membersCard.peopleWithAccess')} count={members?.length}>
      {loading ? (
        <TeamCardLoader label={t('team.membersCard.loadingTeam')} />
      ) : error ? (
        <TeamCardMessage error={error} onRetry={onRetry} />
      ) : (
        <ul className="animate-reveal divide-y divide-base-300">
          {sorted.map((member) => {
            const owner = member.persona === 'BUSINESS_OWNER';
            const you = member.id === identity?.user.id;
            const suspended = member.status === 'SUSPENDED';
            return (
              <li
                key={member.id}
                className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3', {
                  'animate-flash-row': isFlashing(member.id),
                })}
              >
                <span
                  aria-hidden
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary',
                    suspended && 'bg-base-200 text-base-content/50',
                  )}
                >
                  {initials(member.fullName) || '?'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    <span className="truncate">{member.fullName}</span>
                    {you && (
                      <span className="badge badge-ghost badge-xs">
                        {t('team.membersCard.you')}
                      </span>
                    )}
                  </p>
                  <p className="truncate text-sm opacity-65">{member.email}</p>
                </div>
                <span
                  className={cn(
                    'badge badge-soft badge-sm',
                    owner ? 'badge-primary' : 'badge-neutral',
                  )}
                >
                  {owner ? t('team.membersCard.owner') : t('team.membersCard.developer')}
                </span>
                <StatusBadge status={member.status.toLowerCase()} />
                {!owner && (
                  <div className="flex w-56 justify-end gap-1">
                    {!suspended && (
                      <Button
                        className="btn-ghost btn-sm"
                        disabled={!!busyWith}
                        onClick={() => setPromoting(member)}
                      >
                        {t('team.membersCard.makeOwner')}
                      </Button>
                    )}
                    <Button
                      className="btn-ghost btn-sm"
                      loading={busyWith === member.id}
                      disabled={!!busyWith}
                      onClick={() =>
                        suspended
                          ? access.mutate(
                              { member, change: { status: 'ACTIVE' } },
                              { onSuccess: () => flashRow(member.id) },
                            )
                          : setSuspending(member)
                      }
                    >
                      {suspended ? t('team.membersCard.restore') : t('team.membersCard.suspend')}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={!!suspending}
        onOpenChange={(open) => !open && setSuspending(null)}
        title={t('team.membersCard.suspendAccess')}
        description={t('team.membersCard.valueCantOpenThisOrganizationUntil', {
          value: suspendingShown?.fullName ?? t('team.membersCard.thisDeveloper'),
        })}
        confirmLabel={t('team.membersCard.suspend')}
        tone="warning"
        loading={access.isPending}
        onConfirm={() =>
          suspending &&
          access.mutate(
            { member: suspending, change: { status: 'SUSPENDED' } },
            {
              onSuccess: ({ member }) => {
                flashRow(member.id);
                setSuspending(null);
              },
            },
          )
        }
      />

      <ConfirmDialog
        open={!!promoting}
        onOpenChange={(open) => !open && setPromoting(null)}
        title={t('team.membersCard.makeOwnerTitle', {
          name: promotingShown?.fullName ?? t('team.membersCard.thisDeveloper'),
        })}
        description={t('team.membersCard.makeOwnerBody')}
        confirmLabel={t('team.membersCard.makeOwner')}
        tone="warning"
        loading={access.isPending}
        onConfirm={() =>
          promoting &&
          access.mutate(
            { member: promoting, change: { persona: 'BUSINESS_OWNER' } },
            {
              onSuccess: ({ member }) => {
                flashRow(member.id);
                setPromoting(null);
              },
            },
          )
        }
      />
    </TeamCard>
  );
}
