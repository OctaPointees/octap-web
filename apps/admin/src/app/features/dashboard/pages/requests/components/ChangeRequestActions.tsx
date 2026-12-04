import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, DotsThree, Info, Minus, X } from 'phosphor-react';

import { useAuth } from '@octap/shared/authentication';

import type { ChangeRequest } from '../types';
import {
  BURN_WINDOW_DAYS,
  capUsage,
  currentTerms,
  isProgramRequestType,
  percentFromBps,
  programTerms,
  salesForPoints,
} from '../program';

const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

/**
 * What the proposed budget and cap mean in member purchases at the program's earn rate, the same
 * lines the Owner saw when choosing them (core #153).
 */
function salesLines(
  type: string,
  payload: unknown,
  programBps: number | null,
): { label: string; value: string }[] {
  const value = (payload ?? {}) as Record<string, unknown>;
  const bps = type === 'PROVISION_PROGRAM' ? value.earnBps : programBps;
  if (typeof bps !== 'number' || bps <= 0) return [];
  const line = (label: string, key: string) => {
    const points = value[key];
    if (typeof points !== 'number') return null;
    return {
      label,
      value: `≈ ${vnd.format(salesForPoints(points, bps)!)} of member purchases at ${percentFromBps(bps)}`,
    };
  };
  return [line('Budget', 'totalBudget'), line('Budget cap', 'budgetCap')].filter(
    (row): row is { label: string; value: string } => row !== null,
  );
}
import { usePartnerBudget } from '../../partners/usePartnerBudget';
import { Button, Modal } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';

/**
 * The Owner's proposed terms against what the organization has now, with its budget, so the System
 * Admin reviews a change rather than a bare number.
 */
