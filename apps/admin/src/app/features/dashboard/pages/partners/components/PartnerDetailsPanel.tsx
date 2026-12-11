import { useState } from 'react';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router';
import {
  ArchiveBox,
  ArrowClockwise,
  ArrowLeft,
  Buildings,
  CheckCircle,
  DotsThree,
  DotsThreeCircle,
  Warning,
  XCircle,
} from 'phosphor-react';
import type { PlatformOrganizationsDetailResponse } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';

import { Button } from '@octap/shared/components';
import { NotFoundTemplate } from '@/components/pages/NotFoundTemplate';
import { TabSwitch } from '@/components/shared/TabSwitch';
import { fmtNumber, lastPeriod, type Period } from '../../observability/domain';
import { useOrganizationSummary } from '../../observability/hooks';
import {
  usePartnerApplications,
  usePartnerChangeRequests,
  usePartnerOrganization,
} from '../usePartnerDetails';
import { PartnerActionsPanel } from './PartnerActionsPanel';
import { PartnerMembersTable } from './PartnerMembersTable';
import { PartnerOverview } from './PartnerOverview';
import { PartnerRequestsTab } from './PartnerRequestsTab';
import { dateFormat, t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

const HOUR = 60 * 60 * 1000;

/** The last 30 days up to the next whole hour, so a return visit reads the same figures again. */
const activityPeriod = () => lastPeriod(30 * 24 * HOUR, Math.ceil(Date.now() / HOUR) * HOUR);

const TYPE_LABELS: Record<string, string> = {
  get COMPANY() {
    return t('partners.partnerDetailsPanel.company');
  },
  get INDIVIDUAL_HOUSEHOLD() {
    return t('partners.partnerDetailsPanel.individualHousehold');
  },
};

/**
 * One partner: its tabs and actions in the left column, the banner and the chosen tab on the
 * right, each scrolling on its own. Stacked at phone width.
 */
export function PartnerDetailsPage() {
  const { id = '' } = useParams<{ id: string }>();
  const detailsQuery = usePartnerOrganization(id);
  const [period] = useState(activityPeriod);

  if (id && detailsQuery.isPending) {
    return (
      <div className="screen-wrapper flex flex-col place-center gap-4">
        <span className="loading loading-spinner" />
        {t('partners.partnerDetailsPanel.loadingPartnerDetails')}
      </div>
    );
  }

  if (!id || detailsQuery.isError) {
    return (
      <div className="screen-wrapper flex flex-col place-center gap-4">
        <Warning size={56} className="text-error" />
        <div className="text-center">
          <h1 className="text-lg font-bold">
            {t('partners.partnerDetailsPanel.couldNotLoadThisOrganization')}
          </h1>
          <p className="text-sm text-base-content/60">
            {t('partners.partnerDetailsPanel.organizationId')}{' '}
            {id || t('partners.partnerDetailsPanel.unknown')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button icon={ArrowLeft} className="btn-ghost" render={<Link to="/partners" />}>
            {t('partners.partnerDetailsPanel.backToPartners')}
          </Button>
          <Button
            icon={ArrowClockwise}
            className="btn-primary"
            disabled={!id}
            onClick={() => void detailsQuery.refetch()}
          >
            {t('partners.partnerDetailsPanel.retry')}
          </Button>
        </div>
      </div>
    );
  }

  const organization = detailsQuery.data!;

  return (
    <div className="screen-wrapper flex flex-col gap-3 lg:flex-row">
      <aside className="flex w-full shrink-0 flex-col gap-3 p-1 lg:sticky-panel lg:w-72">
        <PartnerTabs organizationId={organization.id} period={period} />
        <PartnerActionsPanel org={organization} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-3 p-1">
        <OrganizationBanner org={organization} />
        <Routes>
          <Route index element={<PartnerOverview org={organization} period={period} />} />
          <Route path="members" element={<PartnerMembersTable />} />
          <Route
            path="requests"
            element={<PartnerRequestsTab organizationId={organization.id} />}
          />
          <Route path="*" element={<NotFoundTemplate />} />
        </Routes>
      </div>
    </div>
  );
}

function CountBadge({ count, tone, label }: { count: number; tone?: string; label: string }) {
  return (
    <span className={cn('badge badge-sm tabular-nums', tone ?? 'badge-ghost')} aria-label={label}>
      {fmtNumber(count)}
    </span>
  );
}

/** The partner's tabs, with its members and the requests waiting for a decision. */
function PartnerTabs({ organizationId, period }: { organizationId: string; period: Period }) {
  const summary = useOrganizationSummary(organizationId, period);
  const changeRequests = usePartnerChangeRequests(organizationId);
  const applications = usePartnerApplications(organizationId);
  const members = summary.data?.engagement.enrolledMembers;
  const waiting =
    (changeRequests.data ?? []).filter((request) => request.status === 'PENDING').length +
    (applications.data ?? []).filter((request) => request.status === 'PENDING').length;
  const base = `/partners/${organizationId}`;

  return (
    <TabSwitch
      title={t('partners.partnerDetailsPanel.organization')}
      icon={Buildings}
      vertical
      tabs={[
        { to: base, label: t('partners.partnerDetailsPanel.overview'), end: true },
        {
          to: `${base}/members`,
          label: t('partners.partnerDetailsPanel.members'),
          badge: members !== undefined && (
            <CountBadge count={members} label={countOf(members, 'member')} />
          ),
        },
        {
          to: `${base}/requests`,
          label: t('partners.partnerDetailsPanel.requests'),
          badge: waiting > 0 && (
            <CountBadge
              count={waiting}
              tone="badge-warning"
              label={t('partners.partnerDetailsPanel.nWaiting', { n: waiting })}
            />
          ),
        },
      ]}
    />
  );
}

type PropsWithOrg<T = unknown> = { org: PlatformOrganizationsDetailResponse } & T;

function OrganizationBanner({ org }: PropsWithOrg) {
  const nav = useNavigate();
  const type = org.organizationType;
  const meta = [
    org.slug,
    type && (TYPE_LABELS[type] ?? type),
    t('partners.partnerDetailsPanel.joinedValue', {
      value: dateFormat({ day: 'numeric', month: 'short', year: 'numeric' }).format(
        new Date(org.createdAt),
      ),
    }),
    org.id.slice(0, 8),
  ].filter(Boolean);

  const CLSS = 'flex gap-4 bg-primary text-primary-content rounded-box items-center p-3';

  return (
    <div className={CLSS}>
      <Button className="btn-primary" onClick={() => nav('/partners')}>
        <ArrowLeft size="1.5em" />
        <div className="ml-4 flex-1 text-left">{t('partners.partnerDetailsPanel.back')}</div>
      </Button>

      <div className="min-w-0 flex-1">
        <div>{t('partners.partnerDetailsPanel.organizationDetails')}</div>
        <h1 className="text-xl font-bold">{org.name}</h1>
        <p className="truncate text-sm opacity-80">{meta.join(', ')}</p>
      </div>

      <StatusBadge status={org.status} />
    </div>
  );
}

const StatusBadge = (props: { status: string }) => {
  const status = props.status.toLowerCase();
  const text = status.split('_').join(' ');

  let color = 'badge-primary',
    Icon = DotsThree;

  switch (status) {
    case 'active': {
      color = 'badge-success';
      Icon = CheckCircle;
      break;
    }
    case 'rejected': {
      color = 'badge-error';
      Icon = XCircle;
      break;
    }
    case 'pending_approval': {
      color = 'badge-warning';
      Icon = DotsThreeCircle;
      break;
    }
    case 'archived': {
      color = '';
      Icon = ArchiveBox;
    }
  }

  return (
    <div className={cn('badge badge-soft py-4 rounded-field uppercase font-bold', color)}>
      <div className="flex-1 min-w-36">{text}</div>
      <Icon size="1.5em" weight="fill" />
    </div>
  );
};
