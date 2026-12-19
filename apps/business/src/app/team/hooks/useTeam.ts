import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { emailPollInterval } from '../domain/invitations';
import type {
  ConsoleOrganizationsInvitationsResponse,
  ConsoleOrganizationsInviteResponse,
  ConsoleOrganizationsStaffResponse,
} from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { t } from '@octap/shared/i18n';

export type TeamMember = ConsoleOrganizationsStaffResponse[number];
export type Invitation = ConsoleOrganizationsInvitationsResponse[number];

/** Query keys for an organization's team. Signing out clears them. */
export const teamKeys = {
  staff: (organizationId: string) => ['console', 'organization', organizationId, 'staff'] as const,
  invitations: (organizationId: string) =>
    ['console', 'organization', organizationId, 'invitations'] as const,
};

/**
 * Each write below updates the cached list from Core's answer, so it skips the app-wide refresh
 * after a mutation: one request per action, nothing fetched again.
 */
const cacheOnly = { invalidates: [] };

/** The staff and invitations, loaded side by side. Core lets only Owners read them. */
export function useTeam() {
  const { api } = useAuth();
  const { organizationId, owner } = useOrganization();
  const staff = useQuery({
    queryKey: teamKeys.staff(organizationId),
    queryFn: () => unwrap(api.console.staff({ organizationId })),
    enabled: owner,
  });
  // When an email was first seen still sending, so the polling slows and then stops.
  const sendingSince = useRef<number | null>(null);
  const invitations = useQuery({
    queryKey: teamKeys.invitations(organizationId),
    queryFn: () => unwrap(api.console.invitations({ organizationId })),
    enabled: owner,
    // Core sends an invitation email in the background when SMTP is slow or refuses it, retrying
    // for hours: read the list again, less and less often, while a pending email is still sending.
    refetchInterval: (query) => {
      if (!emailStillSending(query.state.data)) {
        sendingSince.current = null;
        return false;
      }
      sendingSince.current ??= Date.now();
      return emailPollInterval(Date.now() - sendingSince.current);
    },
  });
  return { staff, invitations };
}

/** Whether a pending invitation's email is still on its way (Core is still trying it). */
export function emailStillSending(invitations: Invitation[] | undefined): boolean {
  return !!invitations?.some(
    (invite) => invite.status === 'PENDING' && invite.emailDelivery === 'SENDING',
  );
}

/**
 * The invitation as the list shows it, from Core's answer to a create or a resend: always a pending
 * invitation, whose status Core's answer types only as a string.
 */
const listed = (created: ConsoleOrganizationsInviteResponse): Invitation => ({
  id: created.id,
  email: created.email,
  status: created.status as Invitation['status'],
  expiresAt: created.expiresAt,
  persona: created.persona,
  emailDelivery: created.emailDelivery,
});

/**
 * Invites a Developer by email. Core answers with the invitation, its one-time token, and how far
 * the invitation email got (`emailDelivery`, null when Core sends no email). Invitations are always
 * for Business Developers; an Owner makes one an Owner afterwards.
 */
/** The role an invitation gives. */
export type InvitePersona = 'BUSINESS_DEVELOPER' | 'BUSINESS_OWNER';

/** Invites a Business Developer, or an Owner (Khánh, 2026-12-20). */
export function useInvite() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    meta: cacheOnly,
    // An Owner's invitation asks for a code from the inviting Owner's email; the shared dialog
    // asks for it and sends the invitation again.
    mutationFn: ({ email, persona }: { email: string; persona: InvitePersona }) =>
      unwrap(api.console.invite({ organizationId, body: { email, persona } })),
    onSuccess: (created) => {
      cache.setQueryData<Invitation[]>(teamKeys.invitations(organizationId), (list = []) => [
        listed(created),
        ...list.filter((row) => row.id !== created.id),
      ]);
    },
    onError: (cause) => notify.error(cause, t('team.useTeam.couldNotCreateTheInvitation')),
  });
}

/** Emails a pending invitation again with a new link; the link sent before stops working. */
export function useResendInvitation() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    meta: cacheOnly,
    mutationFn: (invitation: Invitation) =>
      unwrap(api.console.resendInvitation({ organizationId, id: invitation.id })),
    onSuccess: (resent) => {
      cache.setQueryData<Invitation[]>(teamKeys.invitations(organizationId), (list) =>
        list?.map((row) => (row.id === resent.id ? listed(resent) : row)),
      );
      notify.success(
        resent.emailDelivery === 'SENT'
          ? t('team.useTeam.invitationEmailedAgain')
          : t('team.useTeam.sendingTheInvitationAgain'),
        t('team.useTeam.newLinkWentTo', { email: resent.email }),
      );
    },
    onError: (cause) => notify.error(cause, t('team.useTeam.couldNotResendTheInvitation')),
  });
}

/** Revokes a pending invitation, so its link stops working. */
export function useRevokeInvitation() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    meta: cacheOnly,
    mutationFn: async (invitation: Invitation) => {
      await unwrap(api.console.revokeOrganizations({ organizationId, id: invitation.id }));
      return invitation;
    },
    onSuccess: (revoked) => {
      cache.setQueryData<Invitation[]>(teamKeys.invitations(organizationId), (list) =>
        list?.map((row) => (row.id === revoked.id ? { ...row, status: 'REVOKED' } : row)),
      );
      notify.success(t('team.useTeam.invitationRevoked'), revoked.email);
    },
    onError: (cause) => notify.error(cause, t('team.useTeam.couldNotRevokeTheInvitation')),
  });
}

/**
 * One change to another member: suspend or restore them (`status`), or make them an Owner or a
 * Business Developer (`persona`). Only the founder changes another Owner; Core enforces it.
 */
export type MemberChange =
  { status: 'ACTIVE' | 'SUSPENDED' } | { persona: 'BUSINESS_OWNER' | 'BUSINESS_DEVELOPER' };

export function useMemberAccess() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    meta: cacheOnly,
    mutationFn: async ({ member, change }: { member: TeamMember; change: MemberChange }) => {
      await unwrap(api.console.staffAccess({ organizationId, userId: member.id, body: change }));
      return { member, change };
    },
    onSuccess: ({ member, change }) => {
      cache.setQueryData<TeamMember[]>(teamKeys.staff(organizationId), (list) =>
        list?.map((row) => (row.id === member.id ? { ...row, ...change } : row)),
      );
    },
    onError: (cause) => notify.error(cause, t('team.useTeam.couldNotChangeAccess')),
  });
}
