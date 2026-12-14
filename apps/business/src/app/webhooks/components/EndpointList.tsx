import { CaretRight, Warning } from 'phosphor-react';
import { ContextMenuArea, MoreMenu, type MenuAction } from '@octap/shared/components';
import { Link, useNavigate } from 'react-router';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { webhookPath } from '@/app/organization/utils';
import { Card } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { fmtDate } from '@/utils/format';
import { eventsLabel, failureNote } from '../domain/webhooks';
import type { WebhookDeliveryRecord, WebhookEndpoint } from '../hooks/useWebhooks';
import { t } from '@octap/shared/i18n';

/**
 * The organization's endpoints, newest first: where each sends, whether it is on and its recent
 * failures. A row opens the endpoint's page; its actions are on right-click and behind its ⋯.
 */
export function EndpointList({
  endpoints,
  deliveries,
  isHighlighted,
  actionsFor,
}: {
  endpoints: WebhookEndpoint[];
  deliveries: WebhookDeliveryRecord[];
  isHighlighted: (id: string) => boolean;
  actionsFor: (endpoint: WebhookEndpoint) => MenuAction[];
}) {
  const { slug } = useOrganization();
  const navigate = useNavigate();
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
          const actions = actionsFor(endpoint);
          return (
            <ContextMenuArea
              key={endpoint.id}
              render={<li />}
              actions={actions}
              onClick={(event) => {
                const target = event.target as Element;
                // Not for clicks in its menu, which React passes up from the portal, or its buttons.
                if (!event.currentTarget.contains(target) || target.closest('a, button')) return;
                void navigate(webhookPath(slug, endpoint.id));
              }}
              className={cn(
                'group flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors hover:bg-primary/5 data-popup-open:bg-primary/5 has-data-popup-open:bg-primary/5',
                { 'bg-primary/10': isHighlighted(endpoint.id) },
              )}
            >
              <div className="min-w-0 flex-1 basis-64">
                <Link
                  to={webhookPath(slug, endpoint.id)}
                  className={cn('block truncate font-mono text-sm hover:underline', {
                    'opacity-60': !active,
                  })}
                  title={endpoint.url}
                >
                  {endpoint.url}
                </Link>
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
              <div className="flex items-center gap-2">
                <EndpointStatus endpoint={endpoint} />
                {failed > 0 && (
                  <Link
                    to={webhookPath(slug, endpoint.id, { status: 'failed' })}
                    className="badge badge-soft badge-error badge-sm hover:underline"
                    title={t('webhooks.endpointList.deliveriesThatGaveUpAfterEvery')}
                  >
                    {t('webhooks.endpointList.failedFailed', { failed })}
                  </Link>
                )}
                <MoreMenu
                  actions={actions}
                  label={t('webhooks.endpointList.moreActionsFor', { url: endpoint.url })}
                  className="pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:data-popup-open:opacity-100"
                />
                <CaretRight size={14} className="opacity-40" aria-hidden />
              </div>
            </ContextMenuArea>
          );
        })}
      </ul>
    </Card>
  );
}

/** On, off, or turned off by OctaP because its deliveries kept failing. */
export function EndpointStatus({ endpoint }: { endpoint: WebhookEndpoint }) {
  const active = endpoint.status === 'ACTIVE';
  return (
    <span className={cn('badge badge-soft badge-sm', active ? 'badge-success' : 'badge-ghost')}>
      {active
        ? t('webhooks.endpointList.on')
        : endpoint.disabledReason === 'FAILING'
          ? t('webhooks.endpointList.offFailing')
          : t('webhooks.endpointList.off')}
    </span>
  );
}
