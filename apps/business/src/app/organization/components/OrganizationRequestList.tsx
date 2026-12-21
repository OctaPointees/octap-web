import { Menu } from '@base-ui/react/menu';
import { formatDistanceToNow } from 'date-fns';
import {
  ArrowSquareOut,
  Buildings,
  Copy,
  DotsThreeCircle,
  FileText,
  IdentificationCard,
  PencilSimple,
  Prohibit,
} from 'phosphor-react';
import { useEffect, useState } from 'react';
import { cn } from '@/utils/cn';
import { useAuth } from '@octap/shared/authentication';
import { Link, useNavigate } from 'react-router';
import { applicationPath, dashboardPath, editApplicationPath } from '../utils';
import { useOrganizationRequests } from '../hooks/useOrganizationRequests';
import { WithdrawApplicationDialog } from './ApplicationActions';
import type { ConsoleOrganizationsApplicationsResponse } from '@octap/internal-sdk';
import { fmtDateTime } from '@/utils/format';
import { dateFnsLocale, t } from '@octap/shared/i18n';

type OrganizationApplication = ConsoleOrganizationsApplicationsResponse[number];

const STATUS: Record<OrganizationApplication['status'], { label: string; badge: string }> = {
  // Created, but not usable until its eKYC check passes (or OctaP approves it).
  PENDING: {
    get label() {
      return t('organization.organizationRequestList.notVerifiedYet');
    },

    badge: 'badge-warning',
  },
  APPROVED: {
    get label() {
      return t('organization.organizationRequestList.approved');
    },

    badge: 'badge-success',
  },
  REJECTED: {
    get label() {
      return t('organization.organizationRequestList.rejected');
    },

    badge: 'badge-error',
  },
  CANCELLED: {
    get label() {
      return t('organization.organizationRequestList.cancelled');
    },

    badge: 'badge-neutral',
  },
};
const VERIFICATION: Record<OrganizationApplication['verificationStatus'], () => string> = {
  NOT_VERIFIED: () => t('organization.organizationRequestList.identityNotVerified'),
  IN_REVIEW: () => t('organization.organizationRequestList.identityInReview'),
  VERIFIED: () => t('organization.organizationRequestList.identityVerified'),
  REJECTED: () => t('organization.organizationRequestList.identityNotAccepted'),
};
const menuItem =
  'flex cursor-pointer items-center gap-2.5 rounded-field px-3 py-2 text-sm outline-none data-highlighted:bg-base-200';

/**
 * Your organization requests as compact rows, newest first (Core already sorts them). Nothing at all
 * while they load or when there are none, so a first organization's form stands alone.
 */
