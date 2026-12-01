import { useMutation } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';

export type ExportDataset =
  'transactions' | 'members' | 'vouchers' | 'program-report' | 'audit-log';

/** Core lets only the Owner export these: members' contact details, and who did what. */
export const OWNER_ONLY: ReadonlySet<ExportDataset> = new Set(['members', 'audit-log']);

/**
 * Downloads a CSV file. Core makes a link that works once, for 5 minutes, and the browser opens it:
 * the file streams straight to disk (`Content-Disposition: attachment`), and the Google token never
 * leaves the API client. Dates cover the last 30 days, except members (everyone).
 */
export function useExport() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    mutationFn: (dataset: ExportDataset) =>
      unwrap(api.console.createExportLink({ organizationId, body: { dataset } })),
    onSuccess: (link) => {
      window.location.assign(link.url);
      notify.success(
        'Download started',
        `${link.rows.toLocaleString()} rows. The link works once, for 5 minutes.`,
      );
    },
    onError: (cause) => notify.error(cause, 'Could not export'),
  });
}
