import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Warning } from 'phosphor-react';
import { Button, ConfirmDialog, Modal } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { FormField, TextInput } from '@/components/shared/Controls';
import { ReasonPicker } from '@/components/shared/ReasonPicker';
import { coreMessage } from '@/app/rewards/domain/errors';
import { fmtNumber, fmtVnd } from '@/utils/format';
import {
  disputeRejectReasonLabel,
  newIdempotencyKey,
  REASON_NOTE_MAX_LENGTH,
  reasonBody,
  reasonProblem,
  type DisputeRejectReason,
} from '@/utils/reasons';
import { readPurchaseAmount, rejectReasonsFor, type Dispute } from '../domain/disputes';

/** Core's refusal under a form, once nothing is being sent. */
function Refusal({ error, pending }: { error: unknown; pending: boolean }) {
  if (!error || pending) return null;
  return (
    <p role="alert" className="alert alert-error alert-soft text-sm">
      <Warning size={16} className="shrink-0" aria-hidden />
      {coreMessage(error)}
    </p>
  );
}

/** A dialog with a form: Cancel, and a submit button that shows while it sends. */
function FormDialog({
  open,
  onClose,
  title,
  description,
  submitLabel,
  submitClass = 'btn-primary',
  pending,
  onSubmit,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  submitLabel: string;
  submitClass?: string;
  pending: boolean;
  onSubmit: (event: FormEvent) => void;
  children: ReactNode;
}) {
  const formId = useId();
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && !pending && onClose()}
      size="md"
      title={title}
      description={description}
      footer={
        <>
          <Button className="btn-ghost" disabled={pending} onClick={onClose}>
            {t('disputes.dialogs.cancel')}
          </Button>
          <Button type="submit" form={formId} className={submitClass} loading={pending}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={onSubmit}>
        {children}
      </form>
    </Modal>
  );
}

/** Resets a dialog's fields each time it opens. */
function useOpening(open: boolean, reset: () => void) {
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) reset();
  }
}

interface ActionDialogProps {
  open: boolean;
  onClose: () => void;
  pending: boolean;
  error: unknown;
}

/**
 * Reject: a reason that fits the dispute's kind, and an internal note. The member reads the reason,
 * except Suspected fraud and Other, for which they read one general sentence. Notes stay with the business.
 */
export function RejectDialog({
  onReject,
  kind,
  ...props
}: ActionDialogProps & {
  kind: string;
  onReject: (body: { reasonCode: DisputeRejectReason; note?: string }) => Promise<unknown>;
}) {
  const [reason, setReason] = useState<DisputeRejectReason | null>(null);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  useOpening(props.open, () => {
    setReason(null);
    setNote('');
    setProblem('');
  });
  return (
    <FormDialog
      {...props}
      title={t('disputes.reject.title')}
      description={t('disputes.reject.description')}
      submitLabel={t('disputes.reject.reject')}
      submitClass="btn-error"
      onSubmit={(event) => {
        event.preventDefault();
        const found = reasonProblem(reason, note);
        if (found || !reason) return setProblem(found ?? '');
        setProblem('');
        onReject(reasonBody(reason, note)).then(props.onClose, () => undefined);
      }}
    >
      <ReasonPicker
        reasons={rejectReasonsFor(kind)}
        label={disputeRejectReasonLabel}
        value={reason}
        onChange={setReason}
        note={note}
        onNoteChange={setNote}
        hint={t('disputes.reject.whoReads')}
        disabled={props.pending}
      />
      {problem && (
        <p role="alert" className="text-sm text-error">
          {problem}
        </p>
      )}
      <Refusal error={props.error} pending={props.pending} />
    </FormDialog>
  );
}

/** Mark handled: fixed outside OctaP, with an optional internal note. */
export function ResolveDialog({
  onResolve,
  ...props
}: ActionDialogProps & { onResolve: (body: { note?: string }) => Promise<unknown> }) {
  const [note, setNote] = useState('');
  useOpening(props.open, () => setNote(''));
  return (
    <FormDialog
      {...props}
      title={t('disputes.resolve.title')}
      description={t('disputes.resolve.description')}
      submitLabel={t('disputes.resolve.markHandled')}
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = note.trim();
        onResolve(trimmed ? { note: trimmed } : {}).then(props.onClose, () => undefined);
      }}
    >
      <FormField label={t('disputes.resolve.note')} hint={t('disputes.resolve.noteHint')}>
        <textarea
          className="textarea min-h-20 w-full"
          maxLength={REASON_NOTE_MAX_LENGTH}
          disabled={props.pending}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </FormField>
      <Refusal error={props.error} pending={props.pending} />
    </FormDialog>
  );
}

/** Reissue: a new copy of the voucher for the member, once. */
export function ReissueDialog({
  onReissue,
  ...props
}: ActionDialogProps & { onReissue: (body: { idempotencyKey: string }) => Promise<unknown> }) {
  const [key, setKey] = useState(newIdempotencyKey);
  useOpening(props.open, () => setKey(newIdempotencyKey()));
  return (
    <ConfirmDialog
      open={props.open}
      onOpenChange={(next) => !next && !props.pending && props.onClose()}
      title={t('disputes.reissue.title')}
      description={t('disputes.reissue.description')}
      confirmLabel={t('disputes.reissue.reissue')}
      loading={props.pending}
      onConfirm={() => void onReissue({ idempotencyKey: key }).then(props.onClose, () => undefined)}
    >
      <Refusal error={props.error} pending={props.pending} />
    </ConfirmDialog>
  );
}

/**
 * Add points for this order: an ordinary earn for the dispute's order number, at today's rules,
 * starting from the amount the member gave. The dispute closes once the points are confirmed.
 */
export function CreditDialog({
  dispute,
  onCredit,
  ...props
}: ActionDialogProps & {
  dispute: Dispute;
  onCredit: (body: { purchaseAmount: number; idempotencyKey: string }) => Promise<unknown>;
}) {
  const [amount, setAmount] = useState('');
  const [key, setKey] = useState(newIdempotencyKey);
  const [problem, setProblem] = useState('');
  useOpening(props.open, () => {
    setAmount(dispute.purchaseAmount ? fmtNumber(dispute.purchaseAmount) : '');
    setKey(newIdempotencyKey());
    setProblem('');
  });
  return (
    <FormDialog
      {...props}
      title={t('disputes.credit.title')}
      description={t('disputes.credit.description', { order: dispute.orderReference ?? '' })}
      submitLabel={t('disputes.credit.addPoints')}
      onSubmit={(event) => {
        event.preventDefault();
        const purchaseAmount = readPurchaseAmount(amount);
        if (purchaseAmount === null) return setProblem(t('disputes.credit.enterAnAmount'));
        setProblem('');
        onCredit({ purchaseAmount, idempotencyKey: key }).then(props.onClose, () => undefined);
      }}
    >
      <FormField
        label={t('disputes.credit.purchaseAmount')}
        hint={
          dispute.purchaseAmount
            ? t('disputes.credit.memberSaid', { amount: fmtVnd(dispute.purchaseAmount) })
            : undefined
        }
      >
        <label className="input w-full">
          <TextInput
            className="h-full min-w-0 grow !border-0 !bg-transparent !p-0 !shadow-none !outline-none"
            inputMode="numeric"
            autoFocus
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
          <span className="opacity-60">₫</span>
        </label>
      </FormField>
      <p className="text-xs opacity-70">{t('disputes.credit.closesWhenConfirmed')}</p>
      {problem && (
        <p role="alert" className="text-sm text-error">
          {problem}
        </p>
      )}
      <Refusal error={props.error} pending={props.pending} />
    </FormDialog>
  );
}
