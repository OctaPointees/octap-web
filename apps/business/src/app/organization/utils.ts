import type { FormEvent } from 'react';
import type { OrganizationType } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

/** The organization's pages, one per feature, under `/organizations/:slug`. */
export type OrganizationPage =
  | 'chat'
  | 'insights'
  | 'vouchers'
  | 'campaigns'
  | 'program'
  | 'members'
  | 'membership'
  | 'transactions'
  | 'disputes'
  | 'api-keys'
  | 'webhooks'
  | 'request-log'
  | 'sign-in'
  | 'team'
  | 'audit'
  | 'settings'
  | 'billing'
  | 'notifications'
  | 'mcp-apps'
  | 'exports';

/** `/organizations/:slug`, the dashboard, or one of its feature pages. */
export const organizationPath = (slug: string, page?: OrganizationPage) =>
  ['/organizations', slug, page].filter(Boolean).join('/');

/** One of the assistant's chats, or a new one. */
export const chatPath = (slug: string, chatId?: string | null) =>
  [organizationPath(slug, 'chat'), chatId].filter(Boolean).join('/');

/** A member's page. (Their side panel over the Members page is kept for later, unlinked.) */
export const memberPath = (slug: string, memberId: string) =>
  `${organizationPath(slug, 'members')}/${encodeURIComponent(memberId)}`;

/** A page with its filters in the query string; empty values are left out. */
const withQuery = (path: string, query: Record<string, string | null | undefined>) => {
  const params = new URLSearchParams(
    Object.entries(query).filter((entry): entry is [string, string] => !!entry[1]),
  );
  const search = params.toString();
  return search ? `${path}?${search}` : path;
};

/** A campaign's page. */
export const campaignPath = (slug: string, campaignId: string) =>
  `${organizationPath(slug, 'campaigns')}/${encodeURIComponent(campaignId)}`;

/**
 * The Transactions page, narrowed by the filters it reads from the URL: one member, a status or a
 * type (Core's values, lower case), the last `7d`/`30d`/`90d`, one UTC `day` (`yyyy-mm-dd`), or the
 * UTC days `from` and `to`, both included.
 */
export interface TransactionsLink {
  member?: string;
  status?: 'pending' | 'confirmed' | 'failed' | 'reversed';
  type?: 'earn' | 'redeem' | 'reversal' | 'transfer' | 'expiry' | 'adjustment';
  range?: '7d' | '30d' | '90d';
  day?: string;
  from?: string;
  to?: string;
  /** The sandbox history instead of the live one. */
  env?: 'sandbox';
  /** The earns one campaign boosted. */
  campaign?: string;
  /** What one API key wrote, past 30 days too. */
  key?: string;
}

export const transactionsPath = (slug: string, filters: TransactionsLink = {}) =>
  withQuery(organizationPath(slug, 'transactions'), { ...filters });

/** The Members page, narrowed to one membership level. */
export const membersPath = (slug: string, filters: { level?: string; q?: string } = {}) =>
  withQuery(organizationPath(slug, 'members'), filters);

/**
 * The request log, narrowed to one API key's calls (`credentialId`) or to one environment. The
 * environment is the key's: `live` or `sandbox`.
 */
export const requestLogPath = (
  slug: string,
  filters: { credentialId?: string; environment?: 'live' | 'sandbox' } = {},
) => withQuery(organizationPath(slug, 'request-log'), filters);

/**
 * The Vouchers page, narrowed by the filters it reads from the URL: a status (`draft`, `awaiting`,
 * `live`, `paused`, `ended`…) and the last day claims close (`closesTo`, `yyyy-mm-dd`).
 */
export const vouchersPath = (slug: string, filters: { status?: string; closesTo?: string } = {}) =>
  withQuery(organizationPath(slug, 'vouchers'), filters);

/** The Vouchers page filtered to one campaign's vouchers. */
export const campaignVouchersPath = (slug: string, campaignId: string) =>
  `${organizationPath(slug, 'vouchers')}?campaign=${encodeURIComponent(campaignId)}`;

/**
 * Webhooks, with its deliveries narrowed to one endpoint, event type or outcome, or one delivery
 * open (D-14): the parameters `webhooks/domain/deliveries.ts` reads.
 */
export const webhooksPath = (
  slug: string,
  filters: { endpoint?: string; event?: string; status?: 'failed'; delivery?: string } = {},
) => withQuery(organizationPath(slug, 'webhooks'), filters);

/** One webhook endpoint's page, its deliveries narrowed by event or outcome, or one open. */
export const webhookPath = (
  slug: string,
  endpointId: string,
  filters: { event?: string; status?: 'failed' | string; delivery?: string } = {},
) => withQuery(`${organizationPath(slug, 'webhooks')}/${encodeURIComponent(endpointId)}`, filters);

/** A voucher's page: its terms, its copies, its figures and its history. */
export const voucherPath = (
  slug: string,
  voucherId: string,
  tab?: 'copies' | 'performance' | 'history',
) =>
  `${organizationPath(slug, 'vouchers')}/${encodeURIComponent(voucherId)}${tab ? `?tab=${tab}` : ''}`;

/**
 * The action history on the Audit page (Owner only), filtered to one item: a voucher, a member, an
 * API key or a webhook endpoint, by the target type Core records.
 */
export const historyPath = (slug: string, targetType: string, targetId: string) =>
  `${organizationPath(slug, 'audit')}?${new URLSearchParams({ tab: 'history', targetType, targetId })}`;

/** The sealed day that holds an instant, such as a transaction's confirmation, on the Audit page. */
export const sealedDayPath = (slug: string, at: string) =>
  `${organizationPath(slug, 'audit')}?${new URLSearchParams({ tab: 'sealed', at })}`;

/** One sealed day on the Audit page, by its period's id (the Audit page's `day`). */
export const sealedPeriodPath = (slug: string, periodId: string) =>
  `${organizationPath(slug, 'audit')}?${new URLSearchParams({ tab: 'sealed', day: periodId })}`;

/** The Settings page. */
export const settingsPath = (slug: string) => organizationPath(slug, 'settings');

/** The page where the Owner sets and changes the loyalty program's points rules. */
export const programSettingsPath = (slug: string) => organizationPath(slug, 'program');

/** The Vouchers settings section where the Owner sets which vouchers can be refunded. */
export const voucherSettingsPath = (slug: string) =>
  `${organizationPath(slug, 'vouchers')}/settings`;
export const refundPolicyPath = (slug: string) => `${voucherSettingsPath(slug)}#refund-policy`;

/** Plan & Billing. */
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
    ? t('organization.utils.companyRegisteredLegalEntity')
    : type === 'INDIVIDUAL_HOUSEHOLD'
      ? t('organization.utils.individualHouseholdBusiness')
      : t('organization.utils.typeNotSet');

/** Where the application form opens to change one of your waiting applications. */
export const editApplicationPath = (requestId: string) =>
  `/onboarding?edit=${encodeURIComponent(requestId)}`;

/** How one of the account's applications ended (or stands): `ApplicationResultPage`. */
export const applicationPath = (requestId: string) =>
  `/applications/${encodeURIComponent(requestId)}`;

/**
 * The notice a System Admin wrote for a suspension, or null. Core fills in "Suspended by OctaP" when
 * they wrote none (`SUSPENDED_BY_OCTAP`); the console already says the organization is suspended, in
 * the page's language, so that English default adds nothing.
 */
export const suspensionNotice = (notice: string | null | undefined): string | null =>
  notice && notice !== 'Suspended by OctaP' ? notice : null;
