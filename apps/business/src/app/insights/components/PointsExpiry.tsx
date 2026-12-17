import { useState } from 'react';
import { Hourglass } from 'phosphor-react';
import { SeriesChart } from '@octap/shared/components/charts';
import { Segmented } from '@/components/shared/Controls';
import { Card, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { AnimatedNumber } from '@/components/shared/AnimatedNumber';
import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import { t } from '@octap/shared/i18n';
import { expiryBars, type ExpiryBucket } from '../domain/pointsExpiry';
import { usePointsExpiry } from '../hooks/usePointsExpiry';

function ExpiryFigure({
  label,
  children,
  note,
  explanation,
  warning,
}: {
  label: string;
  children: React.ReactNode;
  note?: string;
  explanation: string;
  warning?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs opacity-70">{label}</dt>
      <dd
        className={cn('text-lg font-semibold tracking-tight tabular-nums', {
          'text-warning': warning,
        })}
      >
        {children}
      </dd>
      {note && <dd className="text-xs tabular-nums opacity-70">{note}</dd>}
      <dd className="mt-1 text-xs leading-relaxed opacity-55">{explanation}</dd>
    </div>
  );
}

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
          <ExpiryFigure
            label={t('insights.pointsExpiry.held')}
            explanation={t('insights.pointsExpiry.heldExplanation')}
          >
            <AnimatedNumber value={data.held} />
          </ExpiryFigure>
        </dl>
        <p className="mt-4 text-sm opacity-70">{t('insights.pointsExpiry.neverExpires')}</p>
      </Card>
    );

  const { data: bars, today } = expiryBars(data);
  return (
    <Card title={title}>
      <p className="-mt-2 mb-6 text-sm opacity-60">{t('insights.pointsExpiry.question')}</p>
      <dl className="mb-6 grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-4">
        <ExpiryFigure
          label={t('insights.pointsExpiry.held')}
          explanation={t('insights.pointsExpiry.heldExplanation')}
        >
          <AnimatedNumber value={data.held} />
        </ExpiryFigure>
        <ExpiryFigure
          label={t('insights.pointsExpiry.expiredUnused')}
          explanation={t('insights.pointsExpiry.expiredUnusedExplanation')}
          warning={data.expiredUnused > 0}
        >
          <AnimatedNumber value={data.expiredUnused} />
        </ExpiryFigure>
        <ExpiryFigure
          label={t('insights.pointsExpiry.expiringIn30Days')}
          note={t('insights.pointsExpiry.ofThemIn7Days', {
            value: fmtNumber(data.expiringIn7Days),
          })}
          explanation={t('insights.pointsExpiry.expiringExplanation')}
          warning={data.expiringIn7Days > 0}
        >
          <AnimatedNumber value={data.expiringIn30Days} />
        </ExpiryFigure>
        <ExpiryFigure
          label={t('insights.pointsExpiry.unusedAtExpiry')}
          explanation={t('insights.pointsExpiry.unusedAtExpiryExplanation')}
        >
          {data.unusedAtExpiryPercent === null ? '-' : `${data.unusedAtExpiryPercent}%`}
        </ExpiryFigure>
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
