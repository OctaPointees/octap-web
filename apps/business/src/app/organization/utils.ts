import type { FormEvent } from 'react';
import type { OrganizationType } from '@octap/internal-sdk';

/** The organization's pages, one per feature, under `/organizations/:slug`. */
export type OrganizationPage =
  | 'chat'
  | 'insights'
  | 'vouchers'
  | 'campaigns'
  | 'members'
  | 'membership'
  | 'transactions'
  | 'api-keys'
  | 'webhooks'
  | 'request-log'
  | 'team'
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

/** A voucher's panel, opened over the Vouchers page. */
export const voucherPath = (slug: string, voucherId: string) =>
  `${organizationPath(slug, 'vouchers')}?open=${encodeURIComponent(voucherId)}`;

/** The settings section where the Owner sets and changes the loyalty program's points rules. */
export const programSettingsPath = (slug: string) =>
  `${organizationPath(slug, 'settings')}#loyalty-program`;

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
