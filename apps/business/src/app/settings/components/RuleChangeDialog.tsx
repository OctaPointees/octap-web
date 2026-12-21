import { useId, useState, type FormEvent } from 'react';
import { Info, Warning } from 'phosphor-react';
import { POINT_EXPIRY_MONTHS } from '@octap/contracts';
import type { ProgramTerms } from '@octap/internal-sdk';
import { Button, Modal } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { FormField, TextInput } from '@/components/shared/Controls';
import { countOf } from '@/utils/count';
import { fmtDate, fmtVnd } from '@/utils/format';
import {
  expiryNeedsReason,
  FLAG_REASON_MAX,
  refusalMessage,
  REQUEST_TITLES,
  ruleChange,
  ruleEffectiveAt,
  valueInForce,
  wholeNumber,
  type RuleKindRequest,
  type RuleRequestType,
} from '../domain/program';
import { useProposeProgramChange } from '../hooks/useProgramRequests';
import { ConfirmSlugField } from './ConfirmSlugField';
import { ReasonField } from './ReasonField';

/** How long points last now, in words. */
const expiryNow = (program: ProgramTerms) =>
  program.expiryMonths !== null
    ? countOf(program.expiryMonths, 'month')
    : program.expiryDays !== null
      ? countOf(program.expiryDays, 'day')
      : t('settings.programSetupWizard.neverExpire');

/** Sending the value in force back: it cancels the change announced for `date`. */
export function CancelsNotice({ date }: { date: string }) {
  return (
    <p role="status" className="alert alert-info alert-soft text-sm">
      <Info size={16} className="shrink-0" aria-hidden />
      {t('settings.ruleChange.cancelsTheAnnouncedChange', { date: fmtDate(date) })}
    </p>
  );
}

/**
 * A change to the point value, the point expiry or the notice period, sent like an earn-rate change:
 * confirmed with the organization's slug, with no review. One good for members applies at once; one
 * that gives them less is announced and applies after the notice period. The dialog says which,
 * with the date, before the Owner sends it. While a change of the rule is announced, the value in
 * force cancels it; `cancelling` opens the dialog with that value already in.
 */
