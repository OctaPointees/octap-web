import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { dashboardKeys } from '@/app/dashboard/hooks/useDashboardData';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import type { BudgetAlertSettings } from '../domain/budgetAlerts';

export const budgetAlertKeys = {
  detail: (organizationId: string) =>
    ['console', 'organization', organizationId, 'budget', 'alerts'] as const,
};

/** When OctaP warns the Owner about the points budget. Every member reads them. */
export function useBudgetAlerts({ enabled = true }: { enabled?: boolean } = {}) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: budgetAlertKeys.detail(organizationId),
    queryFn: () => unwrap(api.console.readAlerts({ organizationId })),
    enabled,
  });
}

/** An Owner saves them. Core records the old and new values in the audit log. */
export function useSaveBudgetAlerts() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (body: BudgetAlertSettings) =>
      unwrap(api.console.updateAlerts({ organizationId, body })),
    onSuccess: (saved) => {
      cache.setQueryData(budgetAlertKeys.detail(organizationId), saved);
      // New percentages re-arm the alerts, which the budget read shows (warningThreshold). Exact: the
      // alerts' own key starts with the budget's, and they were just set.
      void cache.invalidateQueries({ queryKey: dashboardKeys.budget(organizationId), exact: true });
      notify.success(t('settings.budgetAlerts.saved'));
    },
    onError: (cause) => notify.error(cause, t('settings.budgetAlerts.couldNotSave')),
  });
}
