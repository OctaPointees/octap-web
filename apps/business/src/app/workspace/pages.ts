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
import repeatAnimation from 'react-useanimations/lib/repeat';
import settingsAnimation from 'react-useanimations/lib/settings';
import shareAnimation from 'react-useanimations/lib/share';
import tagAnimation from 'react-useanimations/lib/tag';
import trendingUpAnimation from 'react-useanimations/lib/trendingUp';
import userCheckAnimation from 'react-useanimations/lib/userCheck';
import usersAnimation from 'react-useanimations/lib/users';
import type { OrganizationPage } from '@/app/organization/utils';
import { NAV_GROUPS } from './focus';

/** Phosphor icons for the toolbar menus; animated ones for the side panel. */
export const PAGES: Record<
  OrganizationPage | '',
  { label: string; icon: Icon; animation?: Animation }
> = {
  '': { label: 'Dashboard', icon: Layout, animation: layoutAnimation },
  chat: { label: 'Assistant', icon: ChatCircleDots, animation: messageAnimation },
  insights: { label: 'Insights', icon: ChartLineUp, animation: trendingUpAnimation },
  vouchers: { label: 'Vouchers', icon: Ticket, animation: tagAnimation },
  campaigns: { label: 'Campaigns', icon: Megaphone, animation: flagAnimation },
  members: { label: 'Members', icon: UsersThree, animation: usersAnimation },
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
  'Run program': { a: 'var(--color-tone-teal)', b: 'var(--color-tone-sky)' },
  Build: { a: 'var(--color-accent)', b: 'var(--color-tone-violet)' },
  Organization: { a: 'var(--color-tone-coral)', b: 'var(--color-tone-peach)' },
};

/**
 * The top wash for the organization page that is open: its sidebar group's tones, the brand's on
 * the dashboard and assistant (the dashboard stronger and taller), the brand's elsewhere.
 */
export function useCurrentPageGlow(): PageGlow {
  const match = useMatch('/organizations/:slug/:page?/*');
  const page = (match?.params.page ?? '') as OrganizationPage | '';
  if (!page) return { ...HOME, strength: '16%', height: '34rem' };
  const group = NAV_GROUPS.find((each) => each.pages.includes(page))?.label;
  return (group && GROUP_GLOWS[group]) || HOME;
}