export function RuleChangeDialog({
  type,
  slug,
  program,
  announced,
  cancelling = false,
  onClose,
}: {
  type: RuleRequestType | null;
  slug: string;
  program: ProgramTerms;
  /** When the announced change of each rule applies, for the rules with one. */
  announced: Partial<Record<RuleKindRequest, string>>;
  cancelling?: boolean;
  onClose: () => void;
}) {
  const propose = useProposeProgramChange({ inlineErrors: true });
  const formId = useId();
  // Null until the Owner types: a cancel starts from the value in force.
  const [typed, setValue] = useState<string | null>(null);
  const [neverTyped, setNever] = useState<boolean | null>(null);
  const [flagReason, setFlagReason] = useState('');
  const [reason, setReason] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const kind = type ?? 'UPDATE_POINT_VALUE';
  const inForce = cancelling ? valueInForce(kind, program) : null;
  const value = typed ?? inForce?.value ?? '';
  const never = neverTyped ?? inForce?.never ?? false;
  const announcedAt = announced[kind];
  const draft = { value, never, flagReason };
  const change = ruleChange(kind, draft, program, !!announcedAt);
  const cancels = 'payload' in change && !!change.cancels;
  const ready = 'payload' in change;
  const months =
    kind === 'UPDATE_POINT_EXPIRY' && !never
      ? wholeNumber(value, POINT_EXPIRY_MONTHS.min, POINT_EXPIRY_MONTHS.max)
      : null;

  const copy: Record<RuleRequestType, { now: string; label: string; unit: string }> = {
    UPDATE_POINT_VALUE: {
      now: t('settings.ruleChange.nowPointValue', { value: fmtVnd(program.pointValueVnd) }),
      label: t('settings.ruleChange.newPointValue'),
      unit: '₫',
    },
    UPDATE_POINT_EXPIRY: {
      now: t('settings.ruleChange.nowExpiry', { value: expiryNow(program) }),
      label: t('settings.ruleChange.pointsLast'),
      unit: t('settings.ruleChange.months'),
    },
    UPDATE_NOTICE_PERIOD: {
      now: t('settings.ruleChange.nowNotice', { value: countOf(program.noticeDays, 'day') }),
      label: t('settings.ruleChange.newNoticePeriod'),
      unit: t('settings.ruleChange.days'),
    },
  };
  const text = copy[kind];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return setError(change.problem);
    if (reason.trim().length < 3)
      return setError(t('settings.programSettings.addAReasonForTheRecord'));
    if (confirmation !== slug)
      return setError(t('settings.programSettings.typeSlugExactlyToConfirm', { slug }));
    setError('');
    propose.mutate(
      { requestType: kind, reason: reason.trim(), payload: change.payload, confirmation },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      open={!!type}
      onOpenChange={(next) => !next && !propose.isPending && onClose()}
      onExited={() => {
        setValue(null);
        setNever(null);
        setFlagReason('');
        setReason('');
        setConfirmation('');
        setError('');
        propose.reset();
      }}
      size="sm"
      title={REQUEST_TITLES[kind]}
      description={text.now}
      footer={
        <>
          <Button className="btn-ghost" disabled={propose.isPending} onClick={onClose}>
            {t('settings.programSettings.cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            className="btn-warning"
            disabled={confirmation !== slug}
            loading={propose.isPending}
          >
            {cancels
              ? t('settings.ruleChange.cancelTheChange')
              : t('settings.ruleChange.confirmChange')}
          </Button>
        </>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={submit}>
        <FormField
          label={text.label}
          hint={
            ready && !cancels
              ? change.favourable
                ? t('settings.ruleChange.appliesAtOnce')
                : t('settings.ruleChange.appliesFrom', {
                    date: fmtDate(ruleEffectiveAt(false, program.noticeDays).toISOString()),
                    days: program.noticeDays,
                  })
              : undefined
          }
        >
          <label className="input w-full">
            <TextInput
              className="h-full min-w-0 grow !border-0 !bg-transparent !p-0 !shadow-none !outline-none"
              inputMode="numeric"
              autoFocus
              disabled={never}
              value={never ? '' : value}
              onChange={(event) => setValue(event.target.value)}
            />
            <span className="opacity-60">{text.unit}</span>
          </label>
        </FormField>
        {kind === 'UPDATE_POINT_EXPIRY' && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="checkbox checkbox-sm"
              checked={never}
              onChange={(event) => setNever(event.target.checked)}
            />
            {t('settings.programSetupWizard.neverExpire')}
          </label>
        )}
        {kind === 'UPDATE_POINT_EXPIRY' && expiryNeedsReason(months) && (
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t('settings.ruleChange.whyUnder12Months')}
            <textarea
              className="textarea w-full font-normal"
              rows={2}
              maxLength={FLAG_REASON_MAX}
              required
              value={flagReason}
              onChange={(event) => setFlagReason(event.target.value)}
            />
          </label>
        )}
        {kind === 'UPDATE_POINT_EXPIRY' && !cancels && (
          <p className="text-xs opacity-70">{t('settings.ruleChange.expiryOnlyNewPoints')}</p>
        )}
        {cancels && announcedAt && <CancelsNotice date={announcedAt} />}
        <ReasonField value={reason} onChange={setReason} />
        <ConfirmSlugField slug={slug} value={confirmation} onChange={setConfirmation} />
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        {propose.error && (
          <p role="alert" className="alert alert-error alert-soft text-sm">
            <Warning size={16} className="shrink-0" aria-hidden />
            {refusalMessage(propose.error)}
          </p>
        )}
      </form>
    </Modal>
  );
}
