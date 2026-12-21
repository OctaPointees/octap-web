import { ChatCircleText } from 'phosphor-react';
import { t } from '@octap/shared/i18n';
import { Segmented } from '@/components/shared/Controls';
import { Card, EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useUrlFilters } from '@/utils/useUrlFilters';
import { DisputeCard } from './components/DisputeCard';
import { readDisputeList, type DisputeList } from './domain/disputes';
import { useDisputes } from './hooks/useDisputes';

const PARAMS = ['status'] as const;

/**
 * What members reported about their points and vouchers, from the member portal: open ones first,
 * closed ones a tab away. The Owner and Business Developers answer them; only the Owner fixes one in
 * OctaP. The tab lives in the URL, so a notification can link straight to it.
 */
export default function DisputesPage() {
  const url = useUrlFilters(PARAMS);
  const list = readDisputeList(url.values.status);
  const disputes = useDisputes(list);
  const setList = (next: DisputeList) => url.set({ status: next === 'CLOSED' ? 'closed' : '' });

  return (
    <>
      <PageHeader
        title={t('disputes.page.title')}
        description={t('disputes.page.description')}
        actions={
          <Segmented
            size="md"
            value={list}
            onValueChange={setList}
            options={[
              { value: 'OPEN' as DisputeList, label: t('disputes.page.open') },
              { value: 'CLOSED' as DisputeList, label: t('disputes.page.closed') },
            ]}
          />
        }
      />
      {disputes.error ? (
        <ErrorState error={disputes.error} onRetry={() => void disputes.refetch()} />
      ) : !disputes.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-48" />
      ) : !disputes.data.length ? (
        <Card>
          <EmptyState
            icon={ChatCircleText}
            title={list === 'OPEN' ? t('disputes.page.noOpen') : t('disputes.page.noClosed')}
            description={t('disputes.page.emptyHint')}
          />
        </Card>
      ) : (
        <div className="animate-reveal grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {disputes.data.map((dispute) => (
            <DisputeCard key={dispute.id} dispute={dispute} />
          ))}
        </div>
      )}
    </>
  );
}
