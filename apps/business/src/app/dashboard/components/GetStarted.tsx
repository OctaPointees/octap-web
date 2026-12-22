import { CheckCircle, Circle, X } from 'phosphor-react';
import { Link } from 'react-router';
import { OctapError, type ConsoleSetupItemKey, type LicenseFeature } from '@octap/internal-sdk';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { checkoutPath, organizationPath, type OrganizationPage } from '@/app/organization/utils';
import { setupStage } from '@/app/settings/domain/program';
import { useProgramRequests } from '@/app/settings/hooks/useProgramRequests';
import { useRewards } from '@/app/rewards/hooks/useRewards';
import { useCampaigns } from '@/app/campaigns/hooks/useCampaigns';
import { useMembershipSettings } from '@/app/membership/hooks/useMembership';
import { useApiKeys } from '@/app/api-keys/hooks/useApiKeys';
import { useWebhookEndpoints } from '@/app/webhooks/hooks/useWebhooks';
import { useTeam } from '@/app/team/hooks/useTeam';
import { useLicense } from '@/app/billing/hooks/useLicense';
import { hasFeature, TIER_LABELS } from '@/app/billing/domain/license';
import { useSetupSummary } from '../hooks/useSetupSummary';
import { cn } from '@/utils/cn';
import { t } from '@octap/shared/i18n';

interface Item {
  id: string;
  label: string;
  page: OrganizationPage;
  /** Undefined while it loads: shown as not done yet, and it never hides the strip. */
  done: boolean | undefined;
  /** The plan in force doesn't include it and it isn't done: no link to its page, a plan offer. */
  locked?: boolean;
  /** The lowest plan on sale that includes it, when Core names one. */
  upgradeTo?: string;
}

/**
 * What a new organization can try once its program is live, as one short strip above the
 * dashboard: each item is ticked once the organization has used that feature. None is required, so
 * it is not a progress bar. Items the plan doesn't include show the plan that has them (when Core
 * names one), and the Owner gets a link to choose a plan. Hidden from its × (per organization, in this browser; Arrange
 * brings it back), and by itself once every item is ticked. Before the program is live the setup
 * checklist shows instead.
 */
export function GetStarted({ hidden, onHide }: { hidden: boolean; onHide: () => void }) {
  const { organization } = useOrganization();
  const requests = useProgramRequests();
  if (hidden || setupStage(organization.program, requests.data) !== 'live') return null;
  // Mounted only while the strip shows, so its reads run only then.
  return <GetStartedStrip onHide={onHide} />;
}

/** Each item Core reports, as the strip shows it: its label and the page it opens. */
const ITEMS: Record<
  Exclude<ConsoleSetupItemKey, 'pointsRules'>,
  { label: () => string; page: OrganizationPage }
> = {
  voucher: { label: () => t('dashboard.getStarted.createAVoucher'), page: 'vouchers' },
  campaign: { label: () => t('dashboard.getStarted.runACampaign'), page: 'campaigns' },
  membershipLevels: {
    label: () => t('dashboard.getStarted.setMembershipLevels'),
    page: 'membership',
  },
  apiKey: { label: () => t('dashboard.getStarted.createAnApiKey'), page: 'api-keys' },
  webhook: { label: () => t('dashboard.getStarted.addAWebhook'), page: 'webhooks' },
  team: { label: () => t('dashboard.getStarted.inviteYourTeam'), page: 'team' },
  signInOrigin: { label: () => t('dashboard.getStarted.addASignInOrigin'), page: 'sign-in' },
};

/**
 * Where the organization stands on each item, from Core's one setup read. A Core without that read
 * yet (it answers 404) falls back to the feature lists themselves.
 */
function GetStartedStrip({ onHide }: { onHide: () => void }) {
  const { owner } = useOrganization();
  const summary = useSetupSummary();
  if (summary.data)
    return (
      <Strip
        onHide={onHide}
        items={summary.data.items.flatMap((item): Item[] =>
          // The setup checklist covers the points rules; the strip shows once they are live. Only an
          // Owner manages the team.
          item.key === 'pointsRules' || (item.key === 'team' && !owner)
            ? []
            : [
                {
                  id: item.key,
                  label: ITEMS[item.key].label(),
                  page: ITEMS[item.key].page,
                  done: item.done,
                  // Something already set up stays ticked even on a plan without it: no offer then.
                  locked: !item.done && !item.included,
                  // Null when no plan on sale includes it: no plan named then.
                  upgradeTo: item.upgradeTo ? TIER_LABELS[item.upgradeTo] : undefined,
                },
              ],
        )}
      />
    );
  // Only a Core without the read falls back; any other error shows nothing rather than guesses.
  if (summary.error instanceof OctapError && summary.error.status === 404)
    return <FallbackStrip onHide={onHide} />;
  return null;
}

