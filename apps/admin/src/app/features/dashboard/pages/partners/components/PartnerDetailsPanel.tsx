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
  PauseCircle,
  Warning,
  type Icon,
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
import { PartnerMemberDetail } from './PartnerMemberDetail';
import { PartnerApiKeysTab } from './PartnerApiKeysTab';
import { PartnerOverview } from './PartnerOverview';
import { PartnerRequestsTab } from './PartnerRequestsTab';
import { PartnerLegalTab } from './PartnerLegalTab';
import { PartnerTraceTab } from './PartnerTraceTab';
import { PartnerDisputesTab } from './PartnerDisputesTab';
import { dateFormat, t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';
import { ORGANIZATION_STATUS_BADGES, ORGANIZATION_TYPE_LABELS, type Tone } from '../types';

const HOUR = 60 * 60 * 1000;

/** The last 30 days up to the next whole hour, so a return visit reads the same figures again. */
const activityPeriod = () => lastPeriod(30 * 24 * HOUR, Math.ceil(Date.now() / HOUR) * HOUR);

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
          <Route
            path="members"
            element={<PartnerMembersTable organizationId={organization.id} />}
          />
          <Route
            path="members/:memberId"
            element={<PartnerMemberDetail organizationId={organization.id} />}
          />
          <Route path="api-keys" element={<PartnerApiKeysTab organizationId={organization.id} />} />
          <Route
            path="requests"
            element={<PartnerRequestsTab organizationId={organization.id} />}
          />
          <Route path="legal" element={<PartnerLegalTab organizationId={organization.id} />} />
          <Route
            path="disputes"
            element={<PartnerDisputesTab organizationId={organization.id} />}
          />
          <Route path="trace" element={<PartnerTraceTab organizationId={organization.id} />} />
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

/**
 * The partner's tabs: overview, members, legal, disputes, Trace, API keys, and the requests waiting
 * for a decision.
 */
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
        { to: `${base}/legal`, label: t('partners.partnerDetailsPanel.legal') },
        { to: `${base}/disputes`, label: t('partners.partnerDetailsPanel.disputes') },
        { to: `${base}/trace`, label: t('partners.partnerDetailsPanel.trace') },
        { to: `${base}/api-keys`, label: t('partners.partnerDetailsPanel.apiKeys') },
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
    type && (ORGANIZATION_TYPE_LABELS[type] ?? type),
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

/** The banner's badge colour for each tone of the list's status badges. */
const BANNER_TONES: Record<Tone, string> = {
  success: 'badge-success',
  info: 'badge-info',
  warning: 'badge-warning',
  error: 'badge-error',
  neutral: '',
};

const STATUS_ICONS: Record<string, Icon> = {
  ACTIVE: CheckCircle,
  PENDING_APPROVAL: DotsThreeCircle,
  SUSPENDED: PauseCircle,
  ARCHIVED: ArchiveBox,
};

const StatusBadge = ({ status }: { status: string }) => {
  const badge = ORGANIZATION_STATUS_BADGES[status] ?? { label: status, tone: 'neutral' as const };
  const StatusIcon = STATUS_ICONS[status] ?? DotsThree;

  return (
    <div
      className={cn(
        'badge badge-soft py-4 rounded-field uppercase font-bold',
        BANNER_TONES[badge.tone],
      )}
    >
      <div className="flex-1 min-w-36">{badge.label}</div>
      <StatusIcon size="1.5em" weight="fill" />
    </div>
  );
};
