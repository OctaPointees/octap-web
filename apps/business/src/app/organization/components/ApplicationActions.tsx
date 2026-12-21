import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { PencilSimple, Prohibit } from 'phosphor-react';
import { ConfirmDialog, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { useWithdrawApplication, type OwnApplication } from '../hooks/useOrganizationRequests';
import { editApplicationPath } from '../utils';

/**
 * Asks before withdrawing a waiting application (decided 2026-12-21): its slug and place under the
 * limit are free again, and its failed tries still count, which the dialog says. `onDone` runs once
 * it is withdrawn.
 */
export function WithdrawApplicationDialog({
  application,
  onClose,
  onDone,
}: {
  application: OwnApplication | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const withdraw = useWithdrawApplication();
  return (
    <ConfirmDialog
      open={!!application}
      title={t('organization.applicationActions.withdrawTitle', { name: application?.name ?? '' })}
      description={t('organization.applicationActions.withdrawBody')}
      confirmLabel={t('organization.applicationActions.withdraw')}
      tone="error"
      loading={withdraw.isPending}
      onOpenChange={(next) => !next && onClose()}
      onConfirm={() =>
        application &&
        withdraw.mutate(application.id, {
          onSuccess: () => {
            notify.success(t('organization.applicationActions.withdrawn'));
            onClose();
            onDone?.();
          },
          onError: (cause) =>
            notify.error(cause, t('organization.applicationActions.notWithdrawn')),
        })
      }
    />
  );
}

/**
 * Under the verification page's title, for a waiting application: change it while its eKYC hasn't
 * passed (the same form, the same application), or withdraw it. Once eKYC passed, why it can't be
 * changed any more.
 */
export function ApplicationActions({ application }: { application: OwnApplication }) {
  const navigate = useNavigate();
  const [withdrawing, setWithdrawing] = useState<OwnApplication | null>(null);
  if (application.status !== 'PENDING') return null;
  return (
    <div className="-mt-2 flex flex-wrap items-center gap-2 text-sm">
      {application.editable ? (
        <Link to={editApplicationPath(application.id)} className="btn btn-outline btn-sm">
          <PencilSimple size={16} aria-hidden /> {t('organization.applicationActions.edit')}
        </Link>
      ) : (
        <p className="opacity-70">{t('organization.applicationActions.lockedOnceVerified')}</p>
      )}
      <button
        type="button"
        className="btn btn-ghost btn-sm text-error"
        onClick={() => setWithdrawing(application)}
      >
        <Prohibit size={16} aria-hidden /> {t('organization.applicationActions.withdraw')}
      </button>
      <WithdrawApplicationDialog
        application={withdrawing}
        onClose={() => setWithdrawing(null)}
        onDone={() => navigate('/organizations')}
      />
    </div>
  );
}
