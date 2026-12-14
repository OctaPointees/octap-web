import { useMatch } from 'react-router';
import { SuspensionNoticeBanner } from '@/app/organization/components/SuspensionNoticeBanner';
import { ClosureNoticeBanner } from '@/app/organization/components/ClosureNoticeBanner';
import PortalLayout from '@/components/layout/PortalLayout';
import type { NavOption } from '@octap/shared/frame';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath, type OrganizationPage } from '@/app/organization/utils';
import { useRewardsNeedingMe } from '@/app/rewards/hooks/useRewards';
import { useLiveUpdates } from '@/app/live/useLiveUpdates';
import { AssistantBubble } from '@/app/assistant/components/AssistantBubble';
import { AnsweringDot } from '@/app/assistant/components/AnsweringDot';
import { useAskAssistant } from '@/app/assistant/hooks/useAskAssistant';
import { AssistantProvider } from '@/app/assistant/context/AssistantProvider';
import { ChatCrumb } from '@/app/assistant/components/ChatMenu';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { LicenseBanner } from '@/app/billing/components/LicenseBanner';
import { PAGES, useCurrentPageGlow } from './pages';
import { ProgramNotLiveBanner } from '@/app/dashboard/components/ProgramNotLiveBanner';
import { HelpMenu } from '@/components/layout/HelpMenu';
import { NAV_GROUPS, OWNER_PAGES } from './focus';
import { WorkspaceStatusBar } from './WorkspaceStatusBar';
import { useSearchWithTrace } from '@/app/trace/hooks/useSearchWithTrace';
import { EvidenceHost } from '@/app/evidence/EvidenceHost';
import { TraceHost } from '@/app/trace/TraceHost';
import { t } from '@octap/shared/i18n';

/**
 * The shell around an organization's pages. The sidebar is one menu for every role, in fixed groups
 * (Run program, Build, Organization); a Developer just doesn't see the Owner-only pages.
 */
export default function WorkspaceLayout() {
  const { slug, membership, owner } = useOrganization();
  // The assistant's page, with or without a chat open.
  const chat = useMatch('/organizations/:slug/chat/:chatId?');
  useLiveUpdates();
  const vouchersWaiting = useRewardsNeedingMe();
  const glow = useCurrentPageGlow();
  const badges: Partial<Record<OrganizationPage, number>> = { vouchers: vouchersWaiting };

  const nav: NavOption[] = NAV_GROUPS.flatMap(({ label, pages }) =>
    pages
      .filter((page) => owner || !OWNER_PAGES.has(page))
      .map((page, index) => ({
        ...PAGES[page],
        path: organizationPath(slug, page || undefined),
        end: !page,
        badge: page ? badges[page] : undefined,
        // The Assistant shows when an answer is being written.
        ...(page === 'chat' && { adornment: <AnsweringDot /> }),
        // The group's heading goes above its first page.
        group: index === 0 ? label : undefined,
      })),
  );

  return (
    // Here, not in a page, so moving between pages keeps an answer coming.
    <AssistantProvider>
      <PortalLayout
        subtitle={membership.name}
        nav={nav}
        useSearch={useSearchWithTrace}
        useAsk={useAskAssistant}
        glow={glow}
        searchPlaceholder={t('workspace.workspace.searchPagesAndMembersOrTrace')}
        immersive={!!chat}
        floatingCorner={!chat}
        crumb={chat && <ChatCrumb chatId={chat.params.chatId ?? null} />}
        statusBar={<WorkspaceStatusBar />}
        toolbarActions={
          <>
            <HelpMenu />
            <NotificationBell />
          </>
        }
        banner={
          <>
            <SuspensionNoticeBanner />
            <ClosureNoticeBanner />
            <LicenseBanner />
            <ProgramNotLiveBanner />
          </>
        }
      />
      {/* Ledger evidence opened from any page of the organization (OCT-328). */}
      <EvidenceHost />
      <TraceHost />
      {/* The chat page is the assistant, so the bubble stays away there. */}
      {!chat && <AssistantBubble />}
    </AssistantProvider>
  );
}
