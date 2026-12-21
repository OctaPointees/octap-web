import { useId, useState, type FormEvent } from 'react';
import { PencilSimple, Warning } from 'phosphor-react';
import { Button, Modal, Select } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { FormField, TextInput } from '@/components/shared/Controls';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationTypeLabel } from '@/app/organization/utils';
import { coreMessage } from '@/app/rewards/domain/errors';
import { cn } from '@/utils/cn';
import { fmtDate } from '@/utils/format';
import {
  EMPTY_IDENTITY_DRAFT,
  identityChange,
  identityRequestLines,
  type IdentityDraft,
  type OrganizationType,
} from '../domain/identityChange';
import { useIdentityRequests, useProposeIdentityChange } from '../hooks/useIdentityChange';
import { ReasonField } from './ReasonField';
import { ReviewReason } from './ReviewReason';

const STATUS_CLASS: Record<string, string> = {
  PENDING: 'badge-warning',
  APPROVED: 'badge-success',
  REJECTED: 'badge-error',
  CANCELLED: 'badge-ghost',
};

const statusLabel = (status: string) =>
  status === 'PENDING'
    ? t('settings.identityChange.waitingForReview')
    : status === 'APPROVED'
      ? t('settings.identityChange.approved')
      : status === 'REJECTED'
        ? t('settings.identityChange.rejected')
        : t('settings.identityChange.cancelled');

/** The form: only what changes is sent, and the CCCD is masked as it is typed. */
function IdentityChangeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { organization } = useOrganization();
  const propose = useProposeIdentityChange();
  const formId = useId();
  const [draft, setDraft] = useState<IdentityDraft>(EMPTY_IDENTITY_DRAFT);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const current = {
    organizationType: organization.organizationType,
    legalName: organization.legalName,
    taxId: organization.taxId,
    representativeName: organization.representativeName,
  };
  const type = draft.organizationType || current.organizationType;
  const company = type === 'COMPANY';
  const result = identityChange(current, draft);
  const reverify = 'payload' in result && result.reverify;
  const set = (key: keyof IdentityDraft) => (value: string) =>
    setDraft((before) => ({ ...before, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if ('problem' in result) return setError(result.problem);
    if (reason.trim().length < 3)
      return setError(t('settings.programSettings.addAReasonForTheRecord'));
    setError('');
    propose.mutate({ reason: reason.trim(), payload: result.payload }, { onSuccess: onClose });
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && !propose.isPending && onClose()}
      onExited={() => {
        setDraft(EMPTY_IDENTITY_DRAFT);
        setReason('');
        setError('');
        propose.reset();
      }}
      size="md"
      title={t('settings.identityChange.title')}
      description={t('settings.identityChange.description')}
      footer={
        <>
          <Button className="btn-ghost" disabled={propose.isPending} onClick={onClose}>
            {t('settings.programSettings.cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            className={reverify ? 'btn-warning' : 'btn-primary'}
            loading={propose.isPending}
          >
            {t('settings.identityChange.send')}
          </Button>
        </>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={submit}>
        {/* Core sets the type only once: an organization that has one keeps it. */}
        {!current.organizationType && (
          <FormField label={t('settings.settingsForms.type')}>
            <Select
              className="w-full"
              label={t('settings.settingsForms.type')}
              value={draft.organizationType}
              onValueChange={(value) => set('organizationType')(value)}
              options={[
                { value: '', label: t('settings.identityChange.keepAsIs') },
                ...(['INDIVIDUAL_HOUSEHOLD', 'COMPANY'] as OrganizationType[]).map((value) => ({
                  value,
                  label: organizationTypeLabel(value),
                })),
              ]}
            />
          </FormField>
        )}
        {company && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('settings.settingsForms.companyLegalName')}>
              <TextInput
                className="w-full"
                maxLength={160}
                placeholder={current.legalName ?? ''}
                value={draft.legalName}
                onChange={(event) => set('legalName')(event.target.value)}
              />
            </FormField>
            <FormField label={t('settings.settingsForms.registrationTaxNumber')}>
              <TextInput
                className="w-full"
                maxLength={32}
                placeholder={current.taxId ?? ''}
                value={draft.taxId}
                onChange={(event) => set('taxId')(event.target.value)}
              />
            </FormField>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={
              company
                ? t('settings.settingsForms.legalRepresentative')
                : t('settings.settingsForms.ownerOrRepresentative')
            }
          >
            <TextInput
              className="w-full"
              maxLength={160}
              placeholder={current.representativeName ?? ''}
              value={draft.representativeName}
              onChange={(event) => set('representativeName')(event.target.value)}
            />
          </FormField>
          {!company && (
            <FormField
              label={t('settings.identityChange.newCccd')}
              hint={t('settings.identityChange.cccdHint')}
            >
              {/* Masked as typed: the console never shows a whole CCCD. */}
              <TextInput
                className="w-full font-mono"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={12}
                value={draft.nationalId}
                onChange={(event) => set('nationalId')(event.target.value.replace(/\D/g, ''))}
              />
            </FormField>
          )}
        </div>
        <p className="text-xs opacity-70">{t('settings.identityChange.blankKeeps')}</p>
        {reverify && (
          <p role="status" className="alert alert-warning alert-soft text-sm">
            <Warning size={16} className="shrink-0" aria-hidden />
            {t('settings.identityChange.verifyAgain')}
          </p>
        )}
        <ReasonField value={reason} onChange={setReason} />
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        {propose.error && (
          <p role="alert" className="alert alert-error alert-soft text-sm">
            <Warning size={16} className="shrink-0" aria-hidden />
            {coreMessage(propose.error)}
          </p>
        )}
      </form>
    </Modal>
  );
}

/**
 * Changing the legal details: the Owner asks, a System Admin reviews. The latest requests show with
 * where they are and, when rejected, the reason and note. One waits at a time.
 */
export function IdentityChange() {
  const { owner } = useOrganization();
  const requests = useIdentityRequests();
  const [open, setOpen] = useState(false);
  const items = requests.data ?? [];
  const waiting = items.some((request) => request.status === 'PENDING');
  if (!owner && !items.length) return null;
  return (
    <div className="mt-4 flex flex-col gap-3">
      {owner && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            className="btn-sm"
            icon={PencilSimple}
            disabled={waiting}
            onClick={() => setOpen(true)}
          >
            {t('settings.identityChange.requestAChange')}
          </Button>
          {waiting && (
            <span className="text-xs opacity-70">{t('settings.identityChange.oneWaiting')}</span>
          )}
        </div>
      )}
      {items.length > 0 && (
        <ol className="divide-y divide-base-300 rounded-box border border-base-300 px-4">
          {items.map((request) => (
            <li key={request.id} className="flex flex-col gap-1 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">
                  {t('settings.identityChange.legalDetailsChange')}
                </span>
                <span className={cn('badge badge-soft badge-sm', STATUS_CLASS[request.status])}>
                  {statusLabel(request.status)}
                </span>
              </div>
              <p className="opacity-80">
                {identityRequestLines(request.payload, organizationTypeLabel).join(' · ')}
              </p>
              <p className="text-xs opacity-55">
                {t('settings.programSettings.sentCreatedat', {
                  createdAt: fmtDate(request.createdAt),
                })}
              </p>
              <ReviewReason request={request} />
            </li>
          ))}
        </ol>
      )}
      <IdentityChangeDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
