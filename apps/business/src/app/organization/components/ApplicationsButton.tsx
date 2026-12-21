import { useState } from 'react';
import { Link } from 'react-router';
import { Popover } from '@base-ui/react/popover';
import { FileText } from 'phosphor-react';
import type { ConsoleOrganizationsApplicationsResponse } from '@octap/internal-sdk';
import { agoLabel, NotificationsEmpty, useNow } from '@octap/shared/notifications';
import { t } from '@octap/shared/i18n';
import { cn } from '@/utils/cn';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useOrganizationRequests } from '../hooks/useOrganizationRequests';
import { applicationPath } from '../utils';

type Application = ConsoleOrganizationsApplicationsResponse[number];

const STATUS_BADGE: Record<Application['status'], string> = {
  PENDING: 'badge-warning',
  APPROVED: 'badge-success',
  REJECTED: 'badge-error',
  CANCELLED: 'badge-neutral',
};

/**
 * "Đơn đăng ký", before "New organization" on the organization list: every application the account
 * sent, newest first, with its status and how many still wait. One still waiting opens on its
 * verification, any other on its result page (`/applications/:id`).
 */
export function ApplicationsButton() {
  const requests = useOrganizationRequests();
  const [open, setOpen] = useState(false);
  const waiting = (requests.data ?? []).filter((item) => item.status === 'PENDING').length;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="btn btn-outline btn-sm">
        <FileText size={16} aria-hidden />
        {t('organization.accountNotifications.applications')}
        {waiting > 0 && <span className="badge badge-warning badge-xs">{waiting}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-40">
          <Popover.Popup className="flex max-h-[min(32rem,calc(100dvh-8rem))] w-[min(26rem,calc(100vw-1rem))] origin-(--transform-origin) flex-col overflow-hidden rounded-box border border-base-300 bg-base-100 shadow-xl outline-none transition-[scale,opacity] duration-(--motion-fast) ease-enter data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Popover.Title className="border-b border-base-300 px-5 py-3 text-base font-bold">
              {t('organization.accountNotifications.applications')}
            </Popover.Title>
            <Applications onOpen={() => setOpen(false)} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Applications({ onOpen }: { onOpen: () => void }) {
  const requests = useOrganizationRequests();
  const now = useNow();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      {requests.isPending ? (
        <Loader block />
      ) : requests.isError ? (
        <ErrorState error={requests.error} onRetry={() => void requests.refetch()} />
      ) : requests.data.length ? (
        <ul className="divide-y divide-base-300">
          {requests.data.map((item) => (
            <ApplicationRow key={item.id} item={item} now={now} onOpen={onOpen} />
          ))}
        </ul>
      ) : (
        <NotificationsEmpty>
          {t('organization.accountNotifications.noApplications')}
        </NotificationsEmpty>
      )}
    </div>
  );
}

function ApplicationRow({
  item,
  now,
  onOpen,
}: {
  item: Application;
  now: number;
  onOpen: () => void;
}) {
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{item.name}</span>
        <span className="mt-0.5 block text-xs opacity-60">
          {t('organization.accountNotifications.sentAgo', { ago: agoLabel(item.createdAt, now) })}
        </span>
        {item.status === 'PENDING' && (
          <span className="mt-0.5 block text-xs opacity-70">
            {item.verificationStatus === 'NOT_VERIFIED'
              ? t('organization.organizationPicker.verifyItToStartUsingIt')
              : t('organization.verificationPage.waitingForOctap')}
          </span>
        )}
      </span>
      <span className={cn('badge badge-sm badge-soft shrink-0', STATUS_BADGE[item.status])}>
        {t(`organization.accountNotifications.status.${item.status}`)}
      </span>
    </>
  );
  // A waiting one opens its verification; a decided or withdrawn one, its result page.
  return (
    <li>
      <Link
        to={item.status === 'PENDING' ? `/verify/${item.organizationId}` : applicationPath(item.id)}
        onClick={onOpen}
        className="flex items-start gap-3 px-5 py-3 hover:bg-base-200"
      >
        {body}
      </Link>
    </li>
  );
}
