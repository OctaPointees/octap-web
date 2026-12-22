import { useState, type FormEvent, type ReactNode } from 'react';
import { CheckCircle, Flag, HourglassMedium, XCircle } from 'phosphor-react';
import { SealCheck } from '@octap/shared/evidence';
import type { MemberPortalDispute } from '@octap/internal-sdk';
import { Card } from '@/app/layout/MemberShell';
import { formatDay } from '@/app/receipts/receipt-words';
import {
  useActivity,
  useDisputeEvidence,
  useDisputes,
  useFileDispute,
  useVouchers,
} from '@/queries/portal';
import { cn } from '@octap/shared/utils';
import {
  NOTE_MAX,
  OPEN_LIMIT,
  ORDER_REFERENCE_MAX,
  atOpenLimit,
  disputeDetail,
  disputeSubject,
  disputeStanding,
  disputeTitle,
  evidenceChannelLabel,
  evidenceMomentLabel,
  evidenceStepLabel,
  filingProblem,
  readNotCredited,
  todayInVietnam,
  type DisputeTone,
  type NotCreditedField,
  type NotCreditedForm,
} from '../dispute-words';
import { dateFormat, t } from '@octap/shared/i18n';
import { Button } from '@octap/shared/components';

const EMPTY: NotCreditedForm = {
  orderReference: '',
  purchasedOn: '',
  purchaseAmount: '',
  note: '',
};

/**
 * "Report a problem" on a shop's page: a purchase that didn't earn points is reported from a short
 * form, and every report the customer sent here is listed with how it stands. No email goes out, so
 * this is where they check. A shop that left OctaP can't answer, so it takes no new reports.
 */
