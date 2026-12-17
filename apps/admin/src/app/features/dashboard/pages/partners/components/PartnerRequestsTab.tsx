import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowClockwise, Check, DotsThree, XCircle } from 'phosphor-react';

import { useAuth } from '@octap/shared/authentication';
import { Button, Modal } from '@octap/shared/components';
import { TableCard } from '@/components/shared/TableCard';
import { cn } from '@octap/shared/utils';

import { requestsPath } from '../../requests/queue';
import { REQUEST_STATUS_TONES, requestStatusLabel, requestTypeLabel } from '../../requests/labels';
import type { ChangeRequest } from '../../requests/types';
import {
  usePartnerApplications,
  usePartnerChangeRequests,
  type OrganizationRequest,
} from '../usePartnerDetails';
import { ORGANIZATION_TYPE_LABELS } from '../types';
import { dateFormat, t } from '@octap/shared/i18n';

function RequestStatus({ status }: { status: string }) {
  return (
    <span className={cn('badge badge-soft', REQUEST_STATUS_TONES[status] ?? 'badge-ghost')}>
      {requestStatusLabel(status)}
    </span>
  );
}

/**
 * The organization's requests: the change requests about it, reviewed here as on Requests, and
 * the application that asked for it, while there is one.
 */
export function PartnerRequestsTab({ organizationId }: { organizationId: string }) {
  const requests = usePartnerChangeRequests(organizationId);
  const applications = usePartnerApplications(organizationId);
  const sorted = [...(requests.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="flex flex-col gap-3">
      {!!applications.data?.length && (
        <ApplicationsSection organizationId={organizationId} applications={applications.data} />
      )}

      <section className="rounded-box border border-base-300 bg-base-100 p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              {t('partners.partnerRequestsTab.changeRequests')}
            </h2>
            <p className="text-sm text-base-content/60">
              {t('partners.partnerRequestsTab.whatTheOwnerProposedAndHow')}
            </p>
          </div>
          <Button
            icon={ArrowClockwise}
            className="btn-outline btn-sm"
            loading={requests.isFetching}
            onClick={() => void requests.refetch()}
          >
            {t('partners.partnerRequestsTab.reload')}
          </Button>
        </div>

        {requests.isPending ? (
          <div className="flex items-center gap-3 py-6 text-sm text-base-content/70">
            <span className="loading loading-spinner" />
            {t('partners.partnerRequestsTab.loadingChangeRequests')}
          </div>
        ) : requests.isError ? (
          <p className="py-3 text-sm text-error">
            {requests.error instanceof Error
              ? requests.error.message
              : t('partners.partnerRequestsTab.couldNotLoadChangeRequests')}
          </p>
        ) : (
          <TableCard<ChangeRequest>
            data={sorted}
            emptyMessage={t('partners.partnerRequestsTab.noChangeRequestsForThisOrganization')}
            columns={[
              {
                accessorKey: 'requestType',
                header: () => t('partners.partnerRequestsTab.request'),
                cell: ({ row }) => (
                  <div className="py-1">
                    <div className="font-semibold">
                      {requestTypeLabel(row.original.requestType)}
                    </div>
                    <div className="font-mono text-xs text-base-content/60">
                      {row.original.id.slice(0, 8)}
                    </div>
                  </div>
                ),
              },
              {
                accessorKey: 'requesterEmail',
                header: () => t('partners.partnerRequestsTab.proposedBy'),
                cell: ({ row }) => (
                  <div className="py-1">
                    <div>{row.original.requesterEmail}</div>
                    <div className="max-w-64 truncate text-xs text-base-content/60">
                      {row.original.reason || t('partners.partnerRequestsTab.noReasonGiven')}
                    </div>
                  </div>
                ),
              },
              {
                accessorKey: 'createdAt',
                header: () => t('partners.partnerRequestsTab.sent'),
                cell: ({ getValue }) =>
                  dateFormat({
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hourCycle: 'h23',
                  }).format(new Date(getValue<string>())),
              },
              {
                accessorKey: 'status',
                header: () => t('partners.partnerRequestsTab.status'),
                cell: ({ row }) => (
                  <div className="flex items-center justify-between gap-3">
                    <RequestStatus status={row.original.status} />
                    <Link
                      to={requestsPath({
                        id: row.original.id,
                        from: `/partners/${organizationId}/requests`,
                      })}
                      className={cn(
                        'btn btn-sm',
                        row.original.status === 'PENDING' ? 'btn-outline' : 'btn-ghost',
                      )}
                    >
                      {row.original.status === 'PENDING'
                        ? t('requests.changeRequestActions.actions')
                        : t('requests.changeRequestActions.view')}
                    </Link>
                  </div>
                ),
              },
            ]}
          />
        )}
      </section>
    </div>
  );
}

/** The application that asked for this organization: approved or rejected here. */
function ApplicationsSection({
  organizationId,
  applications,
}: {
  organizationId: string;
  applications: OrganizationRequest[];
}) {
  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-4">
      <h2 className="mb-3 text-base font-semibold">
        {t('partners.partnerRequestsTab.application')}
      </h2>
      <TableCard<OrganizationRequest>
        data={applications}
        emptyMessage={t('partners.partnerRequestsTab.noApplicationForThisOrganization')}
        columns={[
          {
            accessorKey: 'id',
            header: () => t('partners.partnerRequestsTab.applicant'),
            cell: ({ row }) => (
              <div>
                <div>
                  {row.original.initialOwnerName ||
                    t('partners.partnerRequestsTab.unknownApplicant')}
                </div>
                <div className="text-xs text-base-content/60">{row.original.applicantEmail}</div>
              </div>
            ),
          },
          {
            accessorKey: 'organizationType',
            header: () => t('partners.partnerRequestsTab.organizationType'),
            cell: ({ getValue }) => {
              const type = getValue<string | null>();
              return type
                ? (ORGANIZATION_TYPE_LABELS[type] ?? type)
                : t('partners.partnerRequestsTab.unknown');
            },
          },
          {
            accessorKey: 'createdAt',
            header: () => t('partners.partnerRequestsTab.submitted'),
            cell: ({ getValue }) =>
              dateFormat({
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hourCycle: 'h23',
              }).format(new Date(getValue<string>())),
          },
          {
            accessorKey: 'status',
            header: () => t('partners.partnerRequestsTab.statusReason'),
            cell: ({ row }) => (
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <RequestStatus status={row.original.status} />
                  <div className="mt-1 text-xs text-base-content/70">
                    {row.original.reason ?? t('partners.partnerRequestsTab.notProvided')}
                  </div>
                </div>
                <OrganizationRequestActions
                  request={row.original}
                  organizationId={organizationId}
                />
              </div>
            ),
          },
        ]}
      />
    </section>
  );
}

