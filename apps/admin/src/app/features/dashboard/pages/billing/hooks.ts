import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  PaymentTransferStatus,
  PlatformLicensePlansCreateInput,
  PlatformLicensePlansUpdateInput,
  PlatformLicensesListParams,
} from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';

/** The platform has no event stream: unmatched transfers are read again this often. */
const TRANSFERS_POLL_MS = 60_000;
const TRANSFERS_PAGE = 30;

export type TransferFilter = PaymentTransferStatus | 'ALL';

export const billingKeys = {
  all: ['platform', 'billing'] as const,
  plans: () => [...billingKeys.all, 'plans'] as const,
  licenses: (params: PlatformLicensesListParams) =>
    [...billingKeys.all, 'licenses', params] as const,
  organizationLicense: (organizationId: string) =>
    [...billingKeys.all, 'organization', organizationId] as const,
  history: (organizationId: string) =>
    [...billingKeys.organizationLicense(organizationId), 'history'] as const,
  transfers: (status: TransferFilter) => [...billingKeys.all, 'transfers', status] as const,
  transfer: (transferId: string) => [...billingKeys.all, 'transfer', transferId] as const,
  pendingOrders: () => [...billingKeys.all, 'pending-orders'] as const,
};

/* -------------------------------------------------------------------- Plans */

/** Every plan, active or not: the catalogue organizations buy from. */
export function useLicensePlans() {
  const { api } = useAuth();
  return useQuery({
    queryKey: billingKeys.plans(),
    queryFn: () => unwrap(api.platform.listLicensePlans()),
  });
}

export function useCreatePlan() {
  const { api } = useAuth();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (input: PlatformLicensePlansCreateInput) =>
      unwrap(api.platform.createLicensePlans(input)),
    onSuccess: (plan) => {
      void cache.invalidateQueries({ queryKey: billingKeys.plans() });
      notify.success(t('billing.hooks.planCreated', { name: plan.name }));
    },
    onError: (error) => notify.error(error, t('billing.hooks.couldNotCreateThePlan')),
  });
}

/** Edits a plan. Licenses already granted and orders already placed keep their terms. */
export function useUpdatePlan() {
  const { api } = useAuth();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: PlatformLicensePlansUpdateInput }) =>
      unwrap(api.platform.updateLicensePlans({ id, body })),
    onSuccess: (plan) => {
      void cache.invalidateQueries({ queryKey: billingKeys.plans() });
      notify.success(t('billing.hooks.planSaved', { name: plan.name }));
    },
    onError: (error) => notify.error(error, t('billing.hooks.couldNotSaveThePlan')),
  });
}

/* ----------------------------------------------------------------- Licenses */

/** Every organization's license and usage, filtered and sorted by Core, a page at a time. */
export function useLicenses(params: PlatformLicensesListParams) {
  const { api } = useAuth();
  return useQuery({
    queryKey: billingKeys.licenses(params),
    queryFn: () => unwrap(api.platform.listLicenses(params)),
    placeholderData: (previous) => previous,
  });
}

/** One organization's license in force and its usage. */
export function useOrganizationLicense(organizationId: string) {
  const { api } = useAuth();
  return useQuery({
    queryKey: billingKeys.organizationLicense(organizationId),
    queryFn: () => unwrap(api.platform.readOrganizationLicense({ organizationId })),
  });
}

/**
 * Every license the organization had, with each license month. Reading it is recorded in the
 * organization's audit log, so it loads only when asked for.
 */
export function useLicenseHistory(organizationId: string, enabled: boolean) {
  const { api } = useAuth();
  return useQuery({
    queryKey: billingKeys.history(organizationId),
    queryFn: () => unwrap(api.platform.history({ organizationId })),
    enabled,
    staleTime: Infinity,
  });
}

/** Grants a plan for some months, free: a renewal or an upgrade by Core's rules, audited. */
export function useGrantLicense(organizationId: string) {
  const { api } = useAuth();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (body: { planId: string; months: number }) =>
      unwrap(api.platform.renew({ organizationId, body })),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: billingKeys.all });
      notify.success(t('billing.hooks.licenseGranted'));
    },
    onError: (error) => notify.error(error, t('billing.hooks.couldNotGrantTheLicense')),
  });
}

/* ---------------------------------------------------------------- Transfers */

/** Bank transfers SePay reported, newest first; unmatched ones by default. */
export function useTransfers(status: TransferFilter) {
  const { api } = useAuth();
  return useInfiniteQuery({
    queryKey: billingKeys.transfers(status),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.platform.listPaymentTransfers({ status, cursor: pageParam, limit: TRANSFERS_PAGE }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: TRANSFERS_POLL_MS,
  });
}

/** How many transfers wait for a System Admin: the badge on the Billing tab. */
export function useUnmatchedCount() {
  const transfers = useTransfers('UNMATCHED');
  const pages = transfers.data?.pages ?? [];
  const count = pages.reduce((sum, page) => sum + page.items.length, 0);
  // More than one page: at least this many.
  return { count, more: !!pages.at(-1)?.nextCursor };
}

/** One transfer, SePay's payload, and every action taken on it. */
export function useTransfer(transferId: string) {
  const { api } = useAuth();
  return useQuery({
    queryKey: billingKeys.transfer(transferId),
    queryFn: () => unwrap(api.platform.get({ transferId })),
  });
}

type TransferAction =
  | { kind: 'pay'; orderId?: string; reason: string }
  | { kind: 'refund'; amountVnd: number; reason: string; bankReference?: string }
  | { kind: 'ignore'; reason: string };

const ACTION_DONE: Record<TransferAction['kind'], string> = {
  get pay() {
    return t('billing.hooks.orderPaidAndLicenseGranted');
  },
  get refund() {
    return t('billing.hooks.refundRecorded');
  },
  get ignore() {
    return t('billing.hooks.transferSetAside');
  },
};

/**
 * License orders still waiting for payment, expired ones too, newest first: what a transfer that
 * matched no order can pay. Read when the pay dialog opens.
 */
export function usePendingOrders(enabled: boolean) {
  const { api } = useAuth();
  return useQuery({
    queryKey: billingKeys.pendingOrders(),
    enabled,
    queryFn: () => unwrap(api.platform.listPending({})),
  });
}

/** Pays an order with a transfer, records a refund, or sets it aside. Each needs a reason. */
export function useTransferAction(transferId: string) {
  const { api } = useAuth();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (action: TransferAction) => {
      switch (action.kind) {
        case 'pay':
          return unwrap(
            api.platform.pay({
              transferId,
              body: {
                reason: action.reason,
                ...(action.orderId ? { orderId: action.orderId } : {}),
              },
            }),
          );
        case 'refund':
          return unwrap(
            api.platform.refund({
              transferId,
              body: {
                amountVnd: action.amountVnd,
                reason: action.reason,
                ...(action.bankReference ? { bankReference: action.bankReference } : {}),
              },
            }),
          );
        case 'ignore':
          return unwrap(api.platform.ignore({ transferId, body: { reason: action.reason } }));
      }
    },
    onSuccess: (_result, action) => {
      // A paid order grants a license, so the license lists move too.
      void cache.invalidateQueries({ queryKey: billingKeys.all });
      notify.success(ACTION_DONE[action.kind]);
    },
    onError: (error) => notify.error(error, t('billing.hooks.couldNotUpdateTheTransfer')),
  });
}
