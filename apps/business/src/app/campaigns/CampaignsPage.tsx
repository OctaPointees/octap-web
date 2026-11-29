import { useState } from 'react';
import { ArrowLeft, Megaphone, Plus } from 'phosphor-react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@octap/shared/components';
import { EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useNow } from '@/app/status/hooks/useSystemStatus';
import { cn } from '@/utils/cn';
import { CampaignBadge, CreateCampaignDialog } from './components/CampaignParts';
import {
  CAMPAIGN_VIEWS,
  campaignView,
  describeBoost,
  describeWindow,
  type CampaignView,
} from './domain/campaigns';
import { useCampaigns } from './hooks/useCampaigns';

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

  return (
    <>
      <Link to=".." relative="path" className="link mt-6 inline-flex items-center gap-1 text-sm">
        <ArrowLeft /> Vouchers
      </Link>
      <PageHeader
        title="Campaigns"
        description="Time-boxed promotions: boost the points members earn, group vouchers, or both."
        actions={
          <Button className="btn-primary btn-sm" onClick={() => setCreating(true)}>
            <Plus size={16} className="mr-1.5" /> New campaign
          </Button>
        }
      />
      <div role="radiogroup" aria-label="Status" className="mb-4 flex flex-wrap gap-1.5">
        {FILTERS.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={filter === value}
            onClick={() => setFilter(value)}
            className={cn('btn btn-xs', filter === value ? 'btn-primary' : 'btn-ghost')}
          >
            {value === 'all' ? 'All open' : CAMPAIGN_VIEWS[value].label}
          </button>
        ))}
      </div>

      {list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : !campaigns ? (
        <Loader variant="loading2" size="lg" label="Loading campaigns" block className="min-h-64" />
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={
            filter === 'all'
              ? 'No campaigns yet'
              : `No ${CAMPAIGN_VIEWS[filter].label.toLowerCase()} campaigns`
          }
          description="Create a campaign to run a promotion for a set time, such as double points for a week."
          action={
            filter === 'all' && (
              <Button className="btn-sm" onClick={() => setCreating(true)}>
                New campaign
              </Button>
            )
          }
        />
      ) : (
        <ul className="animate-reveal flex flex-col gap-3">
          {campaigns.map((campaign) => (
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
              </Link>
            </li>
          ))}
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
