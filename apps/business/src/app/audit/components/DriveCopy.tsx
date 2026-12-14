import { useEffect, useRef, useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import {
  ArrowSquareOut,
  DotsThree,
  FolderSimple,
  HardDrive,
  ShieldCheck,
  SignOut,
} from 'phosphor-react';
import { Button, ConfirmDialog, notify } from '@octap/shared/components';
import { item, popup, separator } from '@octap/shared/frame';
import { DOCS } from '@/components/layout/docs';
import { Card } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtRelative } from '@/utils/format';
import type { DriveOutcome } from '../domain/audit';
import {
  useChooseDriveFolder,
  useConnectDrive,
  useDisconnectDrive,
  useDriveCopy,
} from '../hooks/useAudit';
import { t } from '@octap/shared/i18n';

/** Coming back from Google: a short result, as a toast like every other action's. */
function announce(outcome: DriveOutcome) {
  switch (outcome) {
    case 'connected':
      return notify.success(
        t('audit.driveCopy.outcomeConnected'),
        t('audit.driveCopy.outcomeConnectedNext'),
      );
    case 'cancelled':
      return notify.info(t('audit.driveCopy.outcomeCancelled'));
    case 'no-permission':
      return notify.warning(t('audit.driveCopy.outcomeNoPermission'));
    case 'not-owner':
      return notify.warning(t('audit.driveCopy.outcomeNotOwner'));
    case 'failed':
      return notify.warning(t('audit.driveCopy.outcomeFailed'));
  }
}

/**
 * The Owner's own copy of each sealed day, in their Google Drive: a folder they choose, or their
 * company's shared drive. OctaP can only add files there, never change the Owner's copy, so anyone
 * can check it against the seal without OctaP. Hidden where the deployment has no Google Drive set
 * up.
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
  const choose = useChooseDriveFolder();
  const disconnect = useDisconnectDrive();
  const [confirming, setConfirming] = useState(false);

  const announced = useRef(false);
  useEffect(() => {
    if (!outcome || announced.current) return;
    announced.current = true;
    announce(outcome);
    onOutcomeSeen();
  }, [outcome, onOutcomeSeen]);

  const status = drive.data;
  if (!status?.available) return null;

  const { state } = status;
  const pickFolder = () => choose.mutate(status.folderPicker ? 'picker' : 'myDrive');

  const title =
    state === 'NOT_CONNECTED'
      ? t('audit.driveCopy.keepYourOwnCopy')
      : state === 'CHOOSING_FOLDER'
        ? t('audit.driveCopy.chooseWhere')
        : state === 'BROKEN'
          ? t('audit.driveCopy.stopped')
          : t('audit.driveCopy.savingTo', { place: status.locationName ?? '—' });

  const detail =
    state === 'NOT_CONNECTED' ? (
      t('audit.driveCopy.whyConnect')
    ) : state === 'CHOOSING_FOLDER' ? (
      status.folderPicker ? (
        t('audit.driveCopy.chooseWhereDetail', { account: status.accountEmail ?? '—' })
      ) : (
        t('audit.driveCopy.myDriveOnlyDetail', { account: status.accountEmail ?? '—' })
      )
    ) : state === 'BROKEN' ? (
      <span className="text-error">{status.problem}</span>
    ) : (
      <>
        {status.accountEmail}
        {status.lastSavedAt &&
          ` · ${t('audit.driveCopy.lastSaved', { at: fmtRelative(status.lastSavedAt) })}`}
        {status.pendingCount > 0 &&
          ` · ${t('audit.driveCopy.daysWaiting', { count: status.pendingCount })}`}
        {status.problem && <span className="block text-warning">{status.problem}</span>}
      </>
    );

  const primary =
    state === 'NOT_CONNECTED' ? (
      <Button
        className="btn-primary btn-sm"
        loading={connect.isPending}
        onClick={() => connect.mutate()}
      >
        {t('audit.driveCopy.connectGoogleDrive')}
      </Button>
    ) : state === 'CHOOSING_FOLDER' ? (
      <>
        {status.folderPicker && (
          <Button
            className="btn-outline btn-sm border-base-300"
            disabled={choose.isPending}
            onClick={() => choose.mutate('myDrive')}
          >
            {t('audit.driveCopy.saveToMyDrive')}
          </Button>
        )}
        <Button className="btn-primary btn-sm" loading={choose.isPending} onClick={pickFolder}>
          {status.folderPicker
            ? t('audit.driveCopy.chooseFolder')
            : t('audit.driveCopy.saveToMyDrive')}
        </Button>
      </>
    ) : state === 'BROKEN' ? (
      <Button
        className="btn-primary btn-sm"
        loading={connect.isPending}
        onClick={() => connect.mutate()}
      >
        {t('audit.driveCopy.reconnect')}
      </Button>
    ) : (
      status.folderUrl && (
        <a
          href={status.folderUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="btn btn-outline btn-sm border-base-300"
        >
          {t('audit.driveCopy.openFolder')} <ArrowSquareOut size={14} aria-hidden />
        </a>
      )
    );

  return (
    <>
      <Card bodyClassName="flex flex-wrap items-center gap-4 py-4">
        <span
          aria-hidden
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-field',
            state === 'BROKEN' ? 'bg-error/10 text-error' : 'bg-base-200',
          )}
        >
          <HardDrive size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {title}
            {state === 'CONNECTED' && status.inSharedDrive && (
              <span className="badge badge-soft badge-sm">{t('audit.driveCopy.sharedDrive')}</span>
            )}
          </p>
          <p className="text-sm opacity-70">{detail}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {primary}
          {state !== 'NOT_CONNECTED' && (
            <Menu.Root>
              <Menu.Trigger
                aria-label={t('audit.driveCopy.moreOptions')}
                className="btn btn-ghost btn-sm btn-square"
              >
                <DotsThree size={18} weight="bold" aria-hidden />
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={4} align="end" className="z-50">
                  <Menu.Popup className={cn(popup, 'min-w-52')}>
                    {state === 'CONNECTED' && status.folderPicker && (
                      <Menu.Item className={item} disabled={choose.isPending} onClick={pickFolder}>
                        <FolderSimple size={16} aria-hidden />
                        {t('audit.driveCopy.changeFolder')}
                      </Menu.Item>
                    )}
                    {state === 'CONNECTED' && (
                      <Menu.Item
                        className={item}
                        onClick={() =>
                          window.open(DOCS.verifyWithoutOctap, '_blank', 'noopener,noreferrer')
                        }
                      >
                        <ShieldCheck size={16} aria-hidden />
                        {t('audit.driveCopy.checkWithoutOctap')}
                      </Menu.Item>
                    )}
                    {state === 'CONNECTED' && <div className={separator} />}
                    <Menu.Item
                      className={cn(item, 'text-error')}
                      onClick={() => setConfirming(true)}
                    >
                      <SignOut size={16} aria-hidden />
                      {t('audit.driveCopy.disconnect')}
                    </Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          )}
        </div>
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
