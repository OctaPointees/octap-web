import { useState } from 'react';
import { ConfirmDialog, useExitValue } from '@octap/shared/components';
import type { TeamMember } from '../hooks/useTeam';
import { transferRefusal, useTransferOwnership } from '../hooks/useOwnershipTransfer';

/**
 * The Owner asks for a Developer to take over. Core keeps one Owner and a System Admin decides, so
 * nothing changes until then: the dialog says what approval will do, and asks the reason the System
 * Admin reads.
 */
export function TransferOwnerDialog({
  member,
  onClose,
}: {
  member: TeamMember | null;
  onClose: () => void;
}) {
  const shown = useExitValue(member);
  const transfer = useTransferOwnership();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const name = shown?.fullName || shown?.email || 'This Developer';

  const finish = () => {
    setReason('');
    setError('');
    transfer.reset();
    onClose();
  };
  // Closing while it is being sent would hide whether it went through.
  const close = () => !transfer.isPending && finish();

  return (
    <ConfirmDialog
      open={!!member}
      onOpenChange={(open) => !open && close()}
      title={`Make ${name} the Owner?`}
      description={`A System Admin reviews this first. Once they approve, ${name} becomes the Owner and you become a Developer. An organization has one Owner.`}
      confirmLabel="Send for review"
      tone="warning"
      loading={transfer.isPending}
      confirmDisabled={reason.trim().length < 3}
      onConfirm={() =>
        member &&
        transfer.mutate(
          { targetUserId: member.id, reason: reason.trim() },
          { onSuccess: finish, onError: (cause) => setError(transferRefusal(cause)) },
        )
      }
    >
      <label className="flex flex-col gap-1 text-sm font-medium">
        Reason for the System Admin
        <textarea
          className="textarea w-full font-normal"
          rows={2}
          maxLength={1000}
          required
          placeholder="For example: I'm leaving the company and Minh runs the program now"
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setError('');
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
    </ConfirmDialog>
  );
}
