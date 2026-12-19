import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LicenseFeature, LicenseOrderDto } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { hasFeature } from '../domain/license';
import { t } from '@octap/shared/i18n';

/** While an order waits to be paid, its state is read again this often, in case an event is missed. */
const ORDER_POLL_MS = 10_000;

export const licenseKeys = {
  /** Everything about one organization's license: an event about it makes all of it stale. */
  all: (organizationId: string) => ['console', 'organization', organizationId, 'license'] as const,
  license: (organizationId: string) => [...licenseKeys.all(organizationId), 'current'] as const,
  orders: (organizationId: string) => [...licenseKeys.all(organizationId), 'orders'] as const,
  order: (organizationId: string, orderId: string) =>
    [...licenseKeys.orders(organizationId), orderId] as const,
  /** The plans on sale are the same for every organization. */
  plans: () => ['console', 'license-plans'] as const,
};

/**
 * The organization's license in force and what is used of it this license month. Owners and
 * Business Developers can read it. `license` is `null` for an organization that never had one.
 */
export function useLicense() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: licenseKeys.license(organizationId),
    queryFn: () => unwrap(api.console.readLicense({ organizationId })),
    staleTime: 5 * 60_000,
  });
}

/**
 * Whether the license allows new uses of a feature. True while loading and when there is no license:
 * the button stays usable and Core still decides.
 */
export function useLicenseFeature(feature: LicenseFeature) {
  const license = useLicense();
  return hasFeature(license.data?.license, feature);
}

/**
 * The AI assistant's tokens this license month against the plan's allowance (2026-12-20). `allowed`
 * null: no limit. `usedUp`: Core refuses new questions until `periodEnd`.
 */
export function useAssistantAllowance() {
  const license = useLicense();
  const allowed = license.data?.license?.entitlements.limits.assistantTokensMonthly ?? null;
  const usage = license.data?.usage;
  const used = usage?.assistantTokensMonthly ?? 0;
  return {
    used,
    allowed,
    periodEnd: usage?.periodEnd ?? null,
    usedUp: allowed !== null && used >= allowed,
  };
}

/** The plans on sale (active and purchasable), for the Owner's checkout. */
export function useLicensePlans(enabled = true) {
  const { api } = useAuth();
  return useQuery({
    queryKey: licenseKeys.plans(),
    queryFn: () => unwrap(api.console.listLicensePlans()),
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** The Owner's orders, newest first. Core answers 403 to anyone else, so only the Owner asks. */
export function useLicenseOrders() {
  const { api } = useAuth();
  const { organizationId, owner } = useOrganization();
  return useQuery({
    queryKey: licenseKeys.orders(organizationId),
    queryFn: async () =>
      [...(await unwrap(api.console.listLicenseOrders({ organizationId })))].sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
      ),
    enabled: owner,
  });
}

/** One order, read again every few seconds while it waits to be paid. */
export function useLicenseOrder(orderId: string | null) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: licenseKeys.order(organizationId, orderId ?? ''),
    queryFn: () => unwrap(api.console.get({ organizationId, orderId: orderId ?? '' })),
    enabled: !!orderId,
    refetchInterval: (query) => (query.state.data?.state === 'PENDING' ? ORDER_POLL_MS : false),
  });
}

/**
 * Places an order for a plan and term. Core returns the one already waiting when it's the same
 * choice, and cancels it first when it isn't: one order at a time.
 */
export function usePlaceOrder() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { invalidates: [licenseKeys.orders(organizationId)] },
    mutationFn: (choice: { planId: string; termMonths: number }) =>
      unwrap(api.console.place({ organizationId, body: choice })),
    // The QR shows at once, from Core's answer, while the list reloads.
    onSuccess: (order) =>
      queryClient.setQueryData(licenseKeys.order(organizationId, order.id), order),
    onError: (cause) => notify.error(cause, t('billing.useLicense.couldNotCreateThePayment')),
  });
}

/** Cancels a pending order. Core answers 409 when it was paid or canceled meanwhile. */
export function useCancelOrder() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [licenseKeys.orders(organizationId)] },
    mutationFn: (order: Pick<LicenseOrderDto, 'id'>) =>
      unwrap(api.console.cancel({ organizationId, orderId: order.id })),
    onSuccess: () =>
      notify.success(
        t('billing.useLicense.paymentCanceled'),
        t('billing.useLicense.dontTransferMoneyForItNow'),
      ),
    onError: (cause) => notify.error(cause, t('billing.useLicense.couldNotCancelThePayment')),
  });
}
