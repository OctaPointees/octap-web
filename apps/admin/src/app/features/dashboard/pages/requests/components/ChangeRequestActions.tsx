import { useState, type ReactNode } from 'react';
import { requestTypeLabel } from '../labels';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle, Info, Prohibit, Warning, XCircle } from 'phosphor-react';
import { IdentityCheck } from './IdentityCheck';
import { PriorRejectionMark } from './PriorRejectionMark';
import { ReasonOptions } from './ReasonOptions';
import { usePlatformApplications } from '../hooks';
import { FounderChangeDocuments } from './FounderChangeDocuments';
import { RegisterFill } from './RegisterFill';

import { useAuth } from '@octap/shared/authentication';
import { Link } from 'react-router';
import { Button } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';

import type { ChangeRequest } from '../types';
import {
  payloadJson,
  reviewLayout,
  type ReviewLayout,
  type ReviewValue,
  type Tone,
} from '../review';
import { BURN_WINDOW_DAYS } from '../program';
import { usePartnerBudget } from '../../partners/usePartnerBudget';
import { verificationKeys } from '../../verifications/hooks';
import { ReasonPicker } from '@/components/shared/ReasonPicker';
import {
  CHANGE_REQUEST_REJECT_REASONS,
  reasonBody,
  reasonProblem,
  rejectReasonLabel,
  type ChangeRequestRejectReason,
} from '@/utils/reasons';
import { dateFormat, t } from '@octap/shared/i18n';

type Decision = 'APPROVE' | 'REJECT';

/** How a settled request ended, for the page of a request that is no longer pending. */
function Outcome({ request }: { request: ChangeRequest }) {
  const when = request.reviewedAt ?? request.updatedAt;
  const on = dateTime().format(new Date(when));
  const outcome =
    request.status === 'APPROVED'
      ? {
          icon: CheckCircle,
          tone: 'border-success/30 bg-success/5 text-success',
          title: t('requests.changeRequestActions.approved'),
          detail: request.reviewerEmail
            ? t('requests.changeRequestActions.byRevieweremailOnOn', {
                reviewerEmail: request.reviewerEmail,
                on: on,
              })
            : t('requests.changeRequestActions.appliedOnOnWithNoReview', {
                on: on,
              }),
        }
      : request.status === 'REJECTED'
        ? {
            icon: XCircle,
            tone: 'border-error/30 bg-error/5 text-error',
            title: t('requests.changeRequestActions.rejected'),
            detail: t('requests.changeRequestActions.byValueOnOn', {
              value: request.reviewerEmail ?? t('requests.changeRequestActions.aSystemAdmin'),
              on: on,
            }),
          }
        : {
            icon: Prohibit,
            tone: 'border-base-300 bg-base-200/50 text-base-content/70',
            title: t('requests.changeRequestActions.withdrawn'),
            detail: t('requests.changeRequestActions.withdrawnByTheRequesterOnOn', {
              on: on,
            }),
          };
  const OutcomeIcon = outcome.icon;
  return (
    <div
      role="status"
      className={cn('flex items-center gap-3 rounded-box border px-4 py-3', outcome.tone)}
    >
      <OutcomeIcon size={22} aria-hidden className="shrink-0" />
      <div className="min-w-0">
        <div className="font-semibold">{outcome.title}</div>
        <div className="text-sm text-base-content/70">{outcome.detail}</div>
      </div>
    </div>
  );
}

/** A day and time in the admin's language: "14 thg 12, 2026, 09:30" in Vietnamese. */
const dateTime = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const TAG_TONES: Record<Tone, string> = {
  primary: 'badge-primary badge-soft',
  info: 'badge-info badge-soft',
  success: 'badge-success badge-soft',
  warning: 'badge-warning badge-outline bg-warning/5',
  error: 'badge-error badge-soft',
  neutral: 'badge-ghost',
};

/** The organization the request is about, for its "now" values. */
function useOrganization(organizationId: string | null, enabled: boolean) {
  const { api: client } = useAuth();
  return useQuery({
    queryKey: ['partners', 'organization', organizationId],
    queryFn: async () => {
      const result = await client.platform.detailOrganizations({ id: organizationId! });
      if (result.error) throw result.error;
      return result.data;
    },
    enabled: enabled && Boolean(organizationId),
    staleTime: 60_000,
  });
}

