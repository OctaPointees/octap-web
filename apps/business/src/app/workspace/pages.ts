import { useMatch } from 'react-router';
import {
  Activity,
  ArrowsLeftRight,
  ChartLineUp,
  ChatCircleDots,
  ChatCircleText,
  CreditCard,
  FileCsv,
  ShieldCheck,
  Gear,
  Key,
  Bell,
  Coins,
  SignIn,
  Medal,
  Layout,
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
import creditCardAnimation from 'react-useanimations/lib/creditCard';
import flagAnimation from 'react-useanimations/lib/flag';
import keyAnimation from 'react-useanimations/lib/key';
import lockAnimation from 'react-useanimations/lib/lock';
import layoutAnimation from 'react-useanimations/lib/layout';
import messageAnimation from 'react-useanimations/lib/messageCircle';
import notificationAnimation from 'react-useanimations/lib/notification';
import repeatAnimation from 'react-useanimations/lib/repeat';
import settingsAnimation from 'react-useanimations/lib/settings';
import shareAnimation from 'react-useanimations/lib/share';
import tagAnimation from 'react-useanimations/lib/tag';
import trendingUpAnimation from 'react-useanimations/lib/trendingUp';
import userCheckAnimation from 'react-useanimations/lib/userCheck';
import usersAnimation from 'react-useanimations/lib/users';
import type { OrganizationPage } from '@/app/organization/utils';
import { NAV_GROUPS } from './focus';
import { t } from '@octap/shared/i18n';

/** Phosphor icons for the toolbar menus; animated ones for the side panel. */
export const PAGES: Record<
  OrganizationPage | '',
  { label: string; icon: Icon; animation?: Animation }
> = {
  '': {
    get label() {
      return t('workspace.pages.dashboard');
    },

    icon: Layout,
    animation: layoutAnimation,
  },
  chat: {
    get label() {
      return t('workspace.pages.assistant');
    },

    icon: ChatCircleDots,
    animation: messageAnimation,
  },
  insights: {
    get label() {
      return t('workspace.pages.insights');
    },

    icon: ChartLineUp,
    animation: trendingUpAnimation,
  },
  vouchers: {
    get label() {
      return t('workspace.pages.vouchers');
    },

    icon: Ticket,
    animation: tagAnimation,
  },
  campaigns: {
    get label() {
      return t('workspace.pages.campaigns');
    },

    icon: Megaphone,
    animation: flagAnimation,
  },
  members: {
    get label() {
      return t('workspace.pages.members');
    },

    icon: UsersThree,
    animation: usersAnimation,
  },
  program: {
    get label() {
      return t('workspace.pages.program');
    },

    icon: Coins,
    animation: trendingUpAnimation,
  },
  notifications: {
    get label() {
      return t('workspace.pages.notifications');
    },

    icon: Bell,
    animation: notificationAnimation,
  },
  'sign-in': {
    get label() {
      return t('workspace.pages.signIn');
    },

    icon: SignIn,
    animation: userCheckAnimation,
  },
  membership: {
    get label() {
      return t('workspace.pages.membership');
    },

    icon: Medal,
    animation: flagAnimation,
  },
  transactions: {
    get label() {
      return t('workspace.pages.transactions');
    },

    icon: ArrowsLeftRight,
    animation: repeatAnimation,
  },
  disputes: {
    get label() {
      return t('workspace.pages.disputes');
    },

    icon: ChatCircleText,
    animation: messageAnimation,
  },
  'api-keys': {
    get label() {
      return t('workspace.pages.apiKeys');
    },

    icon: Key,
    animation: keyAnimation,
  },
  webhooks: {
    get label() {
      return t('workspace.pages.webhooks');
    },

    icon: ShareNetwork,
    animation: shareAnimation,
  },
  'request-log': {
    get label() {
      return t('workspace.pages.requestLog');
    },

    icon: Activity,
    animation: activityAnimation,
  },
  team: {
    get label() {
      return t('workspace.pages.team');
    },

    icon: UsersFour,
    animation: userCheckAnimation,
  },
  audit: {
    get label() {
      return t('workspace.pages.audit');
    },

    icon: ShieldCheck,
    animation: lockAnimation,
  },
  settings: {
    get label() {
      return t('workspace.pages.settings');
    },

    icon: Gear,
    animation: settingsAnimation,
  },
  billing: {
    get label() {
      return t('workspace.pages.planBilling');
    },

    icon: CreditCard,
    animation: creditCardAnimation,
  },
  // In Build, and in the account menu: the connections are the user's own.
  // No animation of its own: Webhooks' share icon beside it would read as the same page.
  'mcp-apps': {
    get label() {
      return t('workspace.pages.mcpApps');
    },

    icon: PlugsConnected,
  },
  // Reached from the export menus: large files prepared in the background.
  exports: {
    get label() {
      return t('workspace.pages.exports');
    },

    icon: FileCsv,
    animation: layoutAnimation,
  },
};

/**
 * The animated icon of the organization page that is open, such as the gear on any settings
 * page, or none outside an organization's pages.
 */
export function useCurrentPageAnimation(): Animation | undefined {
  const match = useMatch('/organizations/:slug/:page?/*');
  if (!match) return undefined;
  const page = (match.params.page ?? '') as OrganizationPage | '';
  return PAGES[page]?.animation;
}

/** The two tones of a page's top wash, and how strong it is. */
export type PageGlow = { a: string; b: string; strength?: string; height?: string };

const HOME: PageGlow = { a: 'var(--color-primary)', b: 'var(--color-accent)' };
/** Each sidebar group gets its own pair, so the areas of the console look apart. */
const GROUP_GLOWS: Record<string, PageGlow> = {
  program: { a: 'var(--color-tone-teal)', b: 'var(--color-tone-sky)' },
  build: { a: 'var(--color-accent)', b: 'var(--color-tone-violet)' },
  organization: { a: 'var(--color-tone-coral)', b: 'var(--color-tone-peach)' },
};

/**
 * The top wash for the organization page that is open: its sidebar group's tones, the brand's on
 * the dashboard and assistant (the dashboard stronger and taller), the brand's elsewhere.
 */
export function useCurrentPageGlow(): PageGlow {
  const match = useMatch('/organizations/:slug/:page?/*');
  const page = (match?.params.page ?? '') as OrganizationPage | '';
  if (!page) return { ...HOME, strength: '16%', height: '34rem' };
  const group = NAV_GROUPS.find((each) => each.pages.includes(page))?.id;
  return (group && GROUP_GLOWS[group]) || HOME;
}
