import type { SettingsGroup } from '@/app/settings/domain/groups';
import type { FormEvent } from 'react';
import type { OrganizationType } from '@octap/internal-sdk';

/** The organization's pages, one per feature, under `/organizations/:slug`. */
export type OrganizationPage =
  | 'chat'
  | 'insights'
  | 'vouchers'
  | 'campaigns'
  | 'members'
  | 'transactions'
  | 'api-keys'
  | 'webhooks'
  | 'request-log'
  | 'team'
  | 'audit'
  | 'settings'
  | 'billing'
  | 'mcp-apps'
  | 'exports';

/** `/organizations/:slug`, the dashboard, or one of its feature pages. */
export const organizationPath = (slug: string, page?: OrganizationPage) =>
  ['/organizations', slug, page].filter(Boolean).join('/');

/** One of the assistant's chats, or a new one. */
export const chatPath = (slug: string, chatId?: string | null) =>
  [organizationPath(slug, 'chat'), chatId].filter(Boolean).join('/');

/** A member's panel, opened over the Members page. */
export const memberPath = (slug: string, memberId: string) =>
  `${organizationPath(slug, 'members')}?open=${encodeURIComponent(memberId)}`;

/** The Vouchers page filtered to one campaign's vouchers. */
export const campaignVouchersPath = (slug: string, campaignId: string) =>
  `${organizationPath(slug, 'vouchers')}?campaign=${encodeURIComponent(campaignId)}`;

/** A voucher's panel, opened over the Vouchers page. */
export const voucherPath = (slug: string, voucherId: string) =>
  `${organizationPath(slug, 'vouchers')}?open=${encodeURIComponent(voucherId)}`;

/**
 * The action history on the Audit page (Owner only), filtered to one item: a voucher, a member, an
 * API key or a webhook endpoint, by the target type Core records.
 */
export const historyPath = (slug: string, targetType: string, targetId: string) =>
  `${organizationPath(slug, 'audit')}?${new URLSearchParams({ tab: 'history', targetType, targetId })}`;

/** The sealed day that holds an instant, such as a transaction's confirmation, on the Audit page. */
export const sealedDayPath = (slug: string, at: string) =>
  `${organizationPath(slug, 'audit')}?${new URLSearchParams({ tab: 'sealed', at })}`;

/** A settings page: General by default, or one group's. */
export const settingsPath = (slug: string, group?: SettingsGroup) =>
  [organizationPath(slug, 'settings'), group].filter(Boolean).join('/');

/** The settings page where the Owner sets and changes the loyalty program's points rules. */
export const programSettingsPath = (slug: string) => settingsPath(slug, 'program');

/** The settings section where the Owner sets which vouchers can be refunded. */
export const refundPolicyPath = (slug: string) => `${settingsPath(slug, 'vouchers')}#refund-policy`;

/** Plan & Billing (OCT-331). */
export const billingPath = (slug: string) => organizationPath(slug, 'billing');

/**
 * Where the Owner buys or renews: at the plans by default; `renew` lets the page pick (the payment
 * waiting, else the current plan's terms); `plan` starts at its terms; `order` shows its QR code.
 */
export type CheckoutStartLink = { renew: true } | { plan: string } | { order: string };

export const checkoutPath = (slug: string, start?: CheckoutStartLink) => {
  const query = !start
    ? ''
    : 'renew' in start
      ? '?renew=1'
      : 'plan' in start
        ? `?plan=${encodeURIComponent(start.plan)}`
        : `?order=${encodeURIComponent(start.order)}`;
  return `${billingPath(slug)}/checkout${query}`;
};

/** The dashboard of an organization the user belongs to. */
export const dashboardPath = (org: { slug: string }) => organizationPath(org.slug);

/** Query keys for one organization's data (the team's live in `app/team`). Sign-out clears them. */
export const organizationKeys = {
  detail: (organizationId: string) => ['console', 'organization', organizationId] as const,
};

/** Stops a form submit and returns its fields. */
export function formFields(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return new FormData(event.currentTarget);
}

/** A readable name for Core's organization type. */
export const organizationTypeLabel = (type?: OrganizationType | null) =>
  type === 'COMPANY'
    ? 'Company (registered legal entity)'
    : type === 'INDIVIDUAL_HOUSEHOLD'
      ? 'Individual / Household business'
      : 'Type not set';