function OrganizationRequestActions({
  request,
  organizationId,
}: {
  request: OrganizationRequest;
  organizationId: string;
}) {
  const { api: client } = useAuth();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [activeAction, setActiveAction] = useState<'APPROVE' | 'REJECT' | null>(null);

  const reviewMutation = useMutation({
    mutationFn: async (input: { action: 'APPROVE' | 'REJECT'; message: string }) => {
      const response =
        input.action === 'APPROVE'
          ? await client.platform.approveOrganizationRequests({
              id: request.id,
              body: { reason: input.message },
            })
          : await client.platform.rejectOrganizationRequests({
              id: request.id,
              body: { reason: input.message },
            });

      if (response.error) throw response.error;
      return response.data;
    },
    onSuccess: async () => {
      setIsOpen(false);
      setActiveAction(null);
      setMessage('');
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['partners', 'organization-requests', organizationId],
        }),
        queryClient.invalidateQueries({ queryKey: ['requests', 'change-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['partners', 'organization', organizationId] }),
        queryClient.invalidateQueries({ queryKey: ['partners', 'organizations'] }),
      ]);
    },
  });

  const isPending = reviewMutation.isPending;
  const closeModal = () => {
    if (isPending) return;
    setIsOpen(false);
    setActiveAction(null);
    setMessage('');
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
        {t('partners.partnerRequestsTab.actions')}
      </Button>

      <Modal
        open={isOpen}
        onOpenChange={(open) => !open && closeModal()}
        size="xl"
        title={t('partners.partnerRequestsTab.reviewOrganizationRequest')}
        description={
          <>
            {t('partners.partnerRequestsTab.chooseWhetherToApproveOrReject')}{' '}
            <strong>{request.initialOwnerName || request.applicantEmail}</strong>.
          </>
        }
        footer={
          <>
            <Button type="button" className="btn-ghost" disabled={isPending} onClick={closeModal}>
              {t('partners.partnerRequestsTab.cancel')}
            </Button>
            <Button
              type="button"
              className="btn-error btn-outline"
              icon={XCircle}
              disabled={!message.trim() || isPending}
              loading={isPending && activeAction === 'REJECT'}
              onClick={() => {
                setActiveAction('REJECT');
                reviewMutation.mutate({ action: 'REJECT', message: message.trim() });
              }}
            >
              {t('partners.partnerRequestsTab.reject')}
            </Button>
            <Button
              type="button"
              className="btn-success"
              icon={Check}
              disabled={!message.trim() || isPending}
              loading={isPending && activeAction === 'APPROVE'}
              onClick={() => {
                setActiveAction('APPROVE');
                reviewMutation.mutate({ action: 'APPROVE', message: message.trim() });
              }}
            >
              {t('partners.partnerRequestsTab.approve')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4" aria-busy={isPending}>
          <label className="flex w-full flex-col gap-2">
            <span className="font-medium">{t('partners.partnerRequestsTab.message')}</span>
            <textarea
              className="textarea textarea-bordered min-h-24 w-full"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              disabled={isPending}
              maxLength={1000}
              placeholder={t('partners.partnerRequestsTab.addAMessageExplainingYourDecision')}
            />
          </label>

          {reviewMutation.isError && (
            <div className="alert alert-error" role="alert">
              {reviewMutation.error instanceof Error
                ? reviewMutation.error.message
                : t('partners.partnerRequestsTab.couldNotReviewThisRequestPlease')}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
