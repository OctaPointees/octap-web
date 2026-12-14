import { useState } from 'react';
import { requestTypeLabel } from '../labels';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { CheckCircle, Info, Prohibit, Warning, XCircle } from 'phosphor-react';
import { IdentityCheck } from './IdentityCheck';
import { FounderChangeDocuments } from './FounderChangeDocuments';
import { RegisterFill } from './RegisterFill';

import { useAuth } from '@octap/shared/authentication';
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
import { dateFormat, t } from '@octap/shared/i18n';

type Decision = 'APPROVE' | 'REJECT';

/** How a settled request ended, for the dialog that only shows it. */
function Outcome({ request }: { request: ChangeRequest }) {
  const when = request.reviewedAt ?? request.updatedAt;
  const on = format(when, "d MMM yyyy 'at' HH:mm");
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
            title: t('requests.changeRequestActions.cancelled'),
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

/** The request's details, who asked and why, and what approving does. */
function Summary({
  request,
  layout,
  settled,
}: {
  request: ChangeRequest;
  layout: ReviewLayout | null;
  /** Decided already: "current" values are today's, not those at the time. */
  settled: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-box border border-base-300 bg-base-200/50 p-3 text-sm">
      {!!layout?.summary?.length && (
        <ul className="flex flex-col gap-1.5 border-b border-base-300 pb-3">
          {layout.summary.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {layout ? (
        <dl className="flex flex-col gap-2">
          {layout.rows.map((row) =>
            row.value.kind === 'paragraph' ? (
              <div key={row.label} className="flex flex-col gap-1">
                <dt className="text-base-content/70">{row.label}</dt>
                <dd className="min-w-0 break-words">
                  <Value value={row.value} />
                </dd>
              </div>
            ) : (
              <div key={row.label} className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-base-content/70">{row.label}</dt>
                <dd className="min-w-0 break-words">
                  <Value value={row.value} />
                </dd>
              </div>
            ),
          )}
        </dl>
      ) : (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-base-content/60">
            {t('requests.changeRequestActions.requestDetails')}
          </span>
          <pre className="max-h-64 overflow-auto rounded-field border border-base-300 bg-base-100 p-3 font-mono text-xs">
            {payloadJson(request)}
          </pre>
        </div>
      )}
      {layout?.flags?.map((flag) => (
        <div
          key={flag.message}
          className="flex flex-col gap-1 rounded-box border border-warning/40 bg-warning/10 p-3"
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
      <div className="flex flex-col gap-1 border-t border-base-300 pt-3">
        <p>
          {t('requests.changeRequestActions.proposedBy')}{' '}
          <span className="font-mono text-base-content/80">{request.requesterEmail}</span>
          {/* A set-up's reason is its summary and flags, written by the console: shown above. */}
          {request.reason && !layout?.summary?.length && <>: &ldquo;{request.reason}&rdquo;</>}
        </p>
        {layout && !settled && (
          <p className={layout.effectWarning ? 'text-warning' : 'text-base-content/70'}>
            {layout.effect}
          </p>
        )}
        {layout && settled && (
          <p className="text-xs text-base-content/60">
            {t('requests.changeRequestActions.earlierValuesAreAsTheyWere')}
          </p>
        )}
      </div>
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
 * One change request on its own page (`/requests/:id`), inside the dashboard: its details, an
 * organization's identity check (eKYC and eKYB) where it has one, and, while pending, the
 * decision. `onDone` runs once it is decided, or when the System Admin leaves without deciding.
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
  const isOpen = true;
  const [message, setMessage] = useState('');
  const [decision, setDecision] = useState<Decision | null>(null);
  const pending = request.status === 'PENDING';

  const organization = useOrganization(request.organizationId, isOpen);
  const program = organization.data?.program ?? null;
  const budget = usePartnerBudget(
    request.organizationId ?? '',
    isOpen && program?.status === 'ACTIVE',
  );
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
    enabled: isOpen && capChange && Boolean(request.organizationId),
    staleTime: 5 * 60_000,
  });
  const layout = reviewLayout(
    request,
    organization.data,
    budget.data,
    earned.isError ? null : earned.data,
  );

  const reviewMutation = useMutation({
    mutationFn: async (input: { decision: Decision; reason: string }) => {
      if (!input.reason)
        throw new Error(t('requests.changeRequestActions.pleaseEnterAReasonForThis'));

      const response =
        input.decision === 'APPROVE'
          ? await client.platform.approve({ id: request.id, body: { reason: input.reason } })
          : await client.platform.reject({ id: request.id, body: { reason: input.reason } });

      if (response.error) throw response.error;
      return response.data;
    },
    onSuccess: async () => {
      setMessage('');
      setDecision(null);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['requests', 'change-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['partners', 'change-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['partners', 'organizations'] }),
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

  const leave = () => {
    if (reviewMutation.isPending) return;
    onDone();
  };

  const choose = (next: Decision) => {
    setDecision(next);
    reviewMutation.reset();
  };

  return (
    <article className="flex max-w-3xl flex-col gap-4" aria-busy={reviewMutation.isPending}>
      <header className="flex flex-col gap-1">
        <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
          <span className="contents">
            {pending
              ? t('requests.changeRequestActions.reviewChangeRequest')
              : t('requests.changeRequestActions.changeRequest')}
            {layout && (
              <span className={cn('badge badge-sm font-semibold', TAG_TONES[layout.tag.tone])}>
                {layout.tag.label}
              </span>
            )}
          </span>
        </h2>
        <p className="text-sm text-base-content/70">
          <>
            {requestTypeLabel(request.requestType)}
            {request.organizationName && (
              <>
                {' '}
                {t('requests.changeRequestActions.for')}{' '}
                <span className="text-base-content">{request.organizationName}</span>
              </>
            )}
            .{' '}
            {pending
              ? (layout?.hint ?? t('requests.changeRequestActions.addAMessageForYourDecision'))
              : t('requests.changeRequestActions.sentCreatedat', {
                  createdAt: dateFormat({
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  }).format(new Date(request.createdAt)),
                })}
          </>
        </p>
      </header>
      <div className="flex flex-col gap-4">
        {!pending && <Outcome request={request} />}
        <Summary request={request} layout={layout} settled={!pending} />
        {/* Applied while the register was down: its name and address come from it before approval. */}
        {pending &&
          request.organizationId &&
          request.requestType === 'CREATE_ORGANIZATION' &&
          organization.data?.organizationType === 'COMPANY' &&
          !organization.data.legalName && <RegisterFill organizationId={request.organizationId} />}
        {/* An application or a change of legal details: what eKYC and eKYB found. */}
        {request.organizationId &&
          (request.requestType === 'CREATE_ORGANIZATION' ||
            request.requestType === 'UPDATE_IDENTITY') && (
            <IdentityCheck organizationId={request.organizationId} />
          )}
        {/* A founder change: the documents that show it, each opened on request (audited). */}
        {request.requestType === 'TRANSFER_OWNERSHIP' && (
          <FounderChangeDocuments request={request} />
        )}

        {pending && (
          <>
            <div
              role="group"
              aria-label={t('requests.changeRequestActions.decision')}
              className="flex gap-3"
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

            <label className="flex w-full flex-col gap-2">
              <span className="font-semibold">
                {t('requests.changeRequestActions.messageReason')}
              </span>
              <textarea
                className="textarea block min-h-20 w-full"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                disabled={reviewMutation.isPending}
                maxLength={1000}
                placeholder={t('requests.changeRequestActions.explainTheDecision')}
              />
            </label>
          </>
        )}

        {reviewMutation.isError && (
          <div className="alert alert-error alert-soft" role="alert">
            {reviewMutation.error instanceof Error
              ? reviewMutation.error.message
              : t('requests.changeRequestActions.couldNotReviewThisRequestPlease')}
          </div>
        )}
      </div>
      <footer className="sticky bottom-0 flex justify-end border-t border-base-300 bg-base-100 py-3">
        {!pending ? (
          <Button type="button" className="btn-ghost" onClick={leave}>
            {t('requests.changeRequestActions.close')}
          </Button>
        ) : (
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            <span
              className={cn('mr-auto flex items-center gap-1.5 text-sm', {
                'text-warning': !decision,
                'text-success': decision === 'APPROVE',
                'text-error': decision === 'REJECT',
              })}
            >
              {decision === 'APPROVE' ? (
                <>
                  <CheckCircle size={16} aria-hidden />
                  {layout?.approveNote ?? t('requests.changeRequestActions.appliesOnApproval')}
                </>
              ) : decision === 'REJECT' ? (
                <>
                  <XCircle size={16} aria-hidden />
                  {t('requests.changeRequestActions.requesterWillBeNotified')}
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
              className="btn-ghost"
              disabled={reviewMutation.isPending}
              onClick={leave}
            >
              {t('requests.changeRequestActions.cancel')}
            </Button>
            <Button
              type="button"
              className={cn({
                'btn-primary': decision === 'APPROVE',
                'btn-error': decision === 'REJECT',
              })}
              disabled={!decision}
              loading={reviewMutation.isPending}
              onClick={() =>
                decision && reviewMutation.mutate({ decision, reason: message.trim() })
              }
            >
              {decision === 'APPROVE'
                ? t('requests.changeRequestActions.approveRequest')
                : decision === 'REJECT'
                  ? t('requests.changeRequestActions.rejectRequest')
                  : t('requests.changeRequestActions.confirmDecision')}
            </Button>
          </div>
        )}
      </footer>
    </article>
  );
}
