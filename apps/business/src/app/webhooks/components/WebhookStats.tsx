import {
  CheckCircle,
  ClockCounterClockwise,
  PaperPlaneTilt,
  ShareNetwork,
  WarningOctagon,
} from 'phosphor-react';
import { StatCard } from '@/components/shared/Display';
import { fmtNumber, fmtPercent, fmtRelative } from '@/utils/format';
import { DELIVERY_PAGE } from '../domain/deliveries';
import { DELIVERY_STATE } from '../domain/webhooks';
import type { WebhookDeliveryRecord, WebhookEndpoint } from '../hooks/useWebhooks';
import { t } from '@octap/shared/i18n';

/** How the latest deliveries went: how many, how many got through, how many gave up. */
function figures(deliveries: WebhookDeliveryRecord[]) {
  const delivered = deliveries.filter((delivery) => delivery.status === 'DELIVERED').length;
  const failed = deliveries.filter((delivery) => delivery.status === 'DEAD_LETTER').length;
  const retrying = deliveries.filter((delivery) => delivery.status === 'PENDING').length;
  // Only finished deliveries count towards the rate: one still retrying may yet get through.
  const finished = delivered + failed;
  return { delivered, failed, retrying, rate: finished ? delivered / finished : null };
}

/**
 * The figures above a webhooks page, from the latest deliveries it already holds (up to 100): the
 * endpoints on (the Webhooks page only), or the last delivery (one endpoint's page), then how many
 * deliveries, the share that got through, and the failed ones.
 */
export function WebhookStats({
  deliveries,
  endpoints,
}: {
  deliveries: WebhookDeliveryRecord[];
  /** Every endpoint, on the Webhooks page. Left out on one endpoint's page. */
  endpoints?: WebhookEndpoint[];
}) {
  const { delivered, failed, retrying, rate } = figures(deliveries);
  const latest = deliveries.reduce<WebhookDeliveryRecord | null>(
    (last, delivery) => (!last || delivery.createdAt > last.createdAt ? delivery : last),
    null,
  );
  const on = endpoints?.filter((endpoint) => endpoint.status === 'ACTIVE').length ?? 0;
  const latestHint =
    deliveries.length >= DELIVERY_PAGE
      ? t('webhooks.webhookStats.theLatestN', { n: fmtNumber(DELIVERY_PAGE) })
      : undefined;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {endpoints ? (
        <StatCard
          label={t('webhooks.webhookStats.endpointsOn')}
          tone="violet"
          value={fmtNumber(on)}
          icon={ShareNetwork}
          hint={t('webhooks.webhookStats.ofN', { n: fmtNumber(endpoints.length) })}
        />
      ) : (
        <StatCard
          label={t('webhooks.webhookStats.lastDelivery')}
          tone="amber"
          value={latest ? fmtRelative(latest.createdAt) : t('webhooks.webhookStats.none')}
          icon={ClockCounterClockwise}
          hint={latest && DELIVERY_STATE[latest.status].label}
        />
      )}
      <StatCard
        label={t('webhooks.webhookStats.deliveries')}
        tone="blue"
        value={fmtNumber(deliveries.length)}
        icon={PaperPlaneTilt}
        hint={latestHint}
      />
      <StatCard
        label={t('webhooks.webhookStats.deliveredRate')}
        tone="green"
        value={rate === null ? t('webhooks.webhookStats.none') : fmtPercent(rate)}
        icon={CheckCircle}
        hint={t('webhooks.webhookStats.nDelivered', { n: fmtNumber(delivered) })}
      />
      <StatCard
        label={t('webhooks.webhookStats.failed')}
        tone="red"
        value={<span className={failed ? 'text-error' : undefined}>{fmtNumber(failed)}</span>}
        icon={WarningOctagon}
        hint={
          retrying
            ? t('webhooks.webhookStats.nStillRetrying', { n: fmtNumber(retrying) })
            : t('webhooks.webhookStats.gaveUpAfterEveryTry')
        }
      />
    </div>
  );
}
