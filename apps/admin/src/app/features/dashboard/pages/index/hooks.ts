import { useQuery } from '@tanstack/react-query';
import type { PlatformHealthReportResponse, PlatformLicensesListParams } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';

/**
 * Core's health with worker lag. Same key as the status bar's, so the two share one read every
 * 30 seconds.
 */
export function usePlatformHealth() {
  const { api } = useAuth();
  return useQuery({
    queryKey: ['platform', 'health'],
    queryFn: (): Promise<PlatformHealthReportResponse> => unwrap(api.platform.report()),
    refetchInterval: 30_000,
  });
}

/** How many licences match, read as one row so only Core's total comes back. */
export function useLicenseCount(params: PlatformLicensesListParams) {
  const { api } = useAuth();
  return useQuery({
    queryKey: ['dashboard', 'license-count', params],
    queryFn: async () => (await unwrap(api.platform.listLicenses({ ...params, limit: 1 }))).total,
  });
}
