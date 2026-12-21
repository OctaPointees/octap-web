import { useId, useState, type FormEvent } from 'react';
import { Warning } from 'phosphor-react';
import type { ConsoleLedgerReverseInput } from '@octap/internal-sdk';
import { Button, Modal } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { ReasonPicker } from '@/components/shared/ReasonPicker';
import { coreMessage } from '@/app/rewards/domain/errors';
import {
  newIdempotencyKey,
  REVERSAL_REASONS,
  reversalReasonLabel,
  type ReversalReason,
} from '@/utils/reasons';
import { reverseBody } from '../domain/reverse';

/**
 * Asks why before the Owner reverses a transaction: a reason from the list and a note. The member
 * reads the reason unless it is Other; the note stays the business's. Each opening gets its own key,
 * so a retry or a double click reverses once. Core asks for a code from the Owner's email first,
 * through the shared email code dialog. Used from the trace and from a member's dispute.
 */
export function ReverseDialog({
  open,
  onClose,
  onReverse,
  pending,
  error,
  summary,
}: {
  open: boolean;
  onClose: () => void;
  /** Sends the reversal; the dialog closes once it resolves. */
  onReverse: (body: ConsoleLedgerReverseInput) => Promise<unknown>;
  pending: boolean;
  error: unknown;
  /** What is reversed, in a line ("Points earned: 120 points"). */
  summary?: string;
}) {
  const formId = useId();
  const [reason, setReason] = useState<ReversalReason | null>(null);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  const [key, setKey] = useState(newIdempotencyKey);
  const [wasOpen, setWasOpen] = useState(open);
  // A new opening is a new reversal: a new key, nothing picked.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setKey(newIdempotencyKey());
      setReason(null);
      setNote('');
      setProblem('');
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = reverseBody(reason, note, key);
    if ('problem' in result) return setProblem(result.problem);
    setProblem('');
    onReverse(result.body).then(onClose, () => undefined);
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && !pending && onClose()}
      size="md"
      title={t('transactions.reverse.title')}
      description={t('transactions.reverse.description')}
      footer={
        <>
          <Button className="btn-ghost" disabled={pending} onClick={onClose}>
            {t('transactions.reverse.cancel')}
          </Button>
          <Button type="submit" form={formId} className="btn-error" loading={pending}>
            {t('transactions.reverse.reverse')}
          </Button>
        </>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={submit}>
        {summary && <p className="text-sm font-medium">{summary}</p>}
        <ReasonPicker
          reasons={REVERSAL_REASONS}
          label={reversalReasonLabel}
          value={reason}
          onChange={setReason}
          note={note}
          onNoteChange={setNote}
          hint={t('transactions.reverse.whoReads')}
          disabled={pending}
        />
        {problem && (
          <p role="alert" className="text-sm text-error">
            {problem}
          </p>
        )}
        {!!error && !pending && (
          <p role="alert" className="alert alert-error alert-soft text-sm">
            <Warning size={16} className="shrink-0" aria-hidden />
            {coreMessage(error)}
          </p>
        )}
      </form>
    </Modal>
  );
}
