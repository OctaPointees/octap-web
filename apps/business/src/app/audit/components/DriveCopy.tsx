import { useState } from 'react';
import { ArrowSquareOut, WarningCircle } from 'phosphor-react';
import { Button, ConfirmDialog } from '@octap/shared/components';
import { DOCS } from '@/components/layout/docs';
import { Card } from '@/components/shared/Display';
import { fmtDateTime, fmtRelative } from '@/utils/format';
import type { DriveOutcome } from '../domain/audit';
import { useConnectDrive, useDisconnectDrive, useDriveCopy } from '../hooks/useAudit';
import { t } from '@octap/shared/i18n';

const OUTCOME_TEXT: Record<DriveOutcome, () => string> = {
  connected: () => t('audit.driveCopy.outcomeConnected'),
  cancelled: () => t('audit.driveCopy.outcomeCancelled'),
  'no-permission': () => t('audit.driveCopy.outcomeNoPermission'),
  'not-owner': () => t('audit.driveCopy.outcomeNotOwner'),
  failed: () => t('audit.driveCopy.outcomeFailed'),
};

const refusal = (error: unknown) =>
  error instanceof Error ? error.message : t('audit.driveCopy.somethingWentWrong');

/**
 * The Owner's own copy of each sealed day, in their Google Drive. OctaP can only add files there,
 * never change the Owner's copy, so anyone can check it against the seal without OctaP. Hidden
 * where the deployment has no Google Drive set up.
 */
export function DriveCopy({
  outcome,
  onOutcomeSeen,
}: {
  outcome: DriveOutcome | null;
  onOutcomeSeen: () => void;
}) {
  const drive = useDriveCopy();
  const connect = useConnectDrive();
  const disconnect = useDisconnectDrive();
  const [confirming, setConfirming] = useState(false);
  const status = drive.data;
  if (!status?.available) return null;

  const broken = status.state === 'BROKEN';
  const connected = status.state === 'CONNECTED';
  const error = connect.error ?? disconnect.error;

  const actions =
    status.state === 'NOT_CONNECTED' ? (
      <Button
        className="btn-primary btn-sm"
        loading={connect.isPending}
        onClick={() => connect.mutate()}
      >
        {t('audit.driveCopy.connectGoogleDrive')}
      </Button>
    ) : (
      <div className="flex flex-wrap items-center gap-2">
        {broken && (
          <Button
            className="btn-primary btn-sm"
            loading={connect.isPending}
            onClick={() => connect.mutate()}
          >
            {t('audit.driveCopy.reconnect')}
          </Button>
        )}
        {status.folderUrl && !broken && (
          <a
            href={status.folderUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="btn btn-outline btn-sm border-base-300"
          >
            {t('audit.driveCopy.openFolder')} <ArrowSquareOut size={14} aria-hidden />
          </a>
        )}
        <Button className="btn-ghost btn-sm" onClick={() => setConfirming(true)}>
          {t('audit.driveCopy.disconnect')}
        </Button>
      </div>
    );

  return (
    <>
      {outcome && (
        <div
          role="status"
          className={`alert alert-soft text-sm ${outcome === 'connected' ? 'alert-success' : 'alert-warning'}`}
        >
          <span className="flex-1">{OUTCOME_TEXT[outcome]()}</span>
          <button type="button" className="btn btn-ghost btn-xs" onClick={onOutcomeSeen}>
            {t('audit.driveCopy.dismiss')}
          </button>
        </div>
      )}

      <Card
        title={
          <span className="flex flex-wrap items-center gap-2">
            {t('audit.driveCopy.keepYourOwnCopy')}
            {connected && (
              <span className="badge badge-soft badge-success badge-sm">
                {t('audit.driveCopy.savingToDrive')}
              </span>
            )}
            {broken && (
              <span className="badge badge-soft badge-error badge-sm">
                {t('audit.driveCopy.stopped')}
              </span>
            )}
          </span>
        }
        actions={actions}
        bodyClassName="flex flex-col gap-3 pt-2"
      >
        {status.state === 'NOT_CONNECTED' ? (
          <p className="text-sm opacity-70">{t('audit.driveCopy.whyConnect')}</p>
        ) : (
          <p className="text-sm opacity-70">
            {t('audit.driveCopy.savedTo', { account: status.accountEmail ?? '—' })}
            {status.lastSavedAt &&
              ` · ${t('audit.driveCopy.lastSaved', { at: fmtRelative(status.lastSavedAt) })}`}
            {status.pendingCount > 0 &&
              ` · ${t('audit.driveCopy.daysWaiting', { count: status.pendingCount })}`}
          </p>
        )}
        {status.problem && (
          <div
            role={broken ? 'alert' : 'status'}
            className={`alert alert-soft text-sm ${broken ? 'alert-error' : 'alert-warning'}`}
          >
            <WarningCircle size={18} aria-hidden />
            <span>{status.problem}</span>
          </div>
        )}
        {connected && (
          <a
            href={DOCS.verifyWithoutOctap}
            target="_blank"
            rel="noreferrer noopener"
            className="link link-primary w-fit text-sm"
          >
            {t('audit.driveCopy.checkWithoutOctap')}
          </a>
        )}
        {error && (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {refusal(error)}
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t('audit.driveCopy.disconnectTitle')}
        description={t('audit.driveCopy.disconnectDescription', {
          since: status.connectedAt ? fmtDateTime(status.connectedAt) : '—',
        })}
        confirmLabel={t('audit.driveCopy.disconnect')}
        tone="error"
        loading={disconnect.isPending}
        onConfirm={() => disconnect.mutate(undefined, { onSuccess: () => setConfirming(false) })}
      />
    </>
  );
}
