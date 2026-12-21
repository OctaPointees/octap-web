import { useState } from 'react';
import {
  Archive,
  ArrowSquareOut,
  Copy,
  Megaphone,
  Pause,
  Play,
  Plus,
  Sparkle,
  Stop,
  type Icon,
} from 'phosphor-react';
import { Link, useNavigate } from 'react-router';
import {
  Button,
  ContextMenuArea,
  MoreMenu,
  notify,
  type MenuAction,
} from '@octap/shared/components';
import { CAMPAIGN_SUGGESTION } from '@/app/assistant/domain/starters';
import { openPage } from '@/app/assistant/domain/openPage';
import { useAssistant } from '@/app/assistant/hooks/useAssistant';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { useClosingDate } from '@/app/organization/hooks/useClosingDate';
import { chatPath } from '@/app/organization/utils';
import { EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useNow } from '@/app/status/hooks/useSystemStatus';
import { fmtDateTime } from '@/utils/format';
import { Segmented } from '@/components/shared/Controls';
import { CampaignBadge, CampaignDialog, TransitionConfirm } from './components/CampaignParts';
import {
  CAMPAIGN_VIEWS,
  campaignView,
  describeBoost,
  describeFigures,
  describeWindow,
  STARTS_CAMPAIGN,
  TRANSITIONS,
  transitionsFor,
  type Campaign,
  type CampaignTransition,
  type CampaignView,
} from './domain/campaigns';
import { useCampaignFigures, useCampaigns, usePictureSrc } from './hooks/useCampaigns';
import { useUrlFilters } from '@/utils/useUrlFilters';
import { useListState } from '@/utils/listReturn';
import { t } from '@octap/shared/i18n';

type Filter = 'all' | CampaignView;

/** How each Owner transition shows in a campaign's menu; ending and archiving are kept apart. */
const TRANSITION_ITEM: Record<CampaignTransition, { icon: Icon; group: string; tone?: string }> = {
  activate: { icon: Play, group: 'stage' },
  resume: { icon: Play, group: 'stage' },
  pause: { icon: Pause, group: 'stage' },
  end: { icon: Stop, group: 'stop', tone: 'text-error' },
  archive: { icon: Archive, group: 'stop', tone: 'text-error' },
};
const FILTERS: Filter[] = ['all', 'DRAFT', 'ACTIVE', 'PAUSED', 'ENDED', 'ARCHIVED'];

/**
 * The organization's campaigns: time-boxed promotions that boost earned points, group
 * vouchers, or both. Anyone in the team creates a draft; the Owner runs it from its page.
 */
export default function CampaignsPage() {
  const navigate = useNavigate();
  const pictureSrc = usePictureSrc();
  const now = useNow(30_000);
  // In the URL, so it is still set after opening a campaign and coming back.
  const filters = useUrlFilters(['status'] as const);
  const filter: Filter = (FILTERS as string[]).includes(filters.values.status)
    ? (filters.values.status as Filter)
    : 'all';
  const setFilter = (next: Filter) => filters.set({ status: next === 'all' ? '' : next });
  const listState = useListState();
  const [creating, setCreating] = useState(false);
  const { slug, owner } = useOrganization();
  const closesAt = useClosingDate();
  const closingHint = closesAt
    ? t('campaigns.campaignsPage.closingNoCampaigns', { date: fmtDateTime(closesAt) })
    : undefined;
  const [confirming, setConfirming] = useState<{
    campaign: Campaign;
    transition: CampaignTransition;
  } | null>(null);
  // A campaign's menu, the same on right-click and behind its ⋯: open it, the Owner's transitions,
  // and its ID for the merchant's developers.
  const actionsFor = (campaign: Campaign): MenuAction[] => [
    {
      id: 'open',
      label: t('campaigns.campaignsPage.open'),
      icon: ArrowSquareOut,
      group: 'open',
      onSelect: () => navigate(campaign.id, { state: listState }),
    },
    ...(owner ? transitionsFor(campaign, now) : [])
      // Nothing starts while the organization is closing (#19).
      .filter((transition) => !closesAt || !STARTS_CAMPAIGN.includes(transition))
      .map((transition) => ({
        id: transition,
        label: TRANSITIONS[transition].label,
        ...TRANSITION_ITEM[transition],
        onSelect: () => setConfirming({ campaign, transition }),
      }))
      .sort((a, b) => Number(a.group === 'stop') - Number(b.group === 'stop')),
    {
      id: 'copy-id',
      label: t('campaigns.campaignsPage.copyTheCampaignId'),
      icon: Copy,
      group: 'copy',
      onSelect: () => {
        void navigator.clipboard?.writeText(campaign.id);
        notify.success(t('campaigns.campaignsPage.campaignIdCopied'), campaign.id);
      },
    },
  ];
  const { send } = useAssistant();
  // A new chat on the assistant's page, where there is room for the suggestion and its draft.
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
            <Button
              className="btn-primary btn-sm"
              disabled={!!closesAt}
              title={closingHint}
              onClick={() => setCreating(true)}
            >
              <Plus size={16} className="mr-1.5" /> {t('campaigns.campaignsPage.newCampaign')}
            </Button>
          </>
        }
      />
      {closingHint && (
        <p role="status" className="alert alert-soft alert-warning mb-4 text-sm">
          {closingHint}
        </p>
      )}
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
          description={t('campaigns.campaignsPage.runAPromotionForASetTime')}
          action={
            filter === 'all' && (
              <Button className="btn-sm" disabled={!!closesAt} onClick={() => setCreating(true)}>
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
              // The card opens the campaign; right-click it, or its ⋯ on hover, for its menu.
              // Its name stays a link, so it keeps the browser's menu (open in a new tab).
              <ContextMenuArea
                key={campaign.id}
                render={<li />}
                actions={actionsFor(campaign)}
                onClick={(event) => {
                  const target = event.target as Element;
                  // Not for clicks in its menu, which React passes up from the portal, or its links.
                  if (!event.currentTarget.contains(target) || target.closest('a, button')) return;
                  navigate(campaign.id, { state: listState });
                }}
                className="group flex cursor-pointer flex-col gap-1.5 rounded-box border border-base-300 bg-base-100 p-4 transition-colors hover:border-primary data-popup-open:border-primary has-data-popup-open:border-primary"
              >
                {campaign.coverImage && (
                  <img
                    src={pictureSrc(campaign.coverImage.url)}
                    alt=""
                    loading="lazy"
                    className="mb-1 aspect-video w-full rounded-field object-cover"
                  />
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    to={campaign.id}
                    state={listState}
                    className="font-semibold hover:underline"
                  >
                    {campaign.name}
                  </Link>
                  <span className="flex items-center gap-1">
                    <CampaignBadge campaign={campaign} />
                    <MoreMenu
                      actions={actionsFor(campaign)}
                      label={t('campaigns.campaignsPage.actionsForName', { name: campaign.name })}
                      className="btn-xs pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:data-popup-open:opacity-100"
                    />
                  </span>
                </div>
                <span className="text-sm opacity-75">{describeWindow(campaign)}</span>
                <span className="text-xs opacity-60">{describeBoost(campaign)}</span>
                {done && <span className="text-sm tabular-nums">{done}</span>}
              </ContextMenuArea>
            );
          })}
        </ul>
      )}

      {confirming && (
        <TransitionConfirm
          campaign={confirming.campaign}
          transition={confirming.transition}
          onDone={() => setConfirming(null)}
        />
      )}
      <CampaignDialog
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