export function ShopReports({
  membershipId,
  shopName,
  canReport,
}: {
  membershipId: string;
  shopName: string;
  canReport: boolean;
}) {
  const disputes = useDisputes(membershipId);
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const list = disputes.data?.disputes ?? [];
  // Already loaded by the page's history and vouchers: names the line or voucher each report is about.
  const lines = useActivity(membershipId).data?.pages.flatMap((page) => page.items) ?? [];
  const vouchers = useVouchers().data?.vouchers ?? [];
  const full = atOpenLimit(list);

  return (
    <Card className="lg:col-span-3">
      <div id="reports" className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2 font-semibold">
            <Flag size={18} aria-hidden />
            {t('portal.disputes.title')}
          </h2>
          <p className="text-sm text-base-content/70">
            {t('portal.disputes.intro', { shop: shopName })}
          </p>
        </div>
        {canReport && !open && !full && (
          <Button
            type="button"
            className="btn-outline min-h-11"
            onClick={() => {
              setOpen(true);
              setSent(false);
            }}
          >
            {t('portal.disputes.notCreditedButton')}
          </Button>
        )}
      </div>

      {canReport && full && (
        <p className="text-sm text-base-content/70">
          {t('portal.disputes.problem.limit', { count: OPEN_LIMIT })}
        </p>
      )}

      {sent && (
        <p className="text-sm text-success" role="status">
          {t('portal.disputes.sent', { shop: shopName })}
        </p>
      )}

      {open && (
        <NotCreditedFormCard
          membershipId={membershipId}
          onCancel={() => setOpen(false)}
          onSent={() => {
            setOpen(false);
            setSent(true);
          }}
        />
      )}

      {disputes.isError ? (
        <div className="flex flex-col items-start gap-2 text-sm" role="alert">
          <p>{t('portal.disputes.cantLoad')}</p>
          <Button type="button" className="btn-sm min-h-11" onClick={() => void disputes.refetch()}>
            {t('portal.shopPage.tryAgain')}
          </Button>
        </div>
      ) : !disputes.data ? (
        <div
          className="skeleton h-16 w-full"
          aria-busy="true"
          aria-label={t('portal.disputes.loading')}
        />
      ) : list.length === 0 ? (
        <p className="text-sm text-base-content/70">{t('portal.disputes.none')}</p>
      ) : (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t('portal.disputes.yours')}</h3>
          <ul>
            {list.map((dispute) => (
              <DisputeRow
                key={dispute.id}
                membershipId={membershipId}
                dispute={dispute}
                subject={disputeSubject(dispute, lines, vouchers)}
              />
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

const TONE: Record<DisputeTone, { className: string; icon: typeof CheckCircle }> = {
  waiting: { className: 'text-info', icon: HourglassMedium },
  fixed: { className: 'text-success', icon: CheckCircle },
  refused: { className: 'text-error', icon: XCircle },
};

function DisputeRow({
  membershipId,
  dispute,
  subject,
}: {
  membershipId: string;
  dispute: MemberPortalDispute;
  subject: string | null;
}) {
  const [showRecord, setShowRecord] = useState(false);
  const standing = disputeStanding(dispute);
  const detail = disputeDetail(dispute) ?? subject;
  const tone = TONE[standing.tone];
  const Icon = tone.icon;
  return (
    <li className="flex flex-col gap-1 border-b border-base-300 px-2 py-3 last:border-b-0 sm:flex-row sm:items-start sm:gap-6">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{disputeTitle(dispute)}</p>
        <p className="text-sm text-base-content/70">
          {[detail, t('portal.disputes.sentOn', { day: formatDay(dispute.createdAt) })]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {dispute.note && (
          <p className="text-sm break-words text-base-content/70">
            {t('portal.disputes.yourNote', { note: dispute.note })}
          </p>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-xs min-h-11 -ml-2 px-2"
          aria-expanded={showRecord}
          onClick={() => setShowRecord((open) => !open)}
        >
          {showRecord ? t('portal.disputes.evidence.hide') : t('portal.disputes.evidence.show')}
        </button>
        {showRecord && <DisputeRecord membershipId={membershipId} disputeId={dispute.id} />}
      </div>
      <div className="flex flex-col gap-0.5 sm:max-w-xs sm:items-end sm:text-right">
        <p className={cn('inline-flex items-center gap-1 text-sm font-medium', tone.className)}>
          <Icon size={14} weight="bold" aria-hidden />
          {standing.label}
        </p>
        {standing.detail && <p className="text-sm text-base-content/70">{standing.detail}</p>}
      </div>
    </li>
  );
}

/**
 * The record behind a report: each step of what it is about, when it was held, asked, confirmed or
 * cancelled, where it came from and whether it is Verified. The shop's Owner reads the same record.
 */
function DisputeRecord({ membershipId, disputeId }: { membershipId: string; disputeId: string }) {
  const evidence = useDisputeEvidence(membershipId, disputeId, true);
  if (evidence.isError)
    return (
      <p className="text-sm text-base-content/70" role="alert">
        {t('portal.disputes.evidence.cantLoad')}
      </p>
    );
  if (!evidence.data)
    return (
      <div
        className="skeleton h-12 w-full"
        aria-busy="true"
        aria-label={t('portal.disputes.evidence.loading')}
      />
    );
  if (!evidence.data.steps.length)
    return <p className="text-sm text-base-content/70">{t('portal.disputes.evidence.none')}</p>;
  return (
    <div className="mt-1 flex flex-col gap-3 rounded-field bg-base-200/60 p-3 text-sm">
      <p className="text-xs text-base-content/70">{t('portal.disputes.evidence.sameAsShop')}</p>
      {evidence.data.steps.map((step, index) => {
        const channel = evidenceChannelLabel(step.channel);
        return (
          <div key={`${step.step}-${index}`} className="flex flex-col gap-1">
            <p className="flex flex-wrap items-center gap-2 font-medium">
              {evidenceStepLabel(step.step)}
              {step.verified ? (
                <span className="inline-flex items-center gap-1 text-xs text-success">
                  <SealCheck size={14} weight="bold" aria-hidden />
                  {t('portal.disputes.evidence.verified')}
                </span>
              ) : (
                <span className="text-xs text-base-content/60">
                  {t('portal.disputes.evidence.notVerifiedYet')}
                </span>
              )}
            </p>
            {channel && <p className="text-xs text-base-content/70">{channel}</p>}
            {step.timeline.length > 0 && (
              <ol className="flex flex-col gap-0.5 border-l border-base-300 pl-3">
                {step.timeline.map((moment, at) => (
                  <li key={at} className="flex flex-wrap gap-x-2">
                    <span>{evidenceMomentLabel(moment)}</span>
                    <span className="text-base-content/60">{formatMoment(moment.at)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A moment's day and time, in Vietnam's clock and the app's language, as the receipt pages show them. */
const formatMoment = (iso: string) =>
  dateFormat({
    timeZone: 'Asia/Ho_Chi_Minh',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));

function NotCreditedFormCard({
  membershipId,
  onCancel,
  onSent,
}: {
  membershipId: string;
  onCancel: () => void;
  onSent: () => void;
}) {
  const file = useFileDispute(membershipId);
  const [form, setForm] = useState<NotCreditedForm>(EMPTY);
  const [problems, setProblems] = useState<Partial<Record<NotCreditedField, string>>>({});

  const set = (field: NotCreditedField) => (value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    const read = readNotCredited(form);
    if (!read.ok) {
      setProblems(read.problems);
      return;
    }
    file.mutate(read.body, { onSuccess: onSent });
  }

  return (
    <form
      className="flex flex-col gap-4 rounded-field border border-base-300 p-4"
      onSubmit={submit}
      noValidate
    >
      <div className="flex flex-col gap-1">
        <h3 className="font-medium">{t('portal.disputes.kind.NOT_CREDITED')}</h3>
        <p className="text-sm text-base-content/70">{t('portal.disputes.form.help')}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Field
          id="dispute-order"
          label={t('portal.disputes.form.order')}
          problem={problems.orderReference}
        >
          <input
            id="dispute-order"
            className="input w-full"
            value={form.orderReference}
            maxLength={ORDER_REFERENCE_MAX}
            autoComplete="off"
            onChange={(event) => set('orderReference')(event.target.value)}
          />
        </Field>
        <Field
          id="dispute-day"
          label={t('portal.disputes.form.date')}
          problem={problems.purchasedOn}
        >
          <input
            id="dispute-day"
            type="date"
            className="input w-full"
            value={form.purchasedOn}
            max={todayInVietnam()}
            onChange={(event) => set('purchasedOn')(event.target.value)}
          />
        </Field>
        <Field
          id="dispute-amount"
          label={t('portal.disputes.form.amount')}
          problem={problems.purchaseAmount}
        >
          <input
            id="dispute-amount"
            className="input w-full"
            inputMode="numeric"
            value={form.purchaseAmount}
            onChange={(event) => set('purchaseAmount')(event.target.value)}
          />
        </Field>
      </div>
      <Field
        id="dispute-note"
        label={t('portal.disputes.form.note')}
        problem={problems.note}
        hint={t('portal.disputes.form.noteCount', { count: form.note.length, max: NOTE_MAX })}
      >
        <textarea
          id="dispute-note"
          className="textarea w-full"
          rows={3}
          maxLength={NOTE_MAX}
          value={form.note}
          onChange={(event) => set('note')(event.target.value)}
        />
      </Field>
      {file.isError && (
        <p className="text-sm text-error" role="alert">
          {filingProblem(file.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" className="btn-primary min-h-11" disabled={file.isPending}>
          {file.isPending ? t('portal.disputes.form.sending') : t('portal.disputes.form.send')}
        </Button>
        <Button type="button" className="btn-ghost min-h-11" onClick={onCancel}>
          {t('portal.disputes.form.cancel')}
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  problem,
  hint,
  children,
}: {
  id: string;
  label: string;
  problem?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {problem ? (
        <p className="text-xs text-error" role="alert">
          {problem}
        </p>
      ) : (
        hint && <p className="text-xs text-base-content/60">{hint}</p>
      )}
    </div>
  );
}
