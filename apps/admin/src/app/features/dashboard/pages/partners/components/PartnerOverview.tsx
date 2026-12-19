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
import { t } from '@octap/shared/i18n';

type Organization = PlatformOrganizationsDetailResponse;

const GAUGE_LABELS: Record<LimitKey, string> = {
  get transactionsMonthly() {
    return t('partners.partnerOverview.transactions');
  },
  get members() {
    return t('partners.partnerOverview.members');
  },
  get apiKeys() {
    return t('partners.partnerOverview.apiKeys');
  },
  get teamMembers() {
    return t('partners.partnerOverview.teamSeats');
  },
  get assistantTokensMonthly() {
    return t('partners.partnerOverview.aiTokens');
  },
};

const TYPE_LABELS: Record<string, string> = {
  get COMPANY() {
    return t('partners.partnerOverview.company');
  },
  get INDIVIDUAL_HOUSEHOLD() {
    return t('partners.partnerOverview.individualHousehold');
  },
};

/** The partner at a glance: its program and budget, license, legal identity and last month. */
export function PartnerOverview({ org, period }: { org: Organization; period: Period }) {
  return (
    <div className="grid gap-3 xl:grid-cols-2">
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
      title={
        current
          ? t('partners.partnerOverview.planLicense', { plan: current.planName })
          : t('partners.partnerOverview.license')
      }
      badges={current && <LicenseStateBadge state={current.state} />}
      subtitle={
        current
          ? t('partners.partnerOverview.valueEndsEndsatDaysleftDaysLeft', {
              value: SOURCE_LABELS[current.source],
              endsAt: fmtDay(current.endsAt),
              daysLeft: fmtNumber(current.daysLeft),
            })
          : license.data && t('partners.partnerOverview.noLicenseTheOrganizationIsNever')
      }
      aside={
        <span className="flex gap-1">
          <Link
            className="btn btn-ghost btn-sm"
            to={`/billing/licenses/${encodeURIComponent(organizationId)}`}
          >
            {t('partners.partnerOverview.openInBilling')}
          </Link>
          <Button className="btn-ghost btn-sm" onClick={() => setShowHistory(true)}>
            <ClockCounterClockwise size={16} aria-hidden className="mr-1" />
            {t('partners.partnerOverview.history')}
            <span className="badge badge-ghost badge-xs ml-1">
              {t('partners.partnerOverview.logged')}
            </span>
          </Button>
        </span>
      }
    >
      {license.error ? (
        <div role="alert" className="alert alert-error alert-soft text-sm">
          {t('partners.partnerOverview.couldntLoadTheLicense')}
          <Button className="btn-sm" onClick={() => void license.refetch()}>
            {t('partners.partnerOverview.retry')}
          </Button>
        </div>
      ) : !license.data ? (
        <span
          className="loading loading-spinner mx-auto my-6"
          aria-label={t('partners.partnerOverview.loading')}
        />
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
            <ul
              className="flex flex-wrap gap-1.5"
              aria-label={t('partners.partnerOverview.entitlements')}
            >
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
        title={t('partners.partnerOverview.licenseHistory')}
        description={t('partners.partnerOverview.everyLicenseWithEachLicenseMonth')}
        footer={
          <Button className="btn-ghost" onClick={() => setShowHistory(false)}>
            {t('partners.partnerOverview.close')}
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
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="shrink-0 text-sm text-base-content/60">{label}</dt>
      <dd
        className={cn('min-w-0 text-right break-words', {
          'font-mono text-sm': mono && value,
          'font-semibold': !mono && value,
          'text-base-content/50': !value,
        })}
      >
        {value || t('partners.partnerOverview.notProvided')}
      </dd>
    </div>
  );
}

function IdentityCard({ org }: { org: Organization }) {
  const type = org.organizationType;
  return (
    <OverviewCard
      title={t('partners.partnerOverview.legalIdentity')}
      subtitle={
        org.verificationStatus === 'VERIFIED'
          ? t('partners.partnerOverview.asVerifiedWhenTheOrganizationWas')
          : undefined
      }
    >
      <dl className="flex flex-col divide-y divide-base-300">
        <IdentityRow
          label={t('partners.partnerOverview.entityType')}
          value={type && (TYPE_LABELS[type] ?? type)}
        />
        <IdentityRow label={t('partners.partnerOverview.legalName')} value={org.legalName} />
        <IdentityRow label={t('partners.partnerOverview.taxId')} value={org.taxId} mono />
        <IdentityRow
          label={t('partners.partnerOverview.representative')}
          value={org.representativeName}
        />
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
      title={t('partners.partnerOverview.s30DayActivity')}
      aside={<span className="text-sm text-base-content/60">{fmtPeriod(period)}</span>}
    >
      {summary.error ? (
        <div role="alert" className="alert alert-error alert-soft text-sm">
          {t('partners.partnerOverview.couldntLoadTheActivity')}
          <Button className="btn-sm" onClick={() => void summary.refetch()}>
            {t('partners.partnerOverview.retry')}
          </Button>
        </div>
      ) : !data ? (
        <span
          className="loading loading-spinner mx-auto my-6"
          aria-label={t('partners.partnerOverview.loading')}
        />
      ) : (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
          <OverviewFigure
            label={t('partners.partnerOverview.pointsEarned')}
            value={fmtNumber(data.circulation.earned)}
          />
          <OverviewFigure
            label={t('partners.partnerOverview.pointsRedeemed')}
            value={fmtNumber(data.circulation.redeemed)}
            note={
              <span className={cn(data.circulation.net > 0 && 'text-success')}>
                {t('partners.partnerOverview.netNet', {
                  net: sign(data.circulation.net),
                })}
              </span>
            }
          />
          <OverviewFigure
            label={t('partners.partnerOverview.activeMembers')}
            value={fmtNumber(data.engagement.activeMembers)}
            note={t('partners.partnerOverview.ofEnrolled', {
              n: fmtNumber(data.engagement.enrolledMembers),
              share: activeShare === null || activeShare === undefined ? '' : ` (${activeShare}%)`,
            })}
          />
          <OverviewFigure
            label={t('partners.partnerOverview.vouchersClaimed')}
            value={fmtNumber(data.vouchers.claimed)}
            note={t('partners.partnerOverview.nRedeemed', { n: fmtNumber(data.vouchers.redeemed) })}
          />
        </dl>
      )}
    </OverviewCard>
  );
}
