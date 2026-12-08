import { useMatch } from 'react-router';
import { useAuth } from '@octap/shared/authentication';
import PortalLayout from '@/components/layout/PortalLayout';
import type { NavOption } from '@/components/layout/SidePanel';
import { platformAdminLinks } from '@/components/layout/nav';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath, type OrganizationPage } from '@/app/organization/utils';
import { useRewardsNeedingMe } from '@/app/rewards/hooks/useRewards';
import { useLiveUpdates } from '@/app/live/useLiveUpdates';
import { AssistantBubble } from '@/app/assistant/components/AssistantBubble';
import { AssistantProvider } from '@/app/assistant/context/AssistantProvider';
import { ChatCrumb } from '@/app/assistant/components/ChatMenu';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { LicenseBanner } from '@/app/billing/components/LicenseBanner';
import { PAGES } from './pages';
import { FOCUS_PAGES, OWNER_PAGES, useFocus } from './focus';
import { FocusToggle } from './FocusToggle';
import { WorkspaceStatusBar } from './WorkspaceStatusBar';
import { EvidenceHost } from '@/app/evidence/EvidenceHost';

// Core has no member search yet.
const noSearch = () => ({ data: [], isFetching: false });

/**
 * The shell around an organization's pages. The sidebar lists the pages of the current focus
 * (Business or Developer, switched at the top of the sidebar or in the top bar); every page stays
 * reachable by URL either way.
 */
export default function WorkspaceLayout() {
  const { identity } = useAuth();
  const { slug, membership, owner } = useOrganization();
  const focus = useFocus();
  // The assistant's page, with or without a chat open.
  const chat = useMatch('/organizations/:slug/chat/:chatId?');
  useLiveUpdates();
  const vouchersWaiting = useRewardsNeedingMe();
  const badges: Partial<Record<OrganizationPage, number>> = { vouchers: vouchersWaiting };

  const nav: NavOption[] = FOCUS_PAGES[focus]
    .filter((page) => owner || !OWNER_PAGES.has(page))
    .map((page) => ({
      ...PAGES[page],
      path: organizationPath(slug, page || undefined),
      end: !page,
      badge: page ? badges[page] : undefined,
    }));

  return (
    // Here, not in a page, so moving between pages keeps an answer coming.
    <AssistantProvider>
      <PortalLayout
        subtitle={membership.name}
        nav={[...nav, ...platformAdminLinks(identity)]}
        sideHeader={(retracted) => <FocusToggle compact={retracted} />}
        useSearch={noSearch}
        searchPlaceholder="Search pages…"
        immersive={!!chat}
        crumb={chat && <ChatCrumb chatId={chat.params.chatId ?? null} />}
        statusBar={<WorkspaceStatusBar />}
        toolbarActions={<NotificationBell />}
        banner={<LicenseBanner />}
      />
      {/* Ledger evidence opened from any page of the organization (OCT-328). */}
      <EvidenceHost />
      {/* The chat page is the assistant, so the bubble stays away there. */}
      {!chat && <AssistantBubble />}
    </AssistantProvider>
  );
}