function Value({ value }: { value: ReviewValue }) {
  if (value.kind === 'change')
    return (
      <span className={cn('text-right', value.mono && 'font-mono text-sm')}>
        <span className="text-base-content/60 line-through decoration-base-content/30">
          {value.from}
        </span>
        <span
          className="mx-1.5 text-base-content/50"
          aria-label={t('requests.changeRequestActions.changesTo')}
        >
          →
        </span>
        <span className="font-semibold text-primary">{value.to}</span>
      </span>
    );
  if (value.kind === 'link')
    return (
      <a
        href={value.href}
        target="_blank"
        rel="noreferrer noopener"
        className="link link-primary text-right break-all"
      >
        {value.text}
      </a>
    );
  if (value.kind === 'paragraph') return <p className="whitespace-pre-wrap">{value.text}</p>;
  if (value.kind === 'status')
    return (
      <span className={cn('badge badge-sm font-semibold', TAG_TONES[value.tone])}>
        {value.text}
      </span>
    );
  return (
    <span
      className={cn('text-right', {
        'font-mono text-sm': value.kind === 'mono',
        'font-semibold': value.kind === 'text' && !value.muted,
        'text-base-content/60': value.kind === 'text' && value.muted,
        'font-semibold text-primary': value.requested,
      })}
    >
      {value.text}
    </span>
  );
}

/** A titled card of the page: a small heading strip over its body. */
function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-box border border-base-300 bg-base-100">
      <header className="flex items-center justify-between gap-3 border-b border-base-300 bg-base-200/50 px-4 py-2.5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** One label and value row, the label left and the value right, lines between rows. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-base-300 px-4 py-2.5 text-sm last:border-0">
      <dt className="shrink-0 text-base-content/70">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

/** What the request asks for: the set-up's summary, the changes row by row, and its flags. */
function Details({
  request,
  layout,
  settled,
}: {
  request: ChangeRequest;
  layout: ReviewLayout | null;
  /** Decided already: "current" values are those of when it was sent. */
  settled: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      {!!layout?.summary?.length && (
        <Section title={t('requests.changeRequestActions.whatMembersGet')}>
          <ul className="flex list-disc flex-col gap-1.5 py-3 pr-4 pl-9 text-sm">
            {layout.summary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Section>
      )}
      <Section
        title={t('requests.changeRequestActions.requestDetails')}
        aside={
          layout &&
          settled && (
            <span className="text-xs text-base-content/60">
              {t('requests.changeRequestActions.earlierValuesAreAsTheyWere')}
            </span>
          )
        }
      >
        {layout ? (
          <dl>
            {layout.rows.map((row) =>
              row.value.kind === 'paragraph' ? (
                <div
                  key={row.label}
                  className="flex flex-col gap-1 border-b border-base-300 px-4 py-2.5 text-sm last:border-0"
                >
                  <dt className="text-base-content/70">{row.label}</dt>
                  <dd className="min-w-0 break-words">
                    <Value value={row.value} />
                  </dd>
                </div>
              ) : (
                <Fact key={row.label} label={row.label}>
                  <Value value={row.value} />
                </Fact>
              ),
            )}
          </dl>
        ) : (
          <pre className="max-h-96 overflow-auto p-4 font-mono text-xs">{payloadJson(request)}</pre>
        )}
      </Section>
      {layout?.flags?.map((flag) => (
        <div
          key={flag.message}
          className="flex flex-col gap-1 rounded-box border border-warning/40 bg-warning/10 p-4 text-sm"
        >
          <p className="flex items-start gap-2 font-medium">
            <Warning size={16} className="mt-0.5 shrink-0 text-warning" aria-hidden />
            {flag.message}.
          </p>
          <p className="pl-6 text-base-content/80">
            {flag.reason ? (
              <>
                {t('requests.changeRequestActions.ownersReason')}
                {flag.reason}&rdquo;
              </>
            ) : (
              <span className="text-base-content/60">
                {t('requests.changeRequestActions.noReasonGiven')}
              </span>
            )}
          </p>
        </div>
      ))}
      {/* A set-up's reason is its summary and flags, written by the console: shown above. */}
      {request.reason && !layout?.summary?.length && (
        <Section title={t('requests.changeRequestActions.requestersReason')}>
          <blockquote className="border-l-4 border-primary/40 mx-4 my-3 pl-3 text-sm italic">
            {request.reason}
          </blockquote>
        </Section>
      )}
    </div>
  );
}

function Choice({
  decision,
  chosen,
  onChoose,
}: {
  decision: Decision;
  chosen: boolean;
  onChoose: () => void;
}) {
  const approve = decision === 'APPROVE';
  const ChoiceIcon = approve ? CheckCircle : XCircle;
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onChoose}
      className={cn(
        'flex flex-1 cursor-pointer items-center justify-between rounded-box border px-4 py-3 font-semibold transition-colors',
        approve ? 'text-success' : 'text-error',
        chosen
          ? approve
            ? 'border-2 border-success bg-success/10'
            : 'border-2 border-error bg-error/5'
          : 'border-base-300 hover:bg-base-200/60',
      )}
    >
      {approve
        ? t('requests.changeRequestActions.approve')
        : t('requests.changeRequestActions.reject')}
      <ChoiceIcon size={20} aria-hidden />
    </button>
  );
}

