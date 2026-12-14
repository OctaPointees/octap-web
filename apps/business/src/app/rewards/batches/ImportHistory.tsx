import { useState } from 'react';
import { ArrowLeft, FileArrowUp, Stack } from 'phosphor-react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@octap/shared/components';
import { EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { fmtDateTime } from '@/utils/format';
import { batchProgress, batchTitle, describeProgress } from '../domain/batches';
import { ImportDialog } from '../components/ImportDialog';
import { useBatches } from '../hooks/useBatches';
import { usePeople } from '../hooks/usePeople';
import { Loader } from '@/components/shared/Loader';
import { useLicenseFeature } from '@/app/billing/hooks/useLicense';
import { PlanLockedButton } from '@/app/billing/components/PlanLock';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';
import { useBackToList, useListState } from '@/utils/listReturn';
import { useUrlFilters } from '@/utils/useUrlFilters';

/** Every import batch of the organization, newest first, with how far each one is live. */
export default function ImportHistoryPage() {
  const navigate = useNavigate();
  const people = usePeople();
  const backTo = useBackToList();
  const listState = useListState();
  // In the URL, so it is still set after opening a batch and coming back.
  const filters = useUrlFilters(['archived'] as const);
  const showArchived = filters.values.archived === 'shown';
  const setShowArchived = (shown: boolean) => filters.set({ archived: shown ? 'shown' : '' });
  const [importing, setImporting] = useState(false);
  const batchesIncluded = useLicenseFeature('voucher.batches');
  const list = useBatches(showArchived);

  return (
    <>
      <Link
        to={backTo}
        relative="path"
        className="link mt-6 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft /> {t('rewards.importHistory.vouchers')}
      </Link>
      <PageHeader
        title={t('rewards.importHistory.importHistory')}
        description={t('rewards.importHistory.eachCsvImportIsOneBatch')}
        actions={
          batchesIncluded ? (
            <Button className="btn-primary btn-sm" onClick={() => setImporting(true)}>
              <FileArrowUp size={16} className="mr-1.5" /> {t('rewards.importHistory.importCsv')}
            </Button>
          ) : (
            <PlanLockedButton feature="voucher.batches" className="btn-sm">
              {t('rewards.importHistory.importCsv')}
            </PlanLockedButton>
          )
        }
      />
      <label className="mb-3 flex w-fit items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="checkbox checkbox-sm"
          checked={showArchived}
          onChange={(event) => setShowArchived(event.target.checked)}
        />
        {t('rewards.importHistory.showArchived')}
      </label>
      {list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : !list.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-64" />
      ) : list.data.length === 0 ? (
        <EmptyState
          icon={Stack}
          title={
            showArchived
              ? t('rewards.importHistory.noImportsYet')
              : t('rewards.importHistory.noOpenImports')
          }
          description={t('rewards.importHistory.importACsvToCreateMany')}
        />
      ) : (
        <ul className="animate-reveal flex flex-col gap-3">
          {list.data.map((batch) => {
            const progress = batchProgress(batch);
            const active = progress.total - progress.archived;
            const creator =
              people.actor(batch.createdBy)?.name ??
              t('rewards.importHistory.someoneNoLongerInTheTeam');
            return (
              <li key={batch.id}>
                <Link
                  to={batch.id}
                  state={listState}
                  className="flex flex-col gap-2 rounded-box border border-base-300 bg-base-100 p-4 transition-colors hover:border-primary"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold">{batchTitle(batch)}</span>
                    {batch.archivedAt && (
                      <span className="badge badge-soft badge-sm">
                        {t('rewards.importHistory.archived')}
                      </span>
                    )}
                  </div>
                  <span className="text-xs opacity-70">
                    {fmtDateTime(batch.createdAt)} ·{' '}
                    {batch.source === 'API' ? 'API' : t('rewards.importHistory.console')} ·{' '}
                    {creator}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span>{countOf(progress.total, 'voucher')}</span>
                    <progress
                      className="progress progress-success h-1.5 w-40 max-w-full"
                      value={progress.live}
                      max={active || 1}
                      aria-label={t('rewards.importHistory.liveOfActiveLive', {
                        live: progress.live,
                        active: active,
                      })}
                    />
                    <span className="text-xs opacity-75">{describeProgress(progress)}</span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <ImportDialog
        open={importing}
        onClose={() => setImporting(false)}
        onOpenBatch={(id) => navigate(id, { state: listState })}
      />
    </>
  );
}
