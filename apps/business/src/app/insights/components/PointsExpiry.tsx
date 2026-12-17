import { useState } from 'react';
import { Hourglass } from 'phosphor-react';
import { SeriesChart } from '@octap/shared/components/charts';
import { Segmented } from '@/components/shared/Controls';
import { Card, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtNumber } from '@/utils/format';
import { t } from '@octap/shared/i18n';
import { expiryBars, type ExpiryBucket } from '../domain/pointsExpiry';
import { usePointsExpiry } from '../hooks/usePointsExpiry';
import { Figure } from './Figure';

/**
 * Insights' "Points expiry": what customers hold, what they lost to expiry, what expires soon, and
 * a chart of it by day, week or month with a Today line, past bars expired, future bars expiring.
 * A program whose points never expire shows only what customers hold.
 */
export function PointsExpirySection() {
  const [bucket, setBucket] = useState<ExpiryBucket>('DAY');
  const [now] = useState(() => Date.now());
  const report = usePointsExpiry(bucket, now);
  const title = (
    <span className="flex items-center gap-2">
      <Hourglass size={18} aria-hidden />
      {t('insights.pointsExpiry.title')}
    </span>
  );

  if (report.isError)
    return (
      <Card title={title}>
        <ErrorState error={report.error} onRetry={() => void report.refetch()} />
      </Card>
    );
  if (!report.data)
    return (
      <Card title={title}>
        <Loader label={t('insights.pointsExpiry.loading')} block className="min-h-48" />
      </Card>
    );

  const data = report.data;
  if (!data.expires)
    return (
      <Card title={title}>
        <dl className="grid gap-6 sm:grid-cols-2">
          <Figure
            label={t('insights.pointsExpiry.held')}
            value={data.held}
            explanation={t('insights.pointsExpiry.heldExplanation')}
          />
        </dl>
        <p className="mt-4 text-sm opacity-70">{t('insights.pointsExpiry.neverExpires')}</p>
      </Card>
    );

  const { data: bars, today } = expiryBars(data);
  return (
    <Card title={title}>
      <p className="-mt-2 mb-6 text-sm opacity-60">{t('insights.pointsExpiry.question')}</p>
      <dl className="mb-6 grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-4">
        <Figure
          label={t('insights.pointsExpiry.held')}
          value={data.held}
          explanation={t('insights.pointsExpiry.heldExplanation')}
        />
        <Figure
          label={t('insights.pointsExpiry.expiredUnused')}
          value={data.expiredUnused}
          explanation={t('insights.pointsExpiry.expiredUnusedExplanation')}
          tone={data.expiredUnused > 0 ? 'warning' : undefined}
        />
        <Figure
          label={t('insights.pointsExpiry.expiringIn30Days')}
          value={data.expiringIn30Days}
          note={t('insights.pointsExpiry.ofThemIn7Days', {
            value: fmtNumber(data.expiringIn7Days),
          })}
          explanation={t('insights.pointsExpiry.expiringExplanation')}
          tone={data.expiringIn7Days > 0 ? 'warning' : undefined}
        />
        <Figure
          label={t('insights.pointsExpiry.unusedAtExpiry')}
          value={data.unusedAtExpiryPercent}
          suffix="%"
          explanation={t('insights.pointsExpiry.unusedAtExpiryExplanation')}
        />
      </dl>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs opacity-60">
          {t('insights.pointsExpiry.chartNote', { timeZone: data.timeZone })}
        </p>
        <Segmented
          value={bucket}
          onValueChange={(value) => setBucket(value as ExpiryBucket)}
          options={[
            { value: 'DAY', label: t('insights.pointsExpiry.byDay') },
            { value: 'WEEK', label: t('insights.pointsExpiry.byWeek') },
            { value: 'MONTH', label: t('insights.pointsExpiry.byMonth') },
          ]}
        />
      </div>
      <SeriesChart
        data={bars}
        label={t('insights.pointsExpiry.chartLabel')}
        series={[
          { name: t('insights.pointsExpiry.expired'), type: 'bar', slot: 2 },
          { name: t('insights.pointsExpiry.expiring'), type: 'bar', slot: 1 },
        ]}
        marker={today ? { at: today, name: t('insights.pointsExpiry.today') } : undefined}
        height={240}
        loading={report.isPlaceholderData}
        emptyMessage={t('insights.pointsExpiry.nothingExpires')}
      />
    </Card>
  );
}
