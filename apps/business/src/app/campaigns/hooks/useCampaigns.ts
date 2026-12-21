import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  CampaignDto,
  CampaignImageKind,
  ConsoleCampaignsCreateInput,
  ConsoleCampaignsUpdateInput,
  VoucherSeen,
} from '@octap/internal-sdk';
import { consoleCredentials, unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { batchKeys } from '@/app/rewards/hooks/useBatches';
import { rewardKeys } from '@/app/rewards/hooks/useRewards';
import {
  campaignMessage,
  figuresWindow,
  TRANSITIONS,
  type CampaignTransition,
} from '../domain/campaigns';
import { t } from '@octap/shared/i18n';

/** How often a campaign is read again while some of its vouchers publish on-chain. */
const PUBLISH_POLL_MS = 3000;

export const campaignKeys = {
  all: (organizationId: string) =>
    ['console', 'organization', organizationId, 'campaigns'] as const,
  list: (organizationId: string, includeArchived: boolean) =>
    [...campaignKeys.all(organizationId), 'list', includeArchived] as const,
  detail: (organizationId: string, campaignId: string) =>
    [...campaignKeys.all(organizationId), 'detail', campaignId] as const,
  figures: (organizationId: string) => [...campaignKeys.all(organizationId), 'figures'] as const,
};

/** The organization's campaigns; archived ones only when asked for. Core returns them all at once. */
export function useCampaigns(includeArchived = false, enabled = true) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: campaignKeys.list(organizationId, includeArchived),
    enabled,
    queryFn: () =>
      unwrap(
        api.console.listCampaigns({
          organizationId,
          includeArchived: includeArchived ? 'true' : 'false',
        }),
      ),
  });
}

/** What each campaign running in the last year did in it. Any team member can read it. */
export function useCampaignFigures() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: campaignKeys.figures(organizationId),
    queryFn: () => unwrap(api.console.campaigns({ organizationId, ...figuresWindow(Date.now()) })),
  });
}

/** One campaign with its vouchers, read again every few seconds while any of them publishes. */
export function useCampaign(campaignId: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: campaignKeys.detail(organizationId, campaignId),
    queryFn: () => unwrap(api.console.detailCampaigns({ organizationId, campaignId })),
    refetchInterval: (query) =>
      query.state.data?.vouchers.some((voucher) => voucher.publishStatus === 'PUBLISHING')
        ? PUBLISH_POLL_MS
        : false,
  });
}

/** Creates a campaign as a draft. The Owner and a Business Developer both can. */
export function useCreateCampaign() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [campaignKeys.all(organizationId)] },
    mutationFn: (body: ConsoleCampaignsCreateInput) =>
      unwrap(api.console.createCampaigns({ organizationId, body })),
    onSuccess: () => notify.success(t('campaigns.useCampaigns.campaignCreatedAsADraft')),
  });
}

/**
 * Saves an edit: a draft by anyone on the team; an approved campaign's name, description, end and
 * auto-apply by the Owner. Core checks the same and says why it refuses.
 */
export function useUpdateCampaign(campaignId: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [campaignKeys.all(organizationId)] },
    mutationFn: (body: ConsoleCampaignsUpdateInput) =>
      unwrap(api.console.updateCampaigns({ organizationId, campaignId, body })),
    onSuccess: () => notify.success(t('campaigns.useCampaigns.campaignSaved')),
  });
}

/**
 * Adds existing vouchers to the campaign (one in another campaign moves here) or takes them out.
 * All or nothing; the vouchers themselves don't change otherwise.
 */
export function useCampaignVoucherLinks(campaignId: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [campaignKeys.all(organizationId), rewardKeys.list(organizationId)] },
    mutationFn: ({ action, voucherIds }: { action: 'add' | 'remove'; voucherIds: string[] }) => {
      const input = { organizationId, campaignId, body: { voucherIds } };
      return unwrap(
        action === 'add' ? api.console.addVouchers(input) : api.console.removeVouchers(input),
      );
    },
    onSuccess: (_campaign, { action, voucherIds }) =>
      notify.success(
        t(`campaigns.useCampaigns.vouchers.${action}`, {
          count: voucherIds.length,
          n: voucherIds.length,
        }),
      ),
    onError: (error) =>
      notify.error(
        new Error(campaignMessage(error)),
        t('campaigns.useCampaigns.couldNotUpdateTheVouchers'),
      ),
  });
}

