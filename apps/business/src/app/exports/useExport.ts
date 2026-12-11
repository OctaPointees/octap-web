import { useMutation } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { isTooLarge, type ExportDataset, type ExportJob } from './domain/jobs';
import { exportJobKeys } from './hooks/useExportJobs';
import { t } from '@octap/shared/i18n';

export { OWNER_ONLY, type ExportDataset } from './domain/jobs';

type Exported = { kind: 'link'; url: string; rows: number } | { kind: 'job'; job: ExportJob };

/**
 * Downloads a CSV file. Core makes a link that works once, for 5 minutes, and the browser opens it:
 * the file streams straight to disk (`Content-Disposition: attachment`), and the Google token never
 * leaves the API client. Dates cover the last 30 days, except members (everyone).
 *
 * A file over Core's streaming limit (100,000 rows) is made in the background instead (OCT-403): it
 * shows under Exports, and is kept for a day once ready.
 */
export function useExport() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [exportJobKeys.list(organizationId)] },
    mutationFn: async (dataset: ExportDataset): Promise<Exported> => {
      try {
        const link = await unwrap(
          api.console.createExportLink({ organizationId, body: { dataset } }),
        );
        return { kind: 'link', url: link.url, rows: link.rows };
      } catch (cause) {
        if (!isTooLarge(cause)) throw cause;
        const job = (await unwrap(
          api.console.startExportJob({ organizationId, body: { dataset } }),
        )) as ExportJob;
        return { kind: 'job', job };
      }
    },
    onSuccess: (result) => {
      if (result.kind === 'job') {
        notify.info(
          t('exports.useExport.preparingALargeExport'),
          t('exports.useExport.valueRowsIsTooManyTo', {
            value: result.job.rows.toLocaleString(),
          }),
        );
        return;
      }
      window.location.assign(result.url);
      notify.success(
        t('exports.useExport.downloadStarted'),
        t('exports.useExport.valueRowsTheLinkWorksOnce', {
          value: result.rows.toLocaleString(),
        }),
      );
    },
    onError: (cause) => notify.error(cause, t('exports.useExport.couldNotExport')),
  });
}
