import { useState } from 'react';
import { Megaphone, Plus, Sparkle } from 'phosphor-react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@octap/shared/components';
import { CAMPAIGN_SUGGESTION } from '@/app/assistant/domain/starters';
import { openPage } from '@/app/assistant/domain/openPage';
import { useAssistant } from '@/app/assistant/hooks/useAssistant';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { chatPath } from '@/app/organization/utils';
import { EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useNow } from '@/app/status/hooks/useSystemStatus';
import { Segmented } from '@/components/shared/Controls';
import { CampaignBadge, CreateCampaignDialog } from './components/CampaignParts';
import {
  CAMPAIGN_VIEWS,
  campaignView,
  describeBoost,
  describeFigures,
  describeWindow,
  type Campaign,
  type CampaignView,
} from './domain/campaigns';
import { useCampaignFigures, useCampaigns } from './hooks/useCampaigns';
import { t } from '@octap/shared/i18n';

type Filter = 'all' | CampaignView;
const FILTERS: Filter[] = ['all', 'DRAFT', 'ACTIVE', 'PAUSED', 'ENDED', 'ARCHIVED'];

/**
 * The organization's campaigns (OCT-350): time-boxed promotions that boost earned points, group
 * vouchers, or both. Anyone in the team creates a draft; the Owner runs it from its page.
 */
export default function CampaignsPage() {
  const navigate = useNavigate();
  const now = useNow(30_000);
  const [filter, setFilter] = useState<Filter>('all');
  const [creating, setCreating] = useState(false);
  const { slug } = useOrganization();
  const { send } = useAssistant();
  // A new chat on the assistant's page, where there is room for the suggestion and its draft (W-9).
  const suggest = () => {
    const chatId = send(null, CAMPAIGN_SUGGESTION(), { page: openPage('campaigns', null) });
    if (chatId) navigate(chatPath(slug, chatId));
  };
  // Archived ones are only fetched once someone asks for them.
  const list = useCampaigns(filter === 'ARCHIVED');
  // Expired drafts sit with the drafts: they can only be archived now.
  const matches = (view: CampaignView) =>
    filter === 'all'
      ? view !== 'ARCHIVED'
      : filter === 'DRAFT'
        ? view === 'DRAFT' || view === 'EXPIRED'
        : view === filter;
  const campaigns = list.data?.filter((campaign) => matches(campaignView(campaign, now)));
  // Extra to the list: if they can't be read, the rows just go without them.
  const figures = useCampaignFigures();
  const figuresOf = (campaign: Campaign) => {
    const view = campaignView(campaign, now);
    const row = figures.data?.items.find((item) => item.campaignId === campaign.id);
    // A draft has done nothing yet.
    if (!row || !figures.data || view === 'DRAFT' || view === 'EXPIRED') return null;
    return describeFigures(campaign, row, figures.data.from);
  };

  return (
    <>
      <PageHeader
        title={t('campaigns.campaignsPage.campaigns')}
        description={t('campaigns.campaignsPage.timeBoxedPromotionsBoostThePoints')}
        actions={
          <>
            <Button className="btn-ghost btn-sm" onClick={suggest}>
              <Sparkle size={16} className="mr-1.5" aria-hidden />{' '}
              {t('campaigns.campaignsPage.suggestWithAssistant')}
            </Button>
            <Button className="btn-primary btn-sm" onClick={() => setCreating(true)}>
              <Plus size={16} className="mr-1.5" /> {t('campaigns.campaignsPage.newCampaign')}
            </Button>
          </>
        }
      />
      {/* Scrolls sideways on a phone rather than wrapping, so the indicator stays on one row. */}
      <div className="mb-4 max-w-full overflow-x-auto">
        <Segmented
          value={filter}
          onValueChange={setFilter}
          options={FILTERS.map((value) => ({
            value,
            label:
              value === 'all' ? t('campaigns.campaignsPage.allOpen') : CAMPAIGN_VIEWS[value].label,
          }))}
        />
      </div>

      {list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : !campaigns ? (
        <Loader
          variant="loading2"
          size="lg"
          label={t('campaigns.campaignsPage.loadingCampaigns')}
          block
          className="min-h-64"
        />
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={
            filter === 'all'
              ? t('campaigns.campaignsPage.noCampaignsYet')
              : t('campaigns.campaignsPage.noValueCampaigns', {
                  value: CAMPAIGN_VIEWS[filter].label.toLowerCase(),
                })
          }
          description={t('campaigns.campaignsPage.createACampaignToRunA')}
          action={
            filter === 'all' && (
              <Button className="btn-sm" onClick={() => setCreating(true)}>
                {t('campaigns.campaignsPage.newCampaign')}
              </Button>
            )
          }
        />
      ) : (
        <ul className="animate-reveal flex flex-col gap-3">
          {campaigns.map((campaign) => {
            const done = figuresOf(campaign);
            return (
              <li key={campaign.id}>
                <Link
                  to={campaign.id}
                  className="flex flex-col gap-1.5 rounded-box border border-base-300 bg-base-100 p-4 transition-colors hover:border-primary"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{campaign.name}</span>
                    <CampaignBadge campaign={campaign} />
                  </div>
                  <span className="text-sm opacity-75">{describeWindow(campaign)}</span>
                  <span className="text-xs opacity-60">{describeBoost(campaign)}</span>
                  {done && <span className="text-sm tabular-nums">{done}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <CreateCampaignDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(campaign) => {
          setCreating(false);
          navigate(campaign.id);
        }}
      />
    </>
  );
}