/** An Owner's transition: activate (which approves it), pause, resume, end or archive. */
export function useCampaignTransition(campaignId: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [campaignKeys.all(organizationId)] },
    mutationFn: (transition: CampaignTransition) => {
      const input = { organizationId, campaignId };
      switch (transition) {
        case 'activate':
          return unwrap(api.console.activateCampaigns(input));
        case 'pause':
          return unwrap(api.console.pauseCampaigns(input));
        case 'resume':
          return unwrap(api.console.resumeCampaigns(input));
        case 'end':
          return unwrap(api.console.endCampaigns(input));
        case 'archive':
          return unwrap(api.console.archiveCampaigns(input));
      }
    },
    onSuccess: (_campaign, transition) => notify.success(TRANSITIONS[transition].done),
    onError: (error) =>
      notify.error(
        new Error(campaignMessage(error)),
        t('campaigns.useCampaigns.couldNotUpdateTheCampaign'),
      ),
  });
}

export type CampaignVoucherAction = 'activate' | 'pause' | 'resume' | 'archive';

/**
 * Acts on every voucher of the campaign at once, with the batch rules: an Owner's activation sends
 * `seen`, the vouchers as they were when the confirm opened, so one changed meanwhile is left out
 * Each voucher's result comes back, as for a batch.
 */
export function useCampaignVoucherAction(campaignId: string) {
  const { api } = useAuth();
  const { organizationId, owner } = useOrganization();
  return useMutation({
    meta: {
      invalidates: [
        campaignKeys.all(organizationId),
        rewardKeys.list(organizationId),
        batchKeys.all(organizationId),
      ],
    },
    mutationFn: ({ action, seen }: { action: CampaignVoucherAction; seen?: VoucherSeen[] }) => {
      const input = { organizationId, campaignId };
      switch (action) {
        case 'activate':
          return unwrap(
            api.console.activateVouchers({ ...input, body: owner && seen ? { seen } : {} }),
          );
        case 'pause':
          return unwrap(api.console.pauseVouchers(input));
        case 'resume':
          return unwrap(api.console.resumeVouchers(input));
        case 'archive':
          return unwrap(api.console.archiveVouchers(input));
      }
    },
  });
}

/**
 * Adds a picture to the campaign: the cover (replacing the one before) or a detail. Sent as
 * `multipart/form-data`, which the generated client can't send. Core checks the type, size, count
 * and who may, and says why it refuses.
 */
export function useAddCampaignImage(campaignId: string) {
  const { apiBaseUrl, getAccessToken } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [campaignKeys.all(organizationId)] },
    mutationFn: async ({ kind, file }: { kind: CampaignImageKind; file: File }) => {
      const form = new FormData();
      form.append('kind', kind);
      form.append('file', file, file.name);
      const token = getAccessToken();
      const base = (apiBaseUrl.trim() || window.location.origin).replace(/\/+$/, '');
      const response = await fetch(
        `${base}/v1/console/organizations/${encodeURIComponent(organizationId)}/campaigns/${encodeURIComponent(campaignId)}/images`,
        {
          method: 'POST',
          cache: 'no-store',
          credentials: consoleCredentials(token).credentials,
          headers: { Accept: 'application/json', ...consoleCredentials(token).headers },
          body: form,
        },
      );
      const body = (await response.json().catch(() => null)) as
        (CampaignDto & { message?: unknown }) | null;
      if (!response.ok || !body) {
        const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message;
        throw new Error(
          typeof message === 'string' && message
            ? message
            : response.status === 413
              ? t('campaigns.campaignPictures.tooLarge')
              : t('campaigns.campaignPictures.couldNotUpload'),
        );
      }
      return body;
    },
    onSuccess: (_campaign, { kind }) =>
      notify.success(
        t(
          kind === 'COVER'
            ? 'campaigns.campaignPictures.coverSaved'
            : 'campaigns.campaignPictures.pictureAdded',
        ),
      ),
  });
}

/** Takes a picture off the campaign. */
export function useRemoveCampaignImage(campaignId: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [campaignKeys.all(organizationId)] },
    mutationFn: (imageId: string) =>
      unwrap(api.console.removeImage({ organizationId, campaignId, imageId })),
    onSuccess: () => notify.success(t('campaigns.campaignPictures.pictureRemoved')),
  });
}

/** A picture's address: Core gives an absolute one, or a path on itself without `PUBLIC_API_URL`. */
export function usePictureSrc() {
  const { apiBaseUrl } = useAuth();
  const base = apiBaseUrl.trim().replace(/\/+$/, '');
  return (url: string) => (url.startsWith('/') ? `${base}${url}` : url);
}
