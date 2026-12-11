import { WEBHOOK_AUTO_DISABLE_AFTER_HOURS } from '@octap/contracts';
import {
  ArrowCounterClockwise,
  ArrowsClockwise,
  ListBullets,
  PaperPlaneTilt,
  PencilSimple,
  Power,
  Warning,
} from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { CopyButton } from '@/components/shared/Controls';
import { HistoryLink } from '@/app/audit/components/HistoryLink';
import { Card } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { fmtDate, fmtDateTime } from '@/utils/format';
import { eventsLabel, type DeliveryFilter } from '../domain/webhooks';
import type { WebhookDeliveryRecord, WebhookEndpoint } from '../hooks/useWebhooks';
import { t } from '@octap/shared/i18n';

/**
 * Why an endpoint needs a look: OctaP turned it off after its deliveries kept failing, or they are
 * failing now and it will be turned off unless one gets through.
 */
function failureNote(endpoint: WebhookEndpoint) {
  if (endpoint.status === 'DISABLED' && endpoint.disabledReason === 'FAILING')
    return t('webhooks.endpointList.turnedOffByOctapItsDeliveries', {
      WEBHOOK_AUTO_DISABLE_AFTER_HOURS: WEBHOOK_AUTO_DISABLE_AFTER_HOURS,
    });
  if (endpoint.status === 'ACTIVE' && endpoint.failingSince)
    return t('webhooks.endpointList.failingSinceFailingsinceOctapTurnsIt', {
      failingSince: fmtDateTime(endpoint.failingSince),
      WEBHOOK_AUTO_DISABLE_AFTER_HOURS: WEBHOOK_AUTO_DISABLE_AFTER_HOURS,
    });
  return null;
}

/**
 * The organization's endpoints, newest first, each with its events, recent failures and actions: a
 * test event and sending failed deliveries again for an endpoint that is on, and for the Owner
 * editing, a new signing secret and turning it off or on. Core has no delete; turning it off stops
 * all events.
 */
export function EndpointList({
  endpoints,
  deliveries,
  owner,
  busyId,
  isHighlighted,
  onTest,
  onShowDeliveries,
  onReplay,
  onEdit,
  onRotate,
  onToggle,
}: {
  endpoints: WebhookEndpoint[];
  deliveries: WebhookDeliveryRecord[];
  /** Only the Owner changes endpoints. Developers can still send a test event. */
  owner: boolean;
  /** The endpoint being turned on or off. */
  busyId: string | null;
  isHighlighted: (id: string) => boolean;
  onTest: (endpoint: WebhookEndpoint) => void;
  /** Narrows the deliveries below to this endpoint's, optionally to one outcome. */
  onShowDeliveries: (endpoint: WebhookEndpoint, status?: DeliveryFilter) => void;
  onReplay: (endpoint: WebhookEndpoint) => void;
  onEdit: (endpoint: WebhookEndpoint) => void;
  onRotate: (endpoint: WebhookEndpoint) => void;
  onToggle: (endpoint: WebhookEndpoint) => void;
}) {
  const sorted = [...endpoints].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const failures = (id: string) =>
    deliveries.filter((item) => item.endpointId === id && item.status === 'DEAD_LETTER').length;

  return (
    <Card title={t('webhooks.endpointList.endpoints')} bodyClassName="p-0 pt-3">
      <ul className="divide-y divide-base-300 border-t border-base-300">
        {sorted.map((endpoint) => {
          const active = endpoint.status === 'ACTIVE';
          const failed = failures(endpoint.id);
          const note = failureNote(endpoint);
          return (
            <li
              key={endpoint.id}
              className={cn(
                'flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors',
                isHighlighted(endpoint.id) && 'bg-primary/10',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'size-2.5 shrink-0 rounded-full',
                  active ? 'bg-success' : 'bg-base-content/25',
                )}
              />
              <div className="min-w-0 flex-1 basis-64">
                <div className="flex min-w-0 items-center gap-1">
                  <code
                    className={cn('truncate font-mono text-sm', !active && 'opacity-60')}
                    title={endpoint.url}
                  >
                    {endpoint.url}
                  </code>
                  <CopyButton value={endpoint.url} />
                </div>
                <p className="truncate text-xs opacity-60">
                  {endpoint.description ? `${endpoint.description}, ` : ''}
                  {t('webhooks.endpointList.valueAddedCreatedat', {
                    value: eventsLabel(endpoint.eventTypes).toLowerCase(),
                    createdAt: fmtDate(endpoint.createdAt),
                  })}
                </p>
                {note && (
                  <p className="mt-1 flex items-start gap-1.5 text-xs text-warning">
                    <Warning size={14} className="mt-px shrink-0" aria-hidden />
                    {note}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'badge badge-soft badge-sm',
                    active ? 'badge-success' : 'badge-ghost',
                  )}
                >
                  {active
                    ? t('webhooks.endpointList.on')
                    : endpoint.disabledReason === 'FAILING'
                      ? t('webhooks.endpointList.offFailing')
                      : t('webhooks.endpointList.off')}
                </span>
                {failed > 0 && (
                  <button
                    type="button"
                    className="badge badge-soft badge-error badge-sm cursor-pointer hover:underline"
                    title={t('webhooks.endpointList.deliveriesThatGaveUpAfterEvery')}
                    onClick={() => onShowDeliveries(endpoint, 'failed')}
                  >
                    {t('webhooks.endpointList.failedFailed', {
                      failed: failed,
                    })}
                  </button>
                )}
                <Button
                  className="btn-ghost btn-sm"
                  title={t('webhooks.endpointList.showOnlyThisEndpointsDeliveries')}
                  onClick={() => onShowDeliveries(endpoint)}
                >
                  <ListBullets size={16} className="mr-1.5" aria-hidden />{' '}
                  {t('webhooks.endpointList.deliveries')}
                </Button>
                {active && (
                  <Button
                    className="btn-ghost btn-sm"
                    title={t('webhooks.endpointList.sendASignedWebhookTestEvent')}
                    onClick={() => onTest(endpoint)}
                  >
                    <PaperPlaneTilt size={16} className="mr-1.5" aria-hidden />{' '}
                    {t('webhooks.endpointList.sendTest')}
                  </Button>
                )}
                {active && (
                  <Button
                    className="btn-ghost btn-sm"
                    title={t('webhooks.endpointList.sendEveryFailedDeliveryToThis')}
                    onClick={() => onReplay(endpoint)}
                  >
                    <ArrowCounterClockwise size={16} className="mr-1.5" aria-hidden />{' '}
                    {t('webhooks.endpointList.resendFailed')}
                  </Button>
                )}
                <HistoryLink targetType="webhook_endpoint" targetId={endpoint.id} />
                {owner && (
                  <>
                    <Button className="btn-ghost btn-sm" onClick={() => onEdit(endpoint)}>
                      <PencilSimple size={16} className="mr-1.5" aria-hidden />{' '}
                      {t('webhooks.endpointList.edit')}
                    </Button>
                    <Button className="btn-ghost btn-sm" onClick={() => onRotate(endpoint)}>
                      <ArrowsClockwise size={16} className="mr-1.5" aria-hidden />{' '}
                      {t('webhooks.endpointList.newSecret')}
                    </Button>
                    <Button
                      className={cn('btn-sm', active ? 'btn-ghost' : 'btn-outline')}
                      loading={busyId === endpoint.id}
                      onClick={() => onToggle(endpoint)}
                    >
                      <Power size={16} className="mr-1.5" aria-hidden />{' '}
                      {active
                        ? t('webhooks.endpointList.turnOff')
                        : t('webhooks.endpointList.turnOn')}
                    </Button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
