import { useMatch } from 'react-router';
import {
  Activity,
  ArrowsLeftRight,
  ChartLineUp,
  ChatCircleDots,
  CreditCard,
  FileCsv,
  ShieldCheck,
  Gear,
  Key,
  Layout,
  Medal,
  Megaphone,
  PlugsConnected,
  ShareNetwork,
  Ticket,
  UsersFour,
  UsersThree,
  type Icon,
} from 'phosphor-react';
import type { Animation } from 'react-useanimations';
import activityAnimation from 'react-useanimations/lib/activity';
import awardAnimation from 'react-useanimations/lib/award';
import creditCardAnimation from 'react-useanimations/lib/creditCard';
import flagAnimation from 'react-useanimations/lib/flag';
import keyAnimation from 'react-useanimations/lib/key';
import lockAnimation from 'react-useanimations/lib/lock';
import layoutAnimation from 'react-useanimations/lib/layout';
import messageAnimation from 'react-useanimations/lib/messageCircle';
import repeatAnimation from 'react-useanimations/lib/repeat';
import settingsAnimation from 'react-useanimations/lib/settings';
import shareAnimation from 'react-useanimations/lib/share';
import tagAnimation from 'react-useanimations/lib/tag';
import trendingUpAnimation from 'react-useanimations/lib/trendingUp';
import userCheckAnimation from 'react-useanimations/lib/userCheck';
import usersAnimation from 'react-useanimations/lib/users';
import PortalLayout from '@/components/layout/PortalLayout';
import type { NavOption } from '@/components/layout/SidePanel';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath, type OrganizationPage } from '@/app/organization/utils';
import { useRewardsNeedingMe } from '@/app/rewards/hooks/useRewards';
import { useLiveUpdates } from '@/app/live/useLiveUpdates';
import { AssistantBubble } from '@/app/assistant/components/AssistantBubble';
import { AssistantProvider } from '@/app/assistant/context/AssistantProvider';
import { ChatCrumb } from '@/app/assistant/components/ChatMenu';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { LicenseBanner } from '@/app/billing/components/LicenseBanner';
import { ProgramNotLiveBanner } from '@/app/dashboard/components/ProgramNotLiveBanner';
import { HelpMenu } from '@/components/layout/HelpMenu';
import { NAV_GROUPS, OWNER_PAGES } from './focus';
import { WorkspaceStatusBar } from './WorkspaceStatusBar';
import { useSearchWithTrace } from '@/app/trace/hooks/useSearchWithTrace';
import { EvidenceHost } from '@/app/evidence/EvidenceHost';
import { TraceHost } from '@/app/trace/TraceHost';

/** Phosphor icons for the toolbar menus; animated ones for the side panel. */
const PAGES: Record<OrganizationPage | '', { label: string; icon: Icon; animation?: Animation }> = {
  '': { label: 'Dashboard', icon: Layout, animation: layoutAnimation },
  chat: { label: 'Assistant', icon: ChatCircleDots, animation: messageAnimation },
  insights: { label: 'Insights', icon: ChartLineUp, animation: trendingUpAnimation },
  vouchers: { label: 'Vouchers', icon: Ticket, animation: tagAnimation },
  campaigns: { label: 'Campaigns', icon: Megaphone, animation: flagAnimation },
  members: { label: 'Members', icon: UsersThree, animation: usersAnimation },
  membership: { label: 'Membership levels', icon: Medal, animation: awardAnimation },
  transactions: { label: 'Transactions', icon: ArrowsLeftRight, animation: repeatAnimation },
  'api-keys': { label: 'API keys', icon: Key, animation: keyAnimation },
  webhooks: { label: 'Webhooks', icon: ShareNetwork, animation: shareAnimation },
  'request-log': { label: 'Request log', icon: Activity, animation: activityAnimation },
  team: { label: 'Team', icon: UsersFour, animation: userCheckAnimation },
  audit: { label: 'Audit', icon: ShieldCheck, animation: lockAnimation },
  settings: { label: 'Settings', icon: Gear, animation: settingsAnimation },
  billing: { label: 'Plan & Billing', icon: CreditCard, animation: creditCardAnimation },
  // In Build, and in the account menu: the connections are the user's own.
  // No animation of its own: Webhooks' share icon beside it would read as the same page.
  'mcp-apps': { label: 'MCP apps', icon: PlugsConnected },
  // Reached from the export menus: large files prepared in the background (OCT-403).
  exports: { label: 'Exports', icon: FileCsv, animation: layoutAnimation },
};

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
  const badges: Partial<Record<OrganizationPage, number>> = { vouchers: vouchersWaiting };

  const nav: NavOption[] = NAV_GROUPS.flatMap(({ label, pages }) =>
    pages
      .filter((page) => owner || !OWNER_PAGES.has(page))
      .map((page, index) => ({
        ...PAGES[page],
        path: organizationPath(slug, page || undefined),
        end: !page,
        badge: page ? badges[page] : undefined,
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
        searchPlaceholder="Search pages and members, or trace a key…"
        immersive={!!chat}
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
