import { useId, useState, type FormEvent } from 'react';
import { Flag, HourglassMedium } from 'phosphor-react';
import { useDisputes, useFileDispute } from '@/queries/portal';
import { cn } from '@octap/shared/utils';
import {
  NOTE_MAX,
  OPEN_LIMIT,
  atOpenLimit,
  filingProblem,
  kindChoice,
  kindsFor,
  lineReportBody,
  openSubjects,
  type LineReportKind,
  type ReportSubject,
} from '../dispute-words';
import { t } from '@octap/shared/i18n';
import { Button } from '@octap/shared/components';

/**
 * "Report a problem" on one spend or claim line, or one used voucher, when Core says it can be
 * disputed. While a report about it is open, the row reads "Report open" instead. It sits beside
 * the row's link, never inside it.
 */
export function ReportAction({
  membershipId,
  subject,
  className,
}: {
  membershipId: string;
  subject: ReportSubject;
  className?: string;
}) {
  const disputes = useDisputes(membershipId);
  const [open, setOpen] = useState(false);
  const id = subject.transactionId ?? subject.voucherOwnershipId;

  // Without the list the row can't tell whether a report is already open: offer a retry, not the form.
  if (disputes.isError)
    return (
      <p className={cn('flex flex-wrap items-center gap-2 text-xs', className)} role="alert">
        {t('portal.disputes.cantLoadShort')}
        <button
          type="button"
          className="btn btn-ghost btn-xs min-h-11 px-2"
          onClick={() => void disputes.refetch()}
        >
          {t('portal.shopPage.tryAgain')}
        </button>
      </p>
    );
  // Until the list arrives, offer nothing yet.
  if (!disputes.data) return null;
  if (openSubjects(disputes.data.disputes).has(id))
    return (
      <p
        className={cn('inline-flex items-center gap-1 text-xs font-medium text-info', className)}
        role="status"
      >
        <HourglassMedium size={14} weight="bold" aria-hidden />
        {t('portal.disputes.reportOpen')}
      </p>
    );
  // At the open limit Core refuses a new one: say so instead of a form it would turn down.
  if (!open && atOpenLimit(disputes.data.disputes))
    return (
      <p className={cn('text-xs text-base-content/70', className)}>
        {t('portal.disputes.problem.limit', { count: OPEN_LIMIT })}
      </p>
    );
  if (!open)
    return (
      <button
        type="button"
        className={cn('btn btn-ghost btn-xs min-h-11 self-start px-2', className)}
        onClick={() => setOpen(true)}
      >
        <Flag size={14} aria-hidden />
        {t('portal.disputes.title')}
      </button>
    );
  return (
    <ReportForm
      membershipId={membershipId}
      subject={subject}
      onClose={() => setOpen(false)}
      className={className}
    />
  );
}

function ReportForm({
  membershipId,
  subject,
  onClose,
  className,
}: {
  membershipId: string;
  subject: ReportSubject;
  onClose: () => void;
  className?: string;
}) {
  const file = useFileDispute(membershipId);
  const kinds = kindsFor(subject);
  const [kind, setKind] = useState<LineReportKind>(kinds[0]);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const name = useId();

  function submit(event: FormEvent) {
    event.preventDefault();
    const read = lineReportBody(kind, subject, note);
    if (!read.ok) {
      setProblem(read.problem);
      return;
    }
    setProblem(null);
    // Once sent, the refreshed list shows "Report open" in this form's place.
    file.mutate(read.body);
  }

  return (
    <form
      className={cn(
        'flex w-full flex-col gap-3 rounded-field border border-base-300 p-3',
        className,
      )}
      onSubmit={submit}
      noValidate
    >
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-medium">{t('portal.disputes.whatHappened')}</legend>
        {kinds.map((choice) => (
          <label key={choice} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input
              type="radio"
              className="radio radio-sm"
              name={name}
              value={choice}
              checked={kind === choice}
              onChange={() => setKind(choice)}
            />
            {kindChoice(choice, subject)}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${name}-note`} className="text-sm font-medium">
          {t('portal.disputes.form.note')}
        </label>
        <textarea
          id={`${name}-note`}
          className="textarea w-full"
          rows={2}
          maxLength={NOTE_MAX}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <p className="text-xs text-base-content/60">
          {t('portal.disputes.form.noteCount', { count: note.length, max: NOTE_MAX })}
        </p>
      </div>
      {(problem || file.isError) && (
        <p className="text-sm text-error" role="alert">
          {problem ?? filingProblem(file.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="btn-primary btn-sm min-h-11" disabled={file.isPending}>
          {file.isPending ? t('portal.disputes.form.sending') : t('portal.disputes.form.send')}
        </Button>
        <Button type="button" className="btn-ghost btn-sm min-h-11" onClick={onClose}>
          {t('portal.disputes.form.cancel')}
        </Button>
      </div>
    </form>
  );
}
