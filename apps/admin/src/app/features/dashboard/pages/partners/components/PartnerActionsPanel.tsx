import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArchiveBox,
  ArrowSquareOut,
  Gift,
  Info,
  ListChecks,
  PauseCircle,
  PencilSimple,
  PlayCircle,
  Activity,
  type Icon,
} from 'phosphor-react';
import type { PlatformOrganizationsDetailResponse } from '@octap/internal-sdk';

import { Field } from '@/components/shared/Field';
import { useAuth } from '@octap/shared/authentication';
import { Button, Modal, useExitValue } from '@octap/shared/components';

import { useOrganizationLicense } from '../../billing/hooks';
import { GrantDialog } from '../../billing/licenses/LicenseDetailPage';

type Organization = PlatformOrganizationsDetailResponse;

type PartnerAction = 'EDIT' | 'SUSPEND' | 'REINSTATE' | 'ARCHIVE';

interface ActionForm {
  action: PartnerAction;
  reason: string;
  name: string;
}

const ACTION_LABELS: Record<PartnerAction, string> = {
  EDIT: 'Rename Organization',
  SUSPEND: 'Suspend Organization',
  REINSTATE: 'Reinstate Organization',
  ARCHIVE: 'Archive Organization',
};

/**
 * A page of the organization in Observability, scoped to it. Reading it is recorded in the
 * organization's audit log, so it opens only when asked for.
 */
function LoggedLink({
  to,
  icon: LinkIcon,
  children,
}: {
  to: string;
  icon: Icon;
  children: ReactNode;
}) {
  return (
    <Link to={to} className="btn btn-ghost btn-block justify-start gap-2 font-normal">
      <LinkIcon size={18} aria-hidden />
      <span className="flex-1 text-left">{children}</span>
      <span className="badge badge-ghost badge-xs">Logged</span>
      <ArrowSquareOut size={14} aria-hidden className="opacity-60" />
    </Link>
  );
}

