import { useMemo } from 'react';
import { DownloadSimple, FileCsv } from 'phosphor-react';
import { Button, createColumnHelper, Table } from '@octap/shared/components';
import { useNow } from '@octap/shared/notifications';
import { cn } from '@octap/shared/utils';
import { Card, EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtRelative } from '@/utils/format';
import { ExportMenu } from './ExportControls';
import {
  DATASET_LABELS,
  filtersSummary,
  formatBytes,
  STATUS_LABELS,
  STATUS_TONES,
  statusOf,
  type ExportJob,
} from './domain/jobs';
import { useDownloadExportJob, useExportJobs } from './hooks/useExportJobs';

const column = createColumnHelper<ExportJob>();

/**
 * Exports (OCT-403): files too large to download at once (over 100,000 rows), which Core writes in the
 * background and keeps for a day. The list reloads by itself while one is being prepared. A Business
 * Developer doesn't see members or audit-log files: Core leaves them out.
 */
export default function ExportsPage() {
  const jobs = useExportJobs();
  const download = useDownloadExportJob();
  const now = useNow();

  const columns = useMemo(
    () => [
      column.accessor((job) => DATASET_LABELS[job.dataset] ?? job.dataset, {
        id: 'file',
        header: 'File',
        size: 260,
        cell: ({ row, getValue }) => (
          <span className="block min-w-0">
            <span className="block truncate font-medium">{getValue()}</span>
            <span className="block truncate text-xs opacity-60">
              {filtersSummary(row.original)}
            </span>
          </span>
        ),
      }),
      column.accessor((job) => statusOf(job, now), {
        id: 'status',
        header: 'Status',
        size: 200,
        cell: ({ row, getValue }) => {
          const status = getValue();
          return (
            <span className="block min-w-0">
              <span
                className={cn('badge badge-soft badge-sm whitespace-nowrap', STATUS_TONES[status])}
              >
                {(status === 'QUEUED' || status === 'RUNNING') && (
                  <span className="loading loading-spinner loading-xs" aria-hidden />
                )}
                {STATUS_LABELS[status]}
              </span>
              {status === 'FAILED' && row.original.error && (
                <span className="mt-1 block text-xs text-error">{row.original.error}</span>
              )}
            </span>
          );
        },
      }),
      column.accessor('rows', {
        header: 'Rows',
        size: 130,
        cell: ({ row, getValue }) => (
          <span className="block text-sm">
            {getValue().toLocaleString('en-US')}
            {row.original.sizeBytes !== null && (
              <span className="block text-xs opacity-60">
                {formatBytes(row.original.sizeBytes)}
              </span>
            )}
          </span>
        ),
      }),
      column.accessor((job) => Date.parse(job.createdAt), {
        id: 'created',
        header: 'Asked for',
        size: 170,
        cell: ({ row }) => (
          <span className="block min-w-0 text-sm">
            {fmtRelative(row.original.createdAt)}
            {row.original.requestedBy?.name && (
              <span className="block truncate text-xs opacity-60">
                by {row.original.requestedBy.name}
              </span>
            )}
          </span>
        ),
      }),
      column.accessor((job) => (job.expiresAt ? Date.parse(job.expiresAt) : 0), {
        id: 'expires',
        header: 'Kept until',
        size: 140,
        cell: ({ row }) =>
          statusOf(row.original, now) === 'READY' && row.original.expiresAt ? (
            <span className="text-sm">{fmtRelative(row.original.expiresAt)}</span>
          ) : (
            <span className="text-sm opacity-40">—</span>
          ),
      }),
      column.display({
        id: 'actions',
        size: 130,
        enableSorting: false,
        cell: ({ row }) =>
          statusOf(row.original, now) === 'READY' ? (
            <span className="flex justify-end">
              <Button
                className="btn-primary btn-xs"
                loading={download.isPending && download.variables?.id === row.original.id}
                aria-label={`Download ${row.original.filename}`}
                onClick={() => download.mutate(row.original)}
              >
                <DownloadSimple size={14} aria-hidden /> Download
              </Button>
            </span>
          ) : null,
      }),
    ],
    [download, now],
  );

  return (
    <>
      <PageHeader
        title="Exports"
        description="Files too large to download at once are prepared here, then kept for a day. Each download link works once."
        actions={<ExportMenu />}
      />

      {jobs.error ? (
        <ErrorState error={jobs.error} onRetry={() => void jobs.refetch()} />
      ) : !jobs.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-64" />
      ) : !jobs.data.length ? (
        <Card className="animate-reveal">
          <EmptyState
            icon={FileCsv}
            title="No large exports"
            description="An export over 100,000 rows is prepared in the background and shows up here. Smaller ones download straight away."
          />
        </Card>
      ) : (
        <div className="animate-reveal">
          <Table
            data={jobs.data}
            columns={columns}
            emptyMessage="No large exports."
            initialState={{ sorting: [{ id: 'created', desc: true }] }}
          />
        </div>
      )}
    </>
  );
}
