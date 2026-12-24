import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ConsoleWebhooksListAttemptsResponse,
  ConsoleWebhooksListDeliveriesResponse,
  ConsoleWebhooksListEndpointsResponse,
} from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import {
  deliveryQuery,
  nextDeliveryPoll,
  NO_DELIVERY_FILTERS,
  type DeliveryFilters,
} from '../domain/deliveries';
import { t } from '@octap/shared/i18n';

export type WebhookEndpoint = ConsoleWebhooksListEndpointsResponse[number];
export type WebhookDeliveryRecord = ConsoleWebhooksListDeliveriesResponse[number];
export type WebhookDeliveryAttempt = ConsoleWebhooksListAttemptsResponse[number];

/**
 * Query keys for webhooks, shared with the dashboard. The dashboard keeps deliveries without their
 * payload under `deliveries`; this page keeps them whole one level below, so invalidating
 * `deliveries` refreshes both.
 */
export const webhookKeys = {
  endpoints: (organizationId: string) =>
    ['console', 'organization', organizationId, 'webhook-endpoints'] as const,
  deliveries: (organizationId: string) =>
    ['console', 'organization', organizationId, 'webhook-deliveries'] as const,
  fullDeliveries: (organizationId: string) =>
    [...webhookKeys.deliveries(organizationId), 'full'] as const,
  attempts: (organizationId: string, deliveryId: string) =>
    [...webhookKeys.deliveries(organizationId), 'attempts', deliveryId] as const,
};

/** The organization's webhook endpoints. The Owner and Developers can read them. */
export function useWebhookEndpoints() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: webhookKeys.endpoints(organizationId),
    queryFn: () => unwrap(api.console.listEndpoints({ organizationId })),
  });
}

/**
 * The latest deliveries (100), newest first, with their payloads: every one, or only one
 * endpoint's or one event type's (D-14). Without filters it is the same request as the endpoints'
 * figures. Reloads by itself while any is still pending, so each outcome shows within seconds
 * (`nextDeliveryPoll`).
 */
export function useWebhookDeliveries(
  filters: DeliveryFilters = NO_DELIVERY_FILTERS,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const query = deliveryQuery(filters);
  return useQuery({
    queryKey: [...webhookKeys.fullDeliveries(organizationId), query],
    queryFn: () => unwrap(api.console.listDeliveries({ organizationId, ...query })),
    enabled,
    // Changing a filter keeps the last list on screen until the next one arrives.
    placeholderData: keepPreviousData,
    refetchInterval: (query) => nextDeliveryPoll(query.state.data),
  });
}

/**
 * Writes a changed endpoint into the cached list, so the page needs no reload. Copies only the
 * endpoint's own fields, so a signing secret in Core's answer never reaches the cache.
 */
function useStoreEndpoint() {
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return (answer: WebhookEndpoint & { secret?: string }) => {
    const changed: WebhookEndpoint = {
      id: answer.id,
      organizationId: answer.organizationId,
      url: answer.url,
      description: answer.description,
      status: answer.status,
      eventTypes: answer.eventTypes,
      disabledReason: answer.disabledReason,
      failingSince: answer.failingSince,
      previousSecretExpiresAt: answer.previousSecretExpiresAt,
      createdAt: answer.createdAt,
      updatedAt: answer.updatedAt,
    };
    return cache.setQueryData<WebhookEndpoint[]>(webhookKeys.endpoints(organizationId), (list) =>
      list?.some((item) => item.id === changed.id)
        ? list.map((item) => (item.id === changed.id ? changed : item))
        : [changed, ...(list ?? [])],
    );
  };
}

/**
 * Adds an endpoint. Core answers with its signing secret, shown this once, so the answer is never
 * cached: `gcTime: 0` drops it as soon as the dialog resets.
 */
export function useRegisterEndpoint() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const store = useStoreEndpoint();
  return useMutation({
    meta: { invalidates: [] },
    gcTime: 0,
    mutationFn: (body: { url: string; description?: string; eventTypes?: string[] | null }) =>
      unwrap(api.console.registerEndpoint({ organizationId, body })),
    onSuccess: (answer) => store(answer),
    onError: (cause) => notify.error(cause, t('webhooks.useWebhooks.couldNotAddTheEndpoint')),
  });
}

/**
 * Changes an endpoint's URL, which events it receives, and its description. Owner only. Core refuses
 * an empty list; `null` means every event. A new URL goes first, on its own route (console only,
 * never through MCP); its secret stays, and deliveries still pending go to the new URL.
 */
export function useUpdateEndpoint() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const store = useStoreEndpoint();
  return useMutation({
    meta: { invalidates: [] },
    mutationFn: async ({
      id,
      url,
      ...body
    }: {
      id: string;
      /** Only when it changed. */
      url?: string;
      eventTypes?: string[] | null;
      description?: string | null;
    }) => {
      if (url !== undefined)
        store(await unwrap(api.console.changeEndpointUrl({ organizationId, id, body: { url } })));
      return unwrap(api.console.updateEndpoint({ organizationId, id, body }));
    },
    onSuccess: (endpoint) => {
      store(endpoint);
      notify.success(t('webhooks.useWebhooks.endpointSaved'));
    },
    onError: (cause) => notify.error(cause, t('webhooks.useWebhooks.couldNotSaveTheEndpoint')),
  });
}