/** The side column's actions: grant a license, propose a change, open the logged views. */
export function PartnerActionsPanel({ org }: { org: Organization }) {
  const id = org.id;
  const { api: client } = useAuth();
  const queryClient = useQueryClient();
  const [activeAction, setActiveAction] = useState<PartnerAction | null>(null);
  const action = useExitValue(activeAction);
  const [reason, setReason] = useState('');
  const [name, setName] = useState('');
  const [granting, setGranting] = useState(false);
  const license = useOrganizationLicense(id);
  const actionMutation = useMutation({
    mutationFn: async (form: ActionForm) => {
      const requestType =
        form.action === 'EDIT'
          ? 'UPDATE_PROFILE'
          : form.action === 'ARCHIVE'
            ? 'DEACTIVATE'
            : form.action;
      const response = await client.platform.propose({
        organizationId: id,
        body: {
          requestType,
          reason: form.reason.trim(),
          payload: form.action === 'EDIT' ? { name: form.name.trim() } : {},
        },
      });
      if (response.error) throw response.error;
      return response.data;
    },
    onSuccess: async () => {
      setActiveAction(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['partners', 'organization', id] }),
        queryClient.invalidateQueries({ queryKey: ['partners', 'organizations'] }),
        queryClient.invalidateQueries({ queryKey: ['partners', 'organization-requests', id] }),
        queryClient.invalidateQueries({ queryKey: ['requests', 'change-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['partners', 'change-requests', id] }),
      ]);
    },
  });

  const resetForm = () => {
    setActiveAction(null);
    setReason('');
    setName('');
    actionMutation.reset();
  };

  const openAction = (action: PartnerAction) => {
    actionMutation.reset();
    setReason('');
    setName(org.name);
    setActiveAction(action);
  };

  const canSubmit =
    activeAction === 'EDIT' ? Boolean(name.trim() && reason.trim()) : Boolean(reason.trim());
  const isPending = actionMutation.isPending;

  const archived = org.status === 'ARCHIVED';
  const licensable = org.status === 'ACTIVE' || org.status === 'SUSPENDED';

  return (
    <>
      <section className="flex flex-col gap-2">
        {licensable && (
          <Button
            type="button"
            icon={Gift}
            className="btn-primary btn-block"
            onClick={() => setGranting(true)}
          >
            Grant / renew license
          </Button>
        )}

        {archived ? (
          <p className="flex items-start gap-2 p-2 text-xs opacity-70">
            <Info size={16} className="mt-px shrink-0" aria-hidden />
            Archived: no further changes can be proposed.
          </p>
        ) : (
          <fieldset className="flex flex-col gap-2">
            <legend className="mt-2 mb-1.5 text-sm font-medium opacity-70">Propose change</legend>
            <Button
              type="button"
              icon={PencilSimple}
              className="btn-block"
              onClick={() => openAction('EDIT')}
            >
              Rename organization
            </Button>
            {org.status === 'ACTIVE' && (
              <Button
                type="button"
                icon={PauseCircle}
                className="btn-block text-warning"
                onClick={() => openAction('SUSPEND')}
              >
                Suspend organization
              </Button>
            )}
            {/* A suspended organization comes back the same way it left: a reviewed request. */}
            {org.status === 'SUSPENDED' && (
              <Button
                type="button"
                icon={PlayCircle}
                className="btn-block text-success"
                onClick={() => openAction('REINSTATE')}
              >
                Reinstate organization
              </Button>
            )}
            <Button
              type="button"
              icon={ArchiveBox}
              className="btn-block text-error"
              onClick={() => openAction('ARCHIVE')}
            >
              Archive organization
            </Button>
            <p className="flex items-start gap-2 p-2 text-xs opacity-70">
              <Info size={16} className="mt-px shrink-0" aria-hidden />
              <span>
                Each change is a request a System Admin reviews in{' '}
                <Link className="link" to="/requests">
                  Requests
                </Link>
                . The Owner proposes the loyalty program&apos;s terms.
              </span>
            </p>
          </fieldset>
        )}

        <fieldset className="flex flex-col gap-2">
          <legend className="mt-2 mb-1.5 text-sm font-medium opacity-70">Logged views</legend>
          <LoggedLink to={`/observability/requests?organization=${id}`} icon={Activity}>
            API traffic
          </LoggedLink>
          <LoggedLink to={`/observability/audit-log?organization=${id}`} icon={ListChecks}>
            Audit log
          </LoggedLink>
          <p className="px-2 text-xs opacity-60">
            Opening these is recorded in the organization&apos;s audit log.
          </p>
        </fieldset>
      </section>

      <GrantDialog
        open={granting}
        onOpenChange={setGranting}
        organizationId={id}
        current={license.data?.license ?? null}
      />

      <Modal
        open={!!activeAction}
        onOpenChange={(open) => !open && !isPending && resetForm()}
        size="xl"
        title={action && `${ACTION_LABELS[action]}?`}
        description={
          action && (
            <>
              {'Confirm this action for '}
              <strong>{org.name}</strong>.{' A reason is required for the governance request.'}
            </>
          )
        }
        footer={
          action && (
            <>
              <Button type="button" className="btn-ghost" disabled={isPending} onClick={resetForm}>
                Cancel
              </Button>
              <Button
                type="button"
                className={
                  action === 'ARCHIVE'
                    ? 'btn-error'
                    : action === 'SUSPEND'
                      ? 'btn-warning'
                      : action === 'REINSTATE'
                        ? 'btn-success'
                        : 'btn-primary'
                }
                disabled={!canSubmit || isPending}
                onClick={() =>
                  actionMutation.mutate({
                    action: action,
                    reason,
                    name,
                  })
                }
                loading={isPending}
              >
                Confirm {ACTION_LABELS[action].replace(' Organization', '').toLowerCase()}
              </Button>
            </>
          )
        }
      >
        {action && (
          <div aria-busy={isPending}>
            {action === 'EDIT' && (
              <div className="mt-4 w-full">
                <Field
                  label="Organization name"
                  control={[name, setName]}
                  disabled={isPending}
                  maxLength={200}
                  placeholder="Enter the organization name"
                />
              </div>
            )}

            {
              <label className="mt-4 flex w-full flex-col gap-2">
                <span className="font-medium">Reason</span>
                <textarea
                  className="textarea textarea-bordered min-h-24 w-full"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  disabled={isPending}
                  maxLength={1000}
                  placeholder="Enter the reason for this request"
                />
              </label>
            }

            {actionMutation.isError && (
              <div className="alert alert-error mt-4" role="alert">
                {actionMutation.error instanceof Error
                  ? actionMutation.error.message
                  : 'The organization action failed. Please try again.'}
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
