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
import type {
  OrganizationSuspensionReason,
  PlatformOrganizationsDetailResponse,
} from '@octap/internal-sdk';

import { Field } from '@/components/shared/Field';
import { useAuth } from '@octap/shared/authentication';
import { Button, Modal, useExitValue } from '@octap/shared/components';

import { useOrganizationLicense } from '../../billing/hooks';
import { GrantDialog } from '../../billing/licenses/LicenseDetailPage';
import { SuspendDialog } from './SuspendDialog';
import { IMMEDIATE, REASONS } from './suspensionReasons';
import { t } from '@octap/shared/i18n';
import { Trans } from '@octap/shared/language';

type Organization = PlatformOrganizationsDetailResponse;

/** Suspending has its own dialog (`SuspendDialog`): what it would stop, notice and the team's message. */
type PartnerAction = 'EDIT' | 'REINSTATE' | 'ARCHIVE';

interface ActionForm {
  action: PartnerAction;
  reason: string;
  name: string;
  /** Closing only (#19): why OctaP closes it, and whether at once, for the reasons that allow it. */
  reasonCode?: OrganizationSuspensionReason;
  immediate?: boolean;
}

const ACTION_LABELS: Record<PartnerAction, string> = {
  get EDIT() {
    return t('partners.partnerActionsPanel.renameOrganization2');
  },
  get REINSTATE() {
    return t('partners.partnerActionsPanel.reinstateOrganization2');
  },
  get ARCHIVE() {
    return t('partners.partnerActionsPanel.archiveOrganization2');
  },
};

