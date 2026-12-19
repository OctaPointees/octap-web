import { useEffect, useRef } from 'react';
import { DownloadSimple, FileCsv } from 'phosphor-react';
import { Link } from 'react-router';
import { Button } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { DATASET_LABELS } from './domain/jobs';
import { OWNER_ONLY, useExport, type ExportDataset } from './useExport';
import { t } from '@octap/shared/i18n';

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
      <DownloadSimple size={16} className="mr-1.5" aria-hidden />{' '}
      {label ?? t('exports.exportControls.exportCsv')}
    </Button>
  );
}

/**
 * Every dataset the signed-in persona may export, in one menu (the dashboard). A click outside it or
 * Escape closes it, as a `<details>` doesn't do by itself.
 */
export function ExportMenu() {
  const { owner, slug } = useOrganization();
  const exporting = useExport();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = () => menu.current?.removeAttribute('open');
    const onPress = (event: PointerEvent) =>
      menu.current?.open && !menu.current.contains(event.target as Node) && close();
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && menu.current?.open && close();
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
  const datasets = (Object.keys(DATASET_LABELS) as ExportDataset[]).filter(
    (dataset) => owner || !OWNER_ONLY.has(dataset),
  );
  return (
    <details ref={menu} className="dropdown sm:dropdown-end">
      <summary className="btn btn-ghost btn-sm" aria-busy={exporting.isPending}>
        <DownloadSimple size={16} className="mr-1.5" aria-hidden />{' '}
        {t('exports.exportControls.export')}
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
              {DATASET_LABELS[dataset]}
            </button>
          </li>
        ))}
        <li className="mt-1 border-t border-base-300 pt-1">
          <Link
            to={organizationPath(slug, 'exports')}
            onClick={() => menu.current?.removeAttribute('open')}
          >
            <FileCsv size={16} aria-hidden /> {t('exports.exportControls.largeExports')}
          </Link>
        </li>
      </ul>
    </details>
  );
}
