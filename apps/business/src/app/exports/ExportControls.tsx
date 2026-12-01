import { DownloadSimple } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { OWNER_ONLY, useExport, type ExportDataset } from './useExport';

const LABELS: Record<ExportDataset, string> = {
  transactions: 'Transactions',
  members: 'Members',
  vouchers: 'Voucher claims',
  'program-report': 'Daily program report',
  'audit-log': 'Audit log',
};

/** One dataset's export, for the page that lists it. Hidden from a Developer for Owner-only data. */
export function ExportButton({ dataset, label }: { dataset: ExportDataset; label?: string }) {
  const { owner } = useOrganization();
  const exporting = useExport();
  if (OWNER_ONLY.has(dataset) && !owner) return null;
  return (
    <Button
      className="btn-ghost btn-sm"
      loading={exporting.isPending}
      onClick={() => exporting.mutate(dataset)}
    >
      <DownloadSimple size={16} className="mr-1.5" aria-hidden /> {label ?? 'Export CSV'}
    </Button>
  );
}

/** Every dataset the signed-in persona may export, in one menu (the dashboard). */
export function ExportMenu() {
  const { owner } = useOrganization();
  const exporting = useExport();
  const datasets = (Object.keys(LABELS) as ExportDataset[]).filter(
    (dataset) => owner || !OWNER_ONLY.has(dataset),
  );
  return (
    <details className="dropdown dropdown-end">
      <summary className="btn btn-ghost btn-sm" aria-busy={exporting.isPending}>
        <DownloadSimple size={16} className="mr-1.5" aria-hidden /> Export
      </summary>
      <ul className="menu dropdown-content z-10 mt-1 w-56 rounded-box bg-base-100 p-2 shadow">
        {datasets.map((dataset) => (
          <li key={dataset}>
            <button
              type="button"
              disabled={exporting.isPending}
              onClick={(event) => {
                event.currentTarget.closest('details')?.removeAttribute('open');
                exporting.mutate(dataset);
              }}
            >
              {LABELS[dataset]}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
