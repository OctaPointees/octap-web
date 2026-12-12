import { Ticket } from 'phosphor-react';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { describePoints, describeSupply } from '@/app/rewards/domain/describe';
import { stageOf, STAGES } from '@/app/rewards/domain/stage';
import { useRewards } from '@/app/rewards/hooks/useRewards';
import { cn } from '@/utils/cn';
import { ItemCard, ItemList } from './ItemList';
import { t } from '@octap/shared/i18n';

/** Vouchers worth opening, as they are in the catalog now. */
export function VouchersBlock({ ids }: { ids: string[] }) {
  const { slug } = useOrganization();
  const vouchers = useRewards();
  const path = organizationPath(slug, 'vouchers');

  return (
    <ItemList
      noun={t('components.itemList.vouchersNoun')}
      ids={ids}
      to={path}
      isPending={vouchers.isPending}
      // A failed reload keeps what it had.
      isError={vouchers.isError && !vouchers.data}
      isRetrying={vouchers.isFetching}
      onRetry={() => void vouchers.refetch()}
      renderItem={(id) => {
        const voucher = vouchers.data?.find((candidate) => candidate.id === id);
        if (!voucher) return null;
        const stage = STAGES[stageOf(voucher)];
        return (
          <ItemCard
            icon={Ticket}
            to={`${path}?open=${encodeURIComponent(voucher.id)}`}
            title={voucher.title}
            badge={
              <span className={cn('badge badge-soft badge-xs shrink-0', stage.tone)}>
                {stage.label}
              </span>
            }
            details={[`${describePoints(voucher.pointsCost)}, ${describeSupply(voucher)}`]}
          />
        );
      }}
    />
  );
}
