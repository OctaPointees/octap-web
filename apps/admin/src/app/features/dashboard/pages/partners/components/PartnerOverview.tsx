import { Link } from 'react-router';
import { useState } from 'react';
import { ClockCounterClockwise } from 'phosphor-react';
import type { PlatformOrganizationsDetailResponse } from '@octap/internal-sdk';
import { Button, Modal } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';

import { LicenseStateBadge, UsageGauge } from '../../billing/components/Bits';
import {
  FEATURE_LABELS,
  FEATURES,
  fmtDay,
  LIMIT_KEYS,
  percentOf,
  SOURCE_LABELS,
  type LimitKey,
} from '../../billing/domain';
import { useOrganizationLicense } from '../../billing/hooks';
import { History } from '../../billing/licenses/LicenseDetailPage';
import { fmtNumber, fmtPeriod, share, type Period } from '../../observability/domain';
import { useOrganizationSummary } from '../../observability/hooks';
import { OverviewCard, OverviewFigure } from './OverviewCard';
import { PartnerProgramPanel } from './PartnerProgramPanel';

type Organization = PlatformOrganizationsDetailResponse;

const GAUGE_LABELS: Record<LimitKey, string> = {
  transactionsMonthly: 'Transactions',
  members: 'Members',
  apiKeys: 'API keys',
  teamMembers: 'Team seats',
};

const TYPE_LABELS: Record<string, string> = {
  COMPANY: 'Company',
  INDIVIDUAL_HOUSEHOLD: 'Individual household',
};

/** The partner at a glance: its program and budget, license, legal identity and last month. */
export function PartnerOverview({ org, period }: { org: Organization; period: Period }) {
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <PartnerProgramPanel org={org} />
      <LicenseCard organizationId={org.id} />
      <IdentityCard org={org} />
      <ActivityCard organizationId={org.id} period={period} />
    </div>
  );
}

function LicenseCard({ organizationId }: { organizationId: string }) {
  const license = useOrganizationLicense(organizationId);
  const [showHistory, setShowHistory] = useState(false);
  const current = license.data?.license ?? null;
  const usage = license.data?.usage ?? null;
  const included = new Set(current?.entitlements.features ?? []);

  return (
    <OverviewCard
      title={current ? `${current.planName} license` : 'License'}
      badges={current && <LicenseStateBadge state={current.state} />}
      subtitle={
        current
          ? `${SOURCE_LABELS[current.source]} · ends ${fmtDay(current.endsAt)} (${fmtNumber(current.daysLeft)} days left)`
          : license.data && 'No license: the organization is never limited until it has one.'
      }
      aside={
        <span className="flex gap-1">
          <Link
            className="btn btn-ghost btn-sm"
            to={`/billing/licenses/${encodeURIComponent(organizationId)}`}
          >
            Open in Billing
          </Link>
          <Button className="btn-ghost btn-sm" onClick={() => setShowHistory(true)}>
            <ClockCounterClockwise size={16} aria-hidden className="mr-1" />
            History
            <span className="badge badge-ghost badge-xs ml-1">Logged</span>
          </Button>
        </span>
      }
    >
      {license.error ? (
        <div role="alert" className="alert alert-error alert-soft text-sm">
          Couldn&apos;t load the license.
          <Button className="btn-sm" onClick={() => void license.refetch()}>
            Retry
          </Button>
        </div>
      ) : !license.data ? (
        <span className="loading loading-spinner mx-auto my-6" aria-label="Loading" />
      ) : (
        current && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {LIMIT_KEYS.map((key) => {
                const allowed = current.entitlements.limits[key];
                const used = usage?.[key] ?? 0;
                return (
                  <UsageGauge
                    key={key}
                    label={GAUGE_LABELS[key]}
                    cap={key === 'transactionsMonthly' ? 110 : 100}
                    usage={{ used, allowed, percent: percentOf(used, allowed) }}
                  />
                );
              })}
            </div>
            <ul className="flex flex-wrap gap-1.5" aria-label="Entitlements">
              {FEATURES.map((feature) => (
                <li
                  key={feature}
                  className={cn(
                    'badge badge-sm',
                    included.has(feature) ? 'badge-success badge-soft' : 'badge-ghost opacity-50',
                  )}
                >
                  {FEATURE_LABELS[feature]}
                </li>
              ))}
            </ul>
          </>
        )
      )}

      <Modal
        open={showHistory}
        onOpenChange={setShowHistory}
        size="lg"
        className="xl:w-2xl xl:max-w-2xl"
        title="License history"
        description="Every license, with each license month. Opening it is recorded in the organization's audit log."
        footer={
          <Button className="btn-ghost" onClick={() => setShowHistory(false)}>
            Close
          </Button>
        }
      >
        {showHistory && <History organizationId={organizationId} />}
      </Modal>
    </OverviewCard>
  );
}

function IdentityRow({
  label,
  value,
  mono,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-sm text-base-content/60">{label}</dt>
      <dd
        className={cn('min-w-0 text-right break-words', {
          'font-mono text-sm': mono && value,
          'font-semibold': !mono && value,
          'text-base-content/50': !value,
        })}
      >
        {value || 'Not provided'}
      </dd>
    </div>
  );
}

function IdentityCard({ org }: { org: Organization }) {
  const type = org.organizationType;
  return (
    <OverviewCard title="Legal identity" subtitle="As verified when the organization was approved.">
      <dl className="flex flex-col divide-y divide-base-300">
        <IdentityRow label="Entity type" value={type && (TYPE_LABELS[type] ?? type)} />
        <IdentityRow label="Legal name" value={org.legalName} />
        <IdentityRow label="Tax ID" value={org.taxId} mono />
        <IdentityRow label="Representative" value={org.representativeName} />
      </dl>
    </OverviewCard>
  );
}

function ActivityCard({ organizationId, period }: { organizationId: string; period: Period }) {
  const summary = useOrganizationSummary(organizationId, period);
  const data = summary.data;
  const sign = (n: number) => `${n > 0 ? '+' : ''}${fmtNumber(n)}`;
  const activeShare = data && share(data.engagement.activeMembers, data.engagement.enrolledMembers);

  return (
    <OverviewCard
      title="30-day activity"
      aside={<span className="text-sm text-base-content/60">{fmtPeriod(period)}</span>}
    >
      {summary.error ? (
        <div role="alert" className="alert alert-error alert-soft text-sm">
          Couldn&apos;t load the activity.
          <Button className="btn-sm" onClick={() => void summary.refetch()}>
            Retry
          </Button>
        </div>
      ) : !data ? (
        <span className="loading loading-spinner mx-auto my-6" aria-label="Loading" />
      ) : (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
          <OverviewFigure label="Points earned" value={fmtNumber(data.circulation.earned)} />
          <OverviewFigure
            label="Points redeemed"
            value={fmtNumber(data.circulation.redeemed)}
            note={
              <span className={cn(data.circulation.net > 0 && 'text-success')}>
                Net {sign(data.circulation.net)}
              </span>
            }
          />
          <OverviewFigure
            label="Active members"
            value={fmtNumber(data.engagement.activeMembers)}
            note={`of ${fmtNumber(data.engagement.enrolledMembers)} enrolled${activeShare === null || activeShare === undefined ? '' : ` (${activeShare}%)`}`}
          />
          <OverviewFigure
            label="Vouchers claimed"
            value={fmtNumber(data.vouchers.claimed)}
            note={`${fmtNumber(data.vouchers.redeemed)} redeemed`}
          />
        </dl>
      )}
    </OverviewCard>
  );
}