/**
 * One change request on its own page (`/requests/:id`): what it asks for and how it would land, an
 * organization's identity check (eKYC and eKYB) where it has one, and while pending the decision
 * in a side column. `onDone` runs once it is decided.
 */
export function ChangeRequestReview({
  request,
  onDone,
}: {
  request: ChangeRequest;
  onDone: () => void;
}) {
  const { api: client } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const [decision, setDecision] = useState<Decision | null>(null);
  // A reject takes a reason from the list and a note; an approval keeps its free-text reason.
  const [rejectReason, setRejectReason] = useState<ChangeRequestRejectReason | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const pending = request.status === 'PENDING';
  // Approving an application picks its reason from a short list (or writes it under "Khác").
  const application = request.requestType === 'CREATE_ORGANIZATION';
  // Earlier rejected applications with the same CCCD or tax ID (nothing on a first application).
  const applications = usePlatformApplications();
  const priorRejections = new Map(
    (applications.data ?? []).map((application) => [application.id, application.priorRejections]),
  );

  const organization = useOrganization(request.organizationId, true);
  const program = organization.data?.program ?? null;
  const budget = usePartnerBudget(request.organizationId ?? '', program?.status === 'ACTIVE');
  // A higher cap lets more top-ups skip review, so the reviewer sees how fast points are earned.
  const capChange = request.requestType === 'PROGRAM_CAP_CHANGE';
  const earned = useQuery({
    queryKey: ['partners', 'analytics', request.organizationId, BURN_WINDOW_DAYS],
    queryFn: async () => {
      const from = new Date(Date.now() - BURN_WINDOW_DAYS * 86_400_000).toISOString();
      const result = await client.platform.organizationSummary({
        organizationId: request.organizationId!,
        from,
      });
      if (result.error) throw result.error;
      return result.data.circulation.earned;
    },
    enabled: capChange && Boolean(request.organizationId),
    staleTime: 5 * 60_000,
  });
  const layout = reviewLayout(
    request,
    organization.data,
    budget.data,
    earned.isError ? null : earned.data,
  );

  const reviewMutation = useMutation({
    mutationFn: async (
      input:
        | { decision: 'APPROVE'; reason: string }
        | { decision: 'REJECT'; reasonCode: ChangeRequestRejectReason | null; note: string },
    ) => {
      let response;
      if (input.decision === 'APPROVE') {
        if (!input.reason)
          throw new Error(t('requests.changeRequestActions.pleaseEnterAReasonForThis'));
        response = await client.platform.approve({
          id: request.id,
          body: { reason: input.reason },
        });
      } else {
        const problem = reasonProblem(input.reasonCode, input.note);
        if (problem || !input.reasonCode) throw new Error(problem ?? '');
        response = await client.platform.reject({
          id: request.id,
          body: reasonBody(input.reasonCode, input.note),
        });
      }

      if (response.error) throw response.error;
      return response.data;
    },
    onSuccess: async () => {
      setMessage('');
      setDecision(null);
      setRejectReason(null);
      setRejectNote('');

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['requests', 'change-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['partners', 'change-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['partners', 'organizations'] }),
        // An application's decision settles its identity check too: the queue and its badge.
        queryClient.invalidateQueries({ queryKey: verificationKeys.all }),
        ...(request.organizationId
          ? [
              queryClient.invalidateQueries({
                queryKey: ['partners', 'organization', request.organizationId],
              }),
              queryClient.invalidateQueries({
                queryKey: ['partners', 'budget', request.organizationId],
              }),
            ]
          : []),
      ]);
      onDone();
    },
  });

  const choose = (next: Decision) => {
    setDecision(next);
    // An application's reason comes from the list for that decision: picked again.
    if (application) setMessage('');
    reviewMutation.reset();
  };

  const reviewed = request.reviewedAt ?? (pending ? null : request.updatedAt);
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">
              {requestTypeLabel(request.requestType)}
            </h1>
            {layout && (
              <span className={cn('badge font-semibold', TAG_TONES[layout.tag.tone])}>
                {layout.tag.label}
              </span>
            )}
            {pending && (
              <span className="badge badge-warning badge-soft font-semibold">
                {t('requests.changeRequestActions.waitingForReview')}
              </span>
            )}
          </div>
          <p className="text-sm text-base-content/70">
            {request.organizationName
              ? t('requests.changeRequestActions.forOrganizationSentOn', {
                  organization: request.organizationName,
                  on: dateFormat({ day: 'numeric', month: 'short', year: 'numeric' }).format(
                    new Date(request.createdAt),
                  ),
                })
              : t('requests.changeRequestActions.sentOn', {
                  on: dateFormat({ day: 'numeric', month: 'short', year: 'numeric' }).format(
                    new Date(request.createdAt),
                  ),
                })}
          </p>
        </div>
      </header>

      {!pending && <Outcome request={request} />}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <Details request={request} layout={layout} settled={!pending} />
          {/* Applied while the register was down: its name and address come from it before approval. */}
          {pending &&
            request.organizationId &&
            request.requestType === 'CREATE_ORGANIZATION' &&
            organization.data?.organizationType === 'COMPANY' &&
            !organization.data.legalName && (
              <RegisterFill organizationId={request.organizationId} />
            )}
          {/* An application or a change of legal details: what eKYC and eKYB found. */}
          {request.organizationId &&
            (request.requestType === 'CREATE_ORGANIZATION' ||
              request.requestType === 'UPDATE_IDENTITY') && (
              <IdentityCheck
                organizationId={request.organizationId}
                application={pending && request.requestType === 'CREATE_ORGANIZATION'}
                onSentBack={onDone}
              />
            )}
          {/* A founder change: the documents that show it, each opened on request (audited). */}
          {request.requestType === 'TRANSFER_OWNERSHIP' && (
            <FounderChangeDocuments request={request} />
          )}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-(--size-main-toolbar)">
          <Section title={t('requests.changeRequestActions.about')}>
            <dl>
              {request.organizationId && (
                <Fact label={t('requests.changeRequestActions.organization')}>
                  <Link
                    to={`/partners/${request.organizationId}`}
                    className="link link-hover font-medium"
                  >
                    {request.organizationName ?? request.organizationId}
                  </Link>
                  {request.requestType === 'CREATE_ORGANIZATION' && (
                    <PriorRejectionMark
                      className="ml-1.5"
                      rejections={priorRejections.get(request.id)}
                    />
                  )}
                </Fact>
              )}
              <Fact label={t('requests.changeRequestActions.proposedBy')}>
                <span className="font-mono text-xs">{request.requesterEmail}</span>
              </Fact>
              <Fact label={t('requests.changeRequestActions.sent')}>
                {dateTime().format(new Date(request.createdAt))}
              </Fact>
              {reviewed && (
                <Fact
                  label={
                    // Withdrawn by its sender: nobody decided it.
                    request.status === 'CANCELLED'
                      ? t('requests.changeRequestActions.withdrawn')
                      : t('requests.changeRequestActions.decided')
                  }
                >
                  {dateTime().format(new Date(reviewed))}
                </Fact>
              )}
              {request.reviewerEmail && (
                <Fact label={t('requests.changeRequestActions.reviewedBy')}>
                  <span className="font-mono text-xs">{request.reviewerEmail}</span>
                </Fact>
              )}
              <Fact label={t('requests.changeRequestActions.requestId')}>
                <span className="font-mono text-xs break-all">{request.id}</span>
              </Fact>
            </dl>
          </Section>

          {pending && (
            <Section title={t('requests.changeRequestActions.yourDecision')}>
              <div className="flex flex-col gap-3 p-4" aria-busy={reviewMutation.isPending}>
                {/* What to check before deciding this kind of request, such as its legal details. */}
                {layout?.hint && <p className="text-sm font-medium">{layout.hint}</p>}
                {layout && (
                  <p
                    className={cn('text-sm', {
                      'text-warning': layout.effectWarning,
                      'text-base-content/70': !layout.effectWarning,
                    })}
                  >
                    {layout.effect}
                  </p>
                )}
                <div
                  role="group"
                  aria-label={t('requests.changeRequestActions.decision')}
                  className="flex flex-col gap-2"
                >
                  <Choice
                    decision="REJECT"
                    chosen={decision === 'REJECT'}
                    onChoose={() => choose('REJECT')}
                  />
                  <Choice
                    decision="APPROVE"
                    chosen={decision === 'APPROVE'}
                    onChoose={() => choose('APPROVE')}
                  />
                </div>

                {/* A reject takes a reason from OctaP's list (role gaps); approving an application
                    picks from its own short list; any other approval keeps the free text. */}
                {decision === 'REJECT' ? (
                  <ReasonPicker
                    reasons={CHANGE_REQUEST_REJECT_REASONS}
                    label={rejectReasonLabel}
                    value={rejectReason}
                    onChange={setRejectReason}
                    note={rejectNote}
                    onNoteChange={setRejectNote}
                    hint={t('requests.changeRequestActions.rejectReasonHint')}
                    disabled={reviewMutation.isPending}
                  />
                ) : application ? (
                  decision && (
                    <ReasonOptions
                      key={decision}
                      list="approveApplication"
                      label={t('requests.changeRequestActions.messageReason')}
                      onChange={setMessage}
                      disabled={reviewMutation.isPending}
                    />
                  )
                ) : (
                  <label className="flex w-full flex-col gap-2">
                    <span className="font-semibold">
                      {t('requests.changeRequestActions.messageReason')}
                    </span>
                    <textarea
                      className="textarea block min-h-24 w-full"
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      disabled={reviewMutation.isPending}
                      maxLength={1000}
                      placeholder={t('requests.changeRequestActions.explainTheDecision')}
                    />
                  </label>
                )}

                {reviewMutation.isError && (
                  <div className="alert alert-error alert-soft" role="alert">
                    {reviewMutation.error instanceof Error
                      ? reviewMutation.error.message
                      : t('requests.changeRequestActions.couldNotReviewThisRequestPlease')}
                  </div>
                )}

                <div className="flex flex-col gap-2 border-t border-base-300 pt-3">
                  <span
                    className={cn('flex items-center gap-1.5 text-sm', {
                      'text-warning': !decision,
                      'text-success': decision === 'APPROVE',
                      'text-error': decision === 'REJECT',
                    })}
                  >
                    {decision === 'APPROVE' ? (
                      <>
                        <CheckCircle size={16} aria-hidden />
                        {layout?.approveNote ??
                          t('requests.changeRequestActions.appliesOnApproval')}
                      </>
                    ) : decision === 'REJECT' ? (
                      <>
                        <XCircle size={16} aria-hidden />
                        {t('requests.changeRequestActions.rejectedCannotBeReopened')}
                      </>
                    ) : (
                      <>
                        <Info size={16} aria-hidden />
                        {t('requests.changeRequestActions.selectAnOptionToContinue')}
                      </>
                    )}
                  </span>
                  <Button
                    type="button"
                    className={cn('w-full', {
                      'btn-primary': decision === 'APPROVE',
                      'btn-error': decision === 'REJECT',
                    })}
                    disabled={
                      !decision ||
                      (decision === 'REJECT' && !!reasonProblem(rejectReason, rejectNote))
                    }
                    loading={reviewMutation.isPending}
                    onClick={() =>
                      decision === 'APPROVE'
                        ? reviewMutation.mutate({ decision, reason: message.trim() })
                        : decision === 'REJECT' &&
                          reviewMutation.mutate({
                            decision,
                            reasonCode: rejectReason,
                            note: rejectNote,
                          })
                    }
                  >
                    {decision === 'APPROVE'
                      ? t('requests.changeRequestActions.approveRequest')
                      : decision === 'REJECT'
                        ? t('requests.changeRequestActions.rejectRequest')
                        : t('requests.changeRequestActions.confirmDecision')}
                  </Button>
                </div>
              </div>
            </Section>
          )}
        </aside>
      </div>
    </div>
  );
}