/** The dialog's confirm button: rename and archive send a request, reinstating applies now. */
const CONFIRM_LABELS: Record<PartnerAction, string> = {
  get EDIT() {
    return t('partners.partnerActionsPanel.confirmEdit');
  },
  get REINSTATE() {
    return t('partners.partnerActionsPanel.confirmReinstate');
  },
  get ARCHIVE() {
    return t('partners.partnerActionsPanel.confirmArchive');
  },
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
      <span className="badge badge-ghost badge-xs">{t('partners.partnerActionsPanel.logged')}</span>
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
  const [reasonCode, setReasonCode] = useState<OrganizationSuspensionReason>('OTHER');
  const [immediate, setImmediate] = useState(false);
  const [granting, setGranting] = useState(false);
  const [suspending, setSuspending] = useState(false);
  const license = useOrganizationLicense(id);
  const actionMutation = useMutation({
    mutationFn: async (form: ActionForm) => {
      // OctaP lifts its own suspension at once, not through a reviewed request.
      if (form.action === 'REINSTATE') {
        const response = await client.platform.reinstate({
          organizationId: id,
          body: { reason: form.reason.trim() },
        });
        if (response.error) throw response.error;
        return response.data;
      }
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
          payload:
            form.action === 'EDIT'
              ? { name: form.name.trim() }
              : form.action === 'ARCHIVE'
                ? {
                    reasonCode: form.reasonCode,
                    immediate: !!form.immediate && IMMEDIATE.includes(form.reasonCode!),
                  }
                : {},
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
    setReasonCode('OTHER');
    setImmediate(false);
    actionMutation.reset();
  };

  const openAction = (action: PartnerAction) => {
    actionMutation.reset();
    setReason('');
    setName(org.name);
    setReasonCode('OTHER');
    setImmediate(false);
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
            {t('partners.partnerActionsPanel.grantRenewLicense')}
          </Button>
        )}

        {archived ? (
          <p className="flex items-start gap-2 p-2 text-xs opacity-70">
            <Info size={16} className="mt-px shrink-0" aria-hidden />
            {t('partners.partnerActionsPanel.archivedNoFurtherChangesCanBe')}
          </p>
        ) : (
          <fieldset className="flex flex-col gap-2">
            <legend className="mt-2 mb-1.5 text-sm font-medium opacity-70">
              {t('partners.partnerActionsPanel.proposeChange')}
            </legend>
            <Button
              type="button"
              icon={PencilSimple}
              className="btn-block"
              onClick={() => openAction('EDIT')}
            >
              {t('partners.partnerActionsPanel.renameOrganization')}
            </Button>
            {org.status === 'ACTIVE' && (
              <Button
                type="button"
                icon={PauseCircle}
                className="btn-block text-warning"
                onClick={() => setSuspending(true)}
              >
                {t('partners.partnerActionsPanel.suspendOrganization')}
              </Button>
            )}
            {/* OctaP lifts its suspension in one step, with a reason kept for OctaP. */}
            {org.status === 'SUSPENDED' && (
              <Button
                type="button"
                icon={PlayCircle}
                className="btn-block text-success"
                onClick={() => openAction('REINSTATE')}
              >
                {t('partners.partnerActionsPanel.reinstateOrganization')}
              </Button>
            )}
            <Button
              type="button"
              icon={ArchiveBox}
              className="btn-block text-error"
              onClick={() => openAction('ARCHIVE')}
            >
              {t('partners.partnerActionsPanel.archiveOrganization')}
            </Button>
            <p className="flex items-start gap-2 p-2 text-xs opacity-70">
              <Info size={16} className="mt-px shrink-0" aria-hidden />
              <span>
                {t('partners.partnerActionsPanel.eachChangeIsARequestA')}{' '}
                <Link className="link" to="/requests">
                  {t('partners.partnerActionsPanel.requests')}
                </Link>
                {t('partners.partnerActionsPanel.theOwnerProposesTheLoyaltyPrograms')}
              </span>
            </p>
          </fieldset>
        )}

        <fieldset className="flex flex-col gap-2">
          <legend className="mt-2 mb-1.5 text-sm font-medium opacity-70">
            {t('partners.partnerActionsPanel.loggedViews')}
          </legend>
          <LoggedLink to={`/observability/requests?organization=${id}`} icon={Activity}>
            {t('partners.partnerActionsPanel.apiTraffic')}
          </LoggedLink>
          <LoggedLink to={`/observability/audit-log?organization=${id}`} icon={ListChecks}>
            {t('partners.partnerActionsPanel.auditLog')}
          </LoggedLink>
          <p className="px-2 text-xs opacity-60">
            {t('partners.partnerActionsPanel.openingTheseIsRecordedInThe')}
          </p>
        </fieldset>
      </section>

      <SuspendDialog
        organizationId={id}
        name={org.name}
        open={suspending}
        onOpenChange={setSuspending}
      />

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
          action &&
          // Reinstating applies at once; the others go to Requests for review.
          (action === 'REINSTATE' ? (
            <Trans
              i18nKey="partners.partnerActionsPanel.reinstateForOrg"
              values={{ name: org.name }}
              components={{ strong: <strong /> }}
            />
          ) : (
            <Trans
              i18nKey="partners.partnerActionsPanel.confirmForOrg"
              values={{ name: org.name }}
              components={{ strong: <strong /> }}
            />
          ))
        }
        footer={
          action && (
            <>
              <Button type="button" className="btn-ghost" disabled={isPending} onClick={resetForm}>
                {t('partners.partnerActionsPanel.cancel')}
              </Button>
              <Button
                type="button"
                className={
                  action === 'ARCHIVE'
                    ? 'btn-error'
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
                    reasonCode,
                    immediate,
                  })
                }
                loading={isPending}
              >
                {CONFIRM_LABELS[action]}
              </Button>
            </>
          )
        }
      >
        {action && (
          <div aria-busy={isPending}>
            {action === 'ARCHIVE' && (
              <div className="mt-4 flex flex-col gap-3">
                <label className="flex flex-col gap-2">
                  <span className="font-medium">{t('partners.suspendDialog.reasonCode')}</span>
                  <select
                    className="select select-bordered w-full"
                    value={reasonCode}
                    disabled={isPending}
                    onChange={(event) => {
                      const code = event.target.value as OrganizationSuspensionReason;
                      setReasonCode(code);
                      if (!IMMEDIATE.includes(code)) setImmediate(false);
                    }}
                  >
                    {REASONS.map((code) => (
                      <option key={code} value={code}>
                        {t(`partners.suspendDialog.reasons.${code}`)}
                      </option>
                    ))}
                  </select>
                </label>
                {IMMEDIATE.includes(reasonCode) && (
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-error checkbox-sm"
                      checked={immediate}
                      disabled={isPending}
                      onChange={(event) => setImmediate(event.target.checked)}
                    />
                    <span>{t('partners.partnerActionsPanel.closeAtOnce')}</span>
                  </label>
                )}
                <p className="text-sm opacity-75">
                  {immediate
                    ? t('partners.partnerActionsPanel.closesAtOnceNote')
                    : t('partners.partnerActionsPanel.closesAfterNoticeNote')}
                </p>
              </div>
            )}
            {action === 'EDIT' && (
              <div className="mt-4 w-full">
                <Field
                  label={t('partners.partnerActionsPanel.organizationName')}
                  control={[name, setName]}
                  disabled={isPending}
                  maxLength={200}
                  placeholder={t('partners.partnerActionsPanel.enterTheOrganizationName')}
                />
              </div>
            )}

            {
              <label className="mt-4 flex w-full flex-col gap-2">
                <span className="font-medium">{t('partners.partnerActionsPanel.reason')}</span>
                <textarea
                  className="textarea textarea-bordered min-h-24 w-full"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  disabled={isPending}
                  maxLength={1000}
                  placeholder={t('partners.partnerActionsPanel.enterTheReasonForThisRequest')}
                />
              </label>
            }

            {actionMutation.isError && (
              <div className="alert alert-error mt-4" role="alert">
                {actionMutation.error instanceof Error
                  ? actionMutation.error.message
                  : t('partners.partnerActionsPanel.theOrganizationActionFailedPleaseTry')}
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
