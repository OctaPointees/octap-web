import { useState } from 'react';
import { useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArchiveBox, PauseCircle, PencilSimple } from 'phosphor-react';

import { Field } from '@/components/shared/Field';
import { useAuth } from '@octap/shared/authentication';
import { Button, Modal, useExitValue } from '@octap/shared/components';

/**
 * A System Admin's own actions on an organization, each a governance request. Setting up the loyalty
 * program is not one of them: its terms are the merchant's, so the Owner proposes them
 * (`PROVISION_PROGRAM`) and a System Admin approves or rejects that request in the change-request queue.
 */
type PartnerAction = 'EDIT' | 'SUSPEND' | 'ARCHIVE';

interface ActionForm {
  action: PartnerAction;
  reason: string;
  name: string;
}

const ACTION_LABELS: Record<PartnerAction, string> = {
  EDIT: 'Edit Organization',
  SUSPEND: 'Suspend Organization',
  ARCHIVE: 'Archive Organization',
};

export function PartnerActionsPanel() {
  const { id } = useParams<{ id: string }>();
  const { api: client } = useAuth();
  const queryClient = useQueryClient();
  const [activeAction, setActiveAction] = useState<PartnerAction | null>(null);
  const action = useExitValue(activeAction);
  const [reason, setReason] = useState('');
  const [name, setName] = useState('');

  const organizationQuery = useQuery({
    queryKey: ['partners', 'organization', id],
    queryFn: async () => {
      if (!id) throw new Error('Organization ID is missing');
      const response = await client.platform.detailOrganizations({ id });
      if (response.error) throw response.error;
      return response.data;
    },
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
  });

  const actionMutation = useMutation({
    mutationFn: async (form: ActionForm) => {
      if (!id) throw new Error('Organization ID is missing');
      const requestType =
        form.action === 'EDIT'
          ? 'UPDATE_PROFILE'
          : form.action === 'SUSPEND'
            ? 'SUSPEND'
            : 'DEACTIVATE';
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
    setName(organizationQuery.data?.name ?? '');
    setActiveAction(action);
  };

  const canSubmit =
    activeAction === 'EDIT' ? Boolean(name.trim() && reason.trim()) : Boolean(reason.trim());
  const isPending = actionMutation.isPending;

  if (!organizationQuery.data) {
    return <></>;
  }

  return (
    <>
      <section className="w-96 pr-4">
        <div className="h-6" />

        {organizationQuery.data?.status === 'ARCHIVED' || (
          <div className="flex flex-wrap gap-2 *:btn-block">
            <h3 className="p-2 text-sm font-bold uppercase">Partner Actions</h3>

            <Button type="button" icon={PencilSimple} onClick={() => openAction('EDIT')}>
              Edit Organization
            </Button>
            <Button
              type="button"
              icon={PauseCircle}
              className="text-warning disabled:hidden"
              disabled={organizationQuery.data?.status !== 'ACTIVE'}
              onClick={() => openAction('SUSPEND')}
            >
              Suspend Organization
            </Button>
            <Button
              type="button"
              icon={ArchiveBox}
              className="text-error disabled:hidden"
              onClick={() => openAction('ARCHIVE')}
            >
              Archive Organization
            </Button>
            <p className="p-2 text-xs opacity-65">
              The loyalty program is set up when the Owner requests it; approve it in Change
              Requests.
            </p>
          </div>
        )}
      </section>

      <Modal
        open={!!activeAction}
        onOpenChange={(open) => !open && !isPending && resetForm()}
        size="xl"
        title={action && `${ACTION_LABELS[action]}?`}
        description={
          action && (
            <>
              {'Confirm this action for '}
              <strong>{organizationQuery.data?.name ?? 'this organization'}</strong>. A reason is
              required for the governance request.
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
                      : 'btn-primary'
                }
                disabled={!canSubmit || isPending}
                onClick={() => actionMutation.mutate({ action, reason, name })}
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
