import { useEffect, useRef } from 'react';
import { Navigate, useLocation, useMatch } from 'react-router';
import { SuspensionNoticeBanner } from '@/app/organization/components/SuspensionNoticeBanner';
import { ClosureNoticeBanner } from '@/app/organization/components/ClosureNoticeBanner';
import PortalLayout from '@/components/layout/PortalLayout';
import type { NavOption } from '@octap/shared/frame';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath, type OrganizationPage } from '@/app/organization/utils';
import { useRewardsNeedingMe } from '@/app/rewards/hooks/useRewards';
import { useOpenDisputeCount } from '@/app/disputes/hooks/useDisputes';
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
import { lockedReason } from '@/app/dashboard/domain/setup';
import { pageOf } from '@/app/assistant/domain/openPage';
import { setupStage, type SetupStage } from '@/app/settings/domain/program';
import { useProgramRequests } from '@/app/settings/hooks/useProgramRequests';
import { notify } from '@octap/shared/components';
import { HelpMenu } from '@/components/layout/HelpMenu';
import { NAV_GROUPS, OWNER_PAGES } from './focus';
import { useNotificationSummary } from '@/app/notifications/hooks/useNotifications';
import { WorkspaceStatusBar } from './WorkspaceStatusBar';
import { useSearchWithTrace } from '@/app/trace/hooks/useSearchWithTrace';
import { EvidenceHost } from '@/app/evidence/EvidenceHost';
import { TraceHost } from '@/app/trace/TraceHost';
import { t } from '@octap/shared/i18n';

/** Where the program's set-up stands: only `live` opens every page. */
function useSetupStage(): SetupStage {
  const { organization } = useOrganization();
  const requests = useProgramRequests();
  return setupStage(organization.program, requests.data);
}

/** The assistant answers questions from search only once the program is live. */
function useAskWhenLive() {
  const ask = useAskAssistant();
  return useSetupStage() === 'live' ? ask : undefined;
}

/** Back to the dashboard from a page that isn't open yet, saying why, once. */
function LockedRedirect({ to, page, why }: { to: string; page: string; why: string }) {
  const told = useRef(false);
  useEffect(() => {
    if (told.current) return;
    told.current = true;
    notify.info(t('dashboard.setup.pageLocked', { page }), why);
  }, [page, why]);
  return <Navigate to={to} replace />;
}

/**
 * The shell around an organization's pages. The sidebar is one menu for every role, in fixed groups
 * (Run program, Build, Organization); a Developer just doesn't see the Owner-only pages. Until the
 * points rules are live, only the dashboard, Settings, the plan and the inbox open, for everyone:
 * the other pages are left out of the menu, and their addresses lead back to the dashboard.
 */
export default function WorkspaceLayout() {
  const { slug, membership, owner } = useOrganization();
  const stage = useSetupStage();
  const current = pageOf(useLocation().pathname);
  // The assistant's page, with or without a chat open.
  const chat = useMatch('/organizations/:slug/chat/:chatId?');
  useLiveUpdates();
  const vouchersWaiting = useRewardsNeedingMe();
  const glow = useCurrentPageGlow();
  const unread = useNotificationSummary().data?.unread;
  // Disputes open only once the program is live, like the page itself.
  const openDisputes = useOpenDisputeCount(stage === 'live');
  const badges: Partial<Record<OrganizationPage, number>> = {
    vouchers: vouchersWaiting,
    disputes: openDisputes,
    notifications: unread || undefined,
  };

  const nav: NavOption[] = NAV_GROUPS.flatMap(({ label, pages }) =>
    pages
      .filter((page) => owner || !OWNER_PAGES.has(page))
      // Until the program is live, a closed page isn't shown at all, rather than shown locked.
      .filter((page) => !lockedReason(stage, page || 'dashboard', owner))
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

  const closedHere = lockedReason(stage, current, owner);
  if (closedHere) {
    const label = PAGES[current as OrganizationPage]?.label ?? current;
    return <LockedRedirect to={organizationPath(slug)} page={label} why={closedHere} />;
  }
  const live = stage === 'live';

  return (
    // Here, not in a page, so moving between pages keeps an answer coming.
    <AssistantProvider>
      <PortalLayout
        subtitle={membership.name}
        nav={nav}
        useSearch={useSearchWithTrace}
        useAsk={useAskWhenLive}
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
      {/* Ledger evidence opened from any page of the organization. */}
      <EvidenceHost />
      <TraceHost />
      {/* The chat page is the assistant, so the bubble stays away there, and until the program is live. */}
      {!chat && live && <AssistantBubble />}
    </AssistantProvider>
  );
}