/**
 * The items from the feature lists, for a Core without the setup read. It can't tell which plan
 * includes a feature, so a locked item names none.
 */
function FallbackStrip({ onHide }: { onHide: () => void }) {
  const { owner } = useOrganization();
  const rewards = useRewards();
  const campaigns = useCampaigns();
  const membership = useMembershipSettings();
  const keys = useApiKeys();
  const endpoints = useWebhookEndpoints();
  const { staff, invitations } = useTeam();
  const license = useLicense().data?.license;

  const has = (list: unknown[] | undefined) => (list ? list.length > 0 : undefined);
  const locked = (done: boolean | undefined, feature: LicenseFeature) =>
    !done && !hasFeature(license, feature);
  const levelsDone = membership.data ? membership.data.mode !== 'OFF' : undefined;
  const webhookDone = has(endpoints.data);
  const items: Item[] = [
    { id: 'voucher', ...ITEMS.voucher, label: ITEMS.voucher.label(), done: has(rewards.data) },
    {
      id: 'campaign',
      ...ITEMS.campaign,
      label: ITEMS.campaign.label(),
      done: has(campaigns.data),
    },
    {
      id: 'membershipLevels',
      ...ITEMS.membershipLevels,
      label: ITEMS.membershipLevels.label(),
      done: levelsDone,
      locked: locked(levelsDone, 'membership.levels'),
    },
    { id: 'apiKey', ...ITEMS.apiKey, label: ITEMS.apiKey.label(), done: has(keys.data) },
    {
      id: 'webhook',
      ...ITEMS.webhook,
      label: ITEMS.webhook.label(),
      done: webhookDone,
      locked: locked(webhookDone, 'webhooks'),
    },
    // Core lets only Owners read the team.
    ...(owner
      ? [
          {
            id: 'team',
            ...ITEMS.team,
            label: ITEMS.team.label(),
            done:
              staff.data && invitations.data
                ? staff.data.length > 1 || invitations.data.length > 0
                : undefined,
          },
        ]
      : []),
  ];
  return <Strip onHide={onHide} items={items} />;
}

function Strip({ items, onHide }: { items: Item[]; onHide: () => void }) {
  const { owner, slug } = useOrganization();
  if (items.every((item) => item.done)) return null;

  return (
    <section
      aria-label={t('dashboard.getStarted.getStarted')}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-box border border-primary/25 bg-primary/5 px-4 py-2.5"
    >
      <div className="flex items-baseline gap-2">
        <h2 className="text-sm font-semibold">{t('dashboard.getStarted.getStarted')}</h2>
        <span className="text-xs opacity-60">{t('dashboard.getStarted.anyOfThese')}</span>
      </div>
      <ul className="flex flex-1 flex-wrap items-center gap-2">
        {items.map((item) => {
          const mark = item.done ? (
            <CheckCircle size={16} weight="fill" className="text-success" aria-hidden />
          ) : (
            <Circle size={16} className="opacity-40" aria-hidden />
          );
          const label = (
            <span className={cn(item.done && 'line-through decoration-base-content/30')}>
              {item.label}
            </span>
          );
          return (
            <li key={item.id}>
              {item.locked ? (
                <span className="inline-flex items-center gap-1.5 rounded-field border border-base-300 bg-base-100 px-2.5 py-1 text-sm">
                  {mark}
                  <span className="opacity-70">{item.label}</span>
                  {item.upgradeTo && (
                    <span className="badge badge-xs badge-primary badge-outline">
                      {item.upgradeTo}
                    </span>
                  )}
                  {owner && (
                    <Link className="link text-xs font-medium" to={checkoutPath(slug)}>
                      {t('dashboard.getStarted.chooseAPlan')}
                    </Link>
                  )}
                </span>
              ) : (
                <Link
                  to={organizationPath(slug, item.page)}
                  aria-label={
                    item.done ? t('dashboard.getStarted.done', { item: item.label }) : undefined
                  }
                  className="inline-flex items-center gap-1.5 rounded-field border border-base-300 bg-base-100 px-2.5 py-1 text-sm transition-colors hover:border-primary/60"
                >
                  {mark}
                  {label}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className="btn btn-ghost btn-xs btn-square"
        onClick={onHide}
        aria-label={t('dashboard.getStarted.hide')}
        title={t('dashboard.getStarted.hide')}
      >
        <X size={14} aria-hidden />
      </button>
    </section>
  );
}