export function OrganizationRequestList() {
  const requests = useOrganizationRequests();
  const items = requests.data ?? [];
  if (requests.isPending || (requests.isSuccess && items.length === 0)) return null;

  return (
    <section
      aria-labelledby="organization-requests"
      // Beside the form on xl, a divider on its left; stacked below it, a divider on top.
      className="flex min-w-0 flex-col gap-3 border-t border-base-300 pt-8 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-8"
    >
      <h2 id="organization-requests" className="flex items-center gap-2 font-semibold">
        {t('organization.organizationRequestList.yourRequests')}
        {items.length > 0 && <span className="badge badge-ghost badge-sm">{items.length}</span>}
      </h2>

      {requests.isError ? (
        <div role="alert" className="flex flex-col items-start gap-2 text-sm">
          <p className="opacity-80">
            {t('organization.organizationRequestList.yourRequestsCouldNotBeLoaded')}
          </p>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => void requests.refetch()}
          >
            {t('organization.organizationRequestList.tryAgain')}
          </button>
        </div>
      ) : (
        <ul
          aria-label={t('organization.organizationRequestList.organizationRequests')}
          className="flex flex-col gap-2"
        >
          {items.map((request) => (
            <li key={request.id}>
              <RequestRow request={request} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** One request: building mark, name and status, how long ago, and a menu. */
function RequestRow({ request }: { request: OrganizationApplication }) {
  const { identity } = useAuth();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [withdrawing, setWithdrawing] = useState<OrganizationApplication | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const status = STATUS[request.status] ?? STATUS.PENDING;
  const parsed = request.createdAt ? new Date(request.createdAt) : null;
  const created = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
  // Approved requests you are a member of can be opened from here.
  const membership = identity?.organizations.find(
    (org) => org.organizationId === request.organizationId,
  );

  return (
    <article className="flex items-center gap-3 rounded-box border border-base-300 bg-base-100 p-3">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-field border border-base-300 bg-base-200/60"
      >
        <Buildings size={20} className="opacity-70" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate text-sm font-medium" title={request.name}>
            {request.name}
          </h3>
          <span
            className={cn('badge badge-soft badge-xs shrink-0', status.badge)}
            title={
              request.reason
                ? t('organization.organizationRequestList.reasonReason', {
                    reason: request.reason,
                  })
                : undefined
            }
          >
            {status.label}
          </span>
        </div>
        <p className="truncate text-xs opacity-65">
          {copied ? (
            <span role="status" className="text-success">
              {t('organization.organizationRequestList.idCopied')}
            </span>
          ) : created ? (
            <time dateTime={request.createdAt} title={fmtDateTime(request.createdAt)}>
              {t('organization.organizationRequestList.requestedCreated', {
                created: formatDistanceToNow(created, { addSuffix: true, locale: dateFnsLocale() }),
              })}
            </time>
          ) : (
            t('organization.organizationRequestList.requested')
          )}
          {request.status === 'PENDING' && ` · ${VERIFICATION[request.verificationStatus]()}`}
        </p>
        {request.status === 'PENDING' && request.verificationStatus === 'NOT_VERIFIED' && (
          <Link
            to={`/verify/${request.organizationId}`}
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            <IdentificationCard size={14} />{' '}
            {t('organization.organizationRequestList.verifyToStartUsingIt')}
          </Link>
        )}
      </div>

      {request.organizationId && (
        <Menu.Root>
          <Menu.Trigger
            aria-label={t('organization.organizationRequestList.moreActionsForName', {
              name: request.name,
            })}
            className="flex size-8 shrink-0 items-center justify-center rounded-full opacity-70 outline-none hover:bg-base-200 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-primary data-popup-open:bg-base-200 data-popup-open:opacity-100"
          >
            <DotsThreeCircle size={22} />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={4} align="end" className="z-50">
              <Menu.Popup className="min-w-52 max-w-72 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg outline-none">
                {request.reason && (
                  <p className="px-3 pt-2 pb-1 text-xs opacity-70">
                    {t('organization.organizationRequestList.reasonReason', {
                      reason: request.reason,
                    })}
                  </p>
                )}
                {membership && (
                  <Menu.Item
                    className={menuItem}
                    onClick={() => membership && navigate(dashboardPath(membership))}
                  >
                    <ArrowSquareOut size={16} className="opacity-70" />{' '}
                    {t('organization.organizationRequestList.openOrganization')}
                  </Menu.Item>
                )}
                {request.status !== 'PENDING' && (
                  <Menu.Item
                    className={menuItem}
                    onClick={() => navigate(applicationPath(request.id))}
                  >
                    <FileText size={16} className="opacity-70" />{' '}
                    {t('organization.applicationResult.viewResult')}
                  </Menu.Item>
                )}
                {request.status === 'PENDING' && (
                  <Menu.Item
                    className={menuItem}
                    onClick={() => navigate(`/verify/${request.organizationId}`)}
                  >
                    <IdentificationCard size={16} className="opacity-70" />{' '}
                    {t('organization.organizationRequestList.identityVerification')}
                  </Menu.Item>
                )}
                {request.editable && (
                  <Menu.Item
                    className={menuItem}
                    onClick={() => navigate(editApplicationPath(request.id))}
                  >
                    <PencilSimple size={16} className="opacity-70" />{' '}
                    {t('organization.applicationActions.edit')}
                  </Menu.Item>
                )}
                {request.status === 'PENDING' && (
                  <Menu.Item
                    className={cn(menuItem, 'text-error')}
                    onClick={() => setWithdrawing(request)}
                  >
                    <Prohibit size={16} className="opacity-70" />{' '}
                    {t('organization.applicationActions.withdraw')}
                  </Menu.Item>
                )}
                <Menu.Item
                  className={menuItem}
                  onClick={() =>
                    void navigator.clipboard
                      ?.writeText(request.organizationId)
                      .then(() => setCopied(true))
                      .catch(() => {})
                  }
                >
                  <Copy size={16} className="opacity-70" />{' '}
                  {t('organization.organizationRequestList.copyOrganizationId')}
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )}
      <WithdrawApplicationDialog application={withdrawing} onClose={() => setWithdrawing(null)} />
    </article>
  );
}
