import { useMutation, useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { isActive, type ExportDataset, type ExportJob } from '../domain/jobs';
import { t } from '@octap/shared/i18n';

/** How often the list reloads while a file is still being written. */
const POLL_MS = 5_000;

export const exportJobKeys = {
  list: (organizationId: string) =>
    ['console', 'organization', organizationId, 'export-jobs'] as const,
};

/**
 * The organization's background exports, newest first (the last 50). Core leaves out members and
 * audit-log files for a Business Developer. Reloads every few seconds while any is being written.
 */
export function useExportJobs() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: exportJobKeys.list(organizationId),
    queryFn: async () =>
      (await unwrap(api.console.listExportJobs({ organizationId }))).items as ExportJob[],
    refetchInterval: (query) => (query.state.data?.some(isActive) ? POLL_MS : false),
    refetchOnWindowFocus: true,
  });
}

/** Starts a background export: Core counts and checks it, and a worker writes the file. */
export function useStartExportJob() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [exportJobKeys.list(organizationId)] },
    mutationFn: async (dataset: ExportDataset) =>
      (await unwrap(
        api.console.startExportJob({ organizationId, body: { dataset } }),
      )) as ExportJob,
  });
}

/**
 * Downloads a ready file. Core makes a one-time link (5 minutes) that checks access again and redirects
 * to the file, so the Google token never leaves the API client and no storage URL is kept.
 */
export function useDownloadExportJob() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [exportJobKeys.list(organizationId)] },
    mutationFn: (job: ExportJob) =>
      unwrap(api.console.createExportJobLink({ organizationId, jobId: job.id })),
    onSuccess: (link) => window.location.assign(link.url),
    onError: (cause) => notify.error(cause, t('exports.useExportJobs.couldNotDownloadTheExport')),
  });
}