/**
 * Issues a new signing secret. Core keeps signing with the old one too for a day
 * (`previousSecretExpiresAt`). Never cached, like the above.
 */
export function useRotateSecret() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const store = useStoreEndpoint();
  return useMutation({
    meta: { invalidates: [] },
    gcTime: 0,
    mutationFn: (id: string) => unwrap(api.console.rotateSecret({ organizationId, id })),
    onSuccess: (answer) => store(answer),
    onError: (cause) => notify.error(cause, t('webhooks.useWebhooks.couldNotCreateANewSecret')),
  });
}

/**
 * Deletes an endpoint, with its deliveries. Owner only, from the console. The list drops it at once;
 * the delivery lists reload without its deliveries.
 */
export function useDeleteEndpoint() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    meta: { invalidates: [webhookKeys.deliveries(organizationId)] },
    mutationFn: (id: string) => unwrap(api.console.deleteEndpoint({ organizationId, id })),
    onSuccess: (_answer, id) => {
      cache.setQueryData<WebhookEndpoint[]>(webhookKeys.endpoints(organizationId), (list) =>
        list?.filter((item) => item.id !== id),
      );
      notify.success(t('webhooks.useWebhooks.endpointDeleted'));
    },
    onError: (cause) => notify.error(cause, t('webhooks.useWebhooks.couldNotDeleteTheEndpoint')),
  });
}

/** Turns an endpoint on or off. Off, OctaP stops sending it events. Either way clears a failing streak. */
export function useSetEndpointActive() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const store = useStoreEndpoint();
  return useMutation({
    meta: { invalidates: [] },
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      unwrap(
        active
          ? api.console.enableEndpoint({ organizationId, id })
          : api.console.disableEndpoint({ organizationId, id }),
      ),
    onSuccess: (endpoint) => {
      store(endpoint);
      notify.success(
        endpoint.status === 'ACTIVE'
          ? t('webhooks.useWebhooks.endpointTurnedOn')
          : t('webhooks.useWebhooks.endpointTurnedOff'),
      );
    },
    onError: (cause) => notify.error(cause, t('webhooks.useWebhooks.couldNotChangeTheEndpoint')),
  });
}

/** Core's limit on a test event's message. */
export const TEST_MESSAGE_MAX_LENGTH = 500;

/**
 * Sends a `webhook.test` event carrying the sender's message to one endpoint, signed like a real
 * one but tried only once. Core allows one per endpoint every 10 seconds and answers 429 with its
 * own explanation otherwise, so the portal adds no cooldown of its own. Core queues it, so the
 * delivery list is reloaded to show it as pending; it then reloads by itself until it settles.
 */
export function useSendTestEvent() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [webhookKeys.deliveries(organizationId)] },
    mutationFn: ({ id, message }: { id: string; message: string }) =>
      unwrap(api.console.sendTestEvent({ organizationId, id, body: { message } })),
    onSuccess: () => notify.success(t('webhooks.useWebhooks.testEventSentItsDeliveryShows')),
    onError: (cause) => notify.error(cause, t('webhooks.useWebhooks.couldNotSendTheTestEvent')),
  });
}

/** Sends a failed delivery again, with the same event ID, so the receiver can skip duplicates. */
export function useReplayDelivery() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [webhookKeys.deliveries(organizationId)] },
    mutationFn: (id: string) => unwrap(api.console.replayDelivery({ organizationId, id })),
    onSuccess: () => notify.success(t('webhooks.useWebhooks.deliveryQueuedAgain')),
    onError: (cause) => notify.error(cause, t('webhooks.useWebhooks.couldNotSendTheDeliveryAgain')),
  });
}

/**
 * Sends again every failed delivery of one endpoint since a time, with their event IDs. Core
 * queues at most 1000 at a time (`more` says some are left) and refuses while the endpoint is off.
 */
export function useReplaySince() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [webhookKeys.deliveries(organizationId)] },
    mutationFn: ({ id, since }: { id: string; since: string }) =>
      unwrap(api.console.replayDeliveries({ organizationId, id, body: { since } })),
    onError: (cause) =>
      notify.error(cause, t('webhooks.useWebhooks.couldNotSendTheDeliveriesAgain')),
  });
}

/** Each HTTP attempt of one delivery, newest first, loaded while its details are open. */
export function useDeliveryAttempts(delivery: WebhookDeliveryRecord | null) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const id = delivery?.id ?? '';
  return useQuery({
    // Keyed by when the delivery last changed too, so a retry or replay loads its new attempt.
    queryKey: [...webhookKeys.attempts(organizationId, id), delivery?.updatedAt],
    queryFn: () => unwrap(api.console.listAttempts({ organizationId, id })),
    enabled: !!delivery,
  });
}