function ProgramReview({ request }: { request: ChangeRequest }) {
  const { api: client } = useAuth();
  const organizationId = request.organizationId ?? '';
  const organization = useQuery({
    queryKey: ['partners', 'organization', organizationId],
    queryFn: async () => {
      const result = await client.platform.detailOrganizations({ id: organizationId });
      if (result.error) throw result.error;
      return result.data;
    },
    enabled: Boolean(organizationId),
    staleTime: 60_000,
  });
  const program = organization.data?.program ?? null;
  const budget = usePartnerBudget(organizationId, program?.status === 'ACTIVE');
  const capChange = request.requestType === 'PROGRAM_CAP_CHANGE';
  // A higher cap lets more top-ups skip review, so the reviewer sees how the budget is being used.
  const earned = useQuery({
    queryKey: ['partners', 'analytics', organizationId, BURN_WINDOW_DAYS],
    queryFn: async () => {
      const from = new Date(Date.now() - BURN_WINDOW_DAYS * 86_400_000).toISOString();
      const result = await client.platform.organizationSummary({ organizationId, from });
      if (result.error) throw result.error;
      return result.data.circulation.earned;
    },
    enabled: capChange && Boolean(organizationId),
    staleTime: 5 * 60_000,
  });
  const usage =
    capChange && budget.data
      ? capUsage(
          budget.data,
          earned.isError ? null : (earned.data ?? null),
          typeof (request.payload as { budgetCap?: unknown } | null)?.budgetCap === 'number'
            ? (request.payload as { budgetCap: number }).budgetCap
            : null,
        )
      : null;
  const now = currentTerms(program, budget.data ?? null);
  const sales = salesLines(request.requestType, request.payload, program?.earnBps ?? null);
  const terms = programTerms(request.requestType, request.payload);
  const compare = terms.some((term) => now[term.label]);

  return (
    <div className="mt-4 rounded-box border border-base-300 p-3 text-sm">
      <table className="w-full">
        {compare && (
          <thead>
            <tr className="text-left text-xs opacity-60">
              <th className="pb-1 font-normal">Term</th>
              <th className="pb-1 font-normal">Now</th>
              <th className="pb-1 text-right font-normal">Requested</th>
            </tr>
          </thead>
        )}
        <tbody>
          {terms.map((term) => (
            <tr key={term.label}>
              <th scope="row" className="py-0.5 pr-3 text-left font-normal opacity-70">
                {term.label}
              </th>
              {compare && (
                <td className="py-0.5 pr-3 tabular-nums opacity-70">{now[term.label] ?? '-'}</td>
              )}
              <td className="py-0.5 text-right font-medium">{term.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {sales.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-xs opacity-70">
          {sales.map((row) => (
            <li key={row.label}>
              {row.label}: {row.value}
            </li>
          ))}
        </ul>
      )}
      {capChange && (
        <div className="mt-3 border-t border-base-300 pt-2">
          <p className="mb-1 text-xs font-medium opacity-70">Budget usage</p>
          {usage && (!earned.isPending || earned.isError) ? (
            <table className="w-full">
              <tbody>
                {usage.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="py-0.5 pr-3 text-left font-normal opacity-70">
                      {row.label}
                    </th>
                    <td className="py-0.5 text-right tabular-nums">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs opacity-60">
              {budget.isError ? 'The budget could not be read.' : 'Loading the budget...'}
            </p>
          )}
        </div>
      )}
      {!program && request.requestType === 'PROVISION_PROGRAM' && (
        <p className="mt-2 text-xs opacity-60">The organization has no program yet.</p>
      )}
      <p className="mt-2 border-t border-base-300 pt-2 text-xs opacity-75">
        Proposed by {request.requesterEmail}
        {request.reason && <>: &ldquo;{request.reason}&rdquo;</>}
      </p>
      <p className="mt-2 text-xs opacity-60">
        {capChange
          ? 'Approving raises the cap at once. Top-ups up to it then apply without review.'
          : 'Approving queues it on the blockchain. A failure there is reported back to the Owner.'}
      </p>
    </div>
  );
}

export function ChangeRequestActions({ request }: { request: ChangeRequest }) {
  const { api: client } = useAuth();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [action, setAction] = useState<'APPROVE' | 'REJECT' | null>(null);

  const reviewMutation = useMutation({
    mutationFn: async (input: { action: 'APPROVE' | 'REJECT'; reason: string }) => {
      if (!input.reason) {
        throw new Error('Please enter a reason for this decision!');
      }

      const response =
        input.action === 'APPROVE'
          ? await client.platform.approve({ id: request.id, body: { reason: input.reason } })
          : await client.platform.reject({ id: request.id, body: { reason: input.reason } });

      if (response.error) throw response.error;
      return response.data;
    },
    onSuccess: async () => {
      setIsOpen(false);
      setMessage('');
      setAction(null);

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
    },
  });

  const closeModal = () => {
    if (reviewMutation.isPending) return;
    setIsOpen(false);
    setMessage('');
    setAction(null);
    reviewMutation.reset();
  };

  return (
    <>
      <Button
        type="button"
        icon={DotsThree}
        className="btn-sm btn-outline"
        disabled={request.status !== 'PENDING'}
        onClick={() => {
          reviewMutation.reset();
          setMessage('');
          setIsOpen(true);
        }}
      >
        Actions
      </Button>

      <Modal
        open={isOpen}
        onOpenChange={(open) => !open && closeModal()}
        title="Review change request"
        description={
          <>
            {request.requestType.replaceAll('_', ' ')}
            {request.organizationName ? ` for ${request.organizationName}` : ''}. Add a message for
            your decision.
          </>
        }
        footer={
          <div className="flex w-full flex-col gap-2">
            {action ? (
              <Button
                type="button"
                className={cn('btn-soft', action === 'APPROVE' ? 'btn-success' : 'btn-error')}
                disabled={reviewMutation.isPending}
                icon={action === 'APPROVE' ? Check : X}
                loading={reviewMutation.isPending}
                onClick={() => {
                  reviewMutation.mutate({ action, reason: message.trim() });
                }}
              >
                Confirm {action.toLowerCase()}
              </Button>
            ) : (
              <div className="alert alert-soft alert-warning justify-between">
                Please select an option
                <Info size="1.5em" />
              </div>
            )}

            <Button
              type="button"
              className="btn-ghost"
              disabled={reviewMutation.isPending}
              onClick={closeModal}
              icon={Minus}
            >
              Cancel
            </Button>
          </div>
        }
      >
        <div aria-busy={reviewMutation.isPending}>
          {isProgramRequestType(request.requestType) && <ProgramReview request={request} />}
          <div className="mt-4 flex w-full flex-col gap-2">
            <span className="font-medium">Request action</span>

            <div className="flex *:flex-1 gap-2">
              <Button
                type="button"
                className={cn('btn-error', { 'btn-soft': action !== 'REJECT' })}
                icon={X}
                onClick={() => setAction('REJECT')}
              >
                Reject
              </Button>
              <Button
                type="button"
                className={cn('btn-success', { 'btn-soft': action !== 'APPROVE' })}
                icon={Check}
                onClick={() => setAction('APPROVE')}
              >
                Approve
              </Button>
            </div>
          </div>

          <label className="mt-4 flex w-full flex-col gap-2">
            <span className="font-medium">Message / Reason</span>
            <textarea
              className="textarea textarea-bordered min-h-24 w-full block"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              disabled={reviewMutation.isPending}
              maxLength={1000}
              placeholder="Explain the decision"
            />
          </label>

          {reviewMutation.isError && (
            <div className="alert alert-error mt-4" role="alert">
              {reviewMutation.error instanceof Error
                ? reviewMutation.error.message
                : 'Could not review this request. Please try again.'}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
