import { Megaphone } from 'phosphor-react';
import { CampaignBadge } from '@/app/campaigns/components/CampaignParts';
import { describeBoost, describeWindow } from '@/app/campaigns/domain/campaigns';
import { useCampaigns } from '@/app/campaigns/hooks/useCampaigns';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { ItemCard, ItemList } from './ItemList';
import { t } from '@octap/shared/i18n';

/** Campaigns worth opening, as they are now. Archived ones too: the answer may be about them. */
export function CampaignsBlock({ ids }: { ids: string[] }) {
  const { slug } = useOrganization();
  const campaigns = useCampaigns(true);
  const path = organizationPath(slug, 'campaigns');

  return (
    <ItemList
      noun={t('components.itemList.campaignsNoun')}
      ids={ids}
      to={path}
      isPending={campaigns.isPending}
      isError={campaigns.isError && !campaigns.data}
      isRetrying={campaigns.isFetching}
      onRetry={() => void campaigns.refetch()}
      renderItem={(id) => {
        const campaign = campaigns.data?.find((candidate) => candidate.id === id);
        if (!campaign) return null;
        return (
          <ItemCard
            icon={Megaphone}
            to={`${path}/${encodeURIComponent(campaign.id)}`}
            title={campaign.name}
            badge={<CampaignBadge campaign={campaign} className="badge-xs shrink-0" />}
            details={[
              campaign.multiplierBps === null ? describeWindow(campaign) : describeBoost(campaign),
            ]}
          />
        );
      }}
    />
  );
}
