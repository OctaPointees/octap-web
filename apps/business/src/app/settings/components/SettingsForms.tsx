import { useState, type ReactNode } from 'react';
import type { LicenseFeature } from '@octap/internal-sdk';
import { PlanLockedButton } from '@/app/billing/components/PlanLock';
import { useLicenseFeature } from '@/app/billing/hooks/useLicense';
import { Field } from '@base-ui/react/field';
import { Info } from 'phosphor-react';
import { unwrap } from '@octap/shared/authentication';
import type {
  ConsoleOrganizationsOrganizationResponse as ConsoleOrganization,
  IdentityChangePayload,
  OrganizationType,
} from '@octap/internal-sdk';
import { Button, Select } from '@octap/shared/components';
import { CopyButton, FormField, TextInput } from '@/components/shared/Controls';
import { StatusBadge } from '@/components/shared/Display';
import { useOrganizationAction } from '@/app/organization/hooks/useOrganizationAction';
import { formFields, organizationTypeLabel } from '@/app/organization/utils';
import { useReportUnsaved } from '../hooks/useUnsavedChanges';
import { SlugChangeDialog } from './SlugChangeDialog';
import { t } from '@octap/shared/i18n';

/** A settings card: fields in the body, Cancel and Save in a footer (none when read-only). */
export function SettingsForm({
  onSubmit,
  onCancel,
  dirty,
  busy,
  savedAt,
  submitLabel,
  error,
  readOnly = false,
  locked,
  note,
  children,
}: {
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  dirty: boolean;
  busy: boolean;
  /** For a change that shows on this form: the Save button confirms it with a check. */
  savedAt?: number | null;
  submitLabel: string;
  error?: string;
  readOnly?: boolean;
  /** A feature the license lacks: the submit button is locked, and says why. */
  locked?: LicenseFeature;
  /** What saving does, beside the buttons. An error takes its place. */
  note?: ReactNode;
  children: ReactNode;
}) {
  // Leaving the settings page with this form changed asks first.
  useReportUnsaved(dirty && !readOnly);
  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col rounded-box border border-base-300 bg-base-100"
    >
      <div className="flex flex-col gap-5 p-5">{children}</div>
      {!readOnly && (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-base-300 px-5 py-3">
          {error ? (
            <p role="alert" className="mr-auto text-sm text-error">
              {error}
            </p>
          ) : (
            note && <p className="mr-auto text-sm opacity-70">{note}</p>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={!dirty || busy}
            onClick={onCancel}
          >
            {t('settings.settingsForms.cancel')}
          </button>
          {locked ? (
            <PlanLockedButton feature={locked} className="btn-sm">
              {submitLabel}
            </PlanLockedButton>
          ) : (
            <Button
              type="submit"
              className="btn-primary btn-sm"
              disabled={!dirty}
              loading={busy}
              successKey={savedAt}
            >
              {submitLabel}
            </Button>
          )}
        </footer>
      )}
    </form>
  );
}

/** A labelled read-only value, laid out like a form field. */
function ReadOnlyField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex min-h-10 items-center gap-2 text-sm">{children}</div>
    </div>
  );
}

/** The organization's name (saved straight away), its slug and its status. */
export function OrganizationGeneralForm({
  organization,
  readOnly = false,
}: {
  organization: ConsoleOrganization;
  readOnly?: boolean;
}) {
  const { run, busy, savedAt } = useOrganizationAction();
  const [name, setName] = useState(organization.name);
  const dirty = name.trim() !== organization.name;

  return (
    <SettingsForm
      dirty={dirty}
      busy={busy}
      savedAt={savedAt}
      readOnly={readOnly}
      submitLabel={t('settings.settingsForms.save')}
      onCancel={() => setName(organization.name)}
      onSubmit={(event) => {
        formFields(event);
        run(async (api) => {
          await unwrap(
            api.console.profile({
              organizationId: organization.id,
              body: { name: name.trim() },
            }),
          );
        }, '');
      }}
    >
      <FormField label={t('settings.settingsForms.organizationName')}>
        <TextInput
          value={name}
          readOnly={readOnly}
          onChange={(event) => setName(event.target.value)}
          required
          minLength={2}
          maxLength={160}
        />
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <SlugField organization={organization} canChange={!readOnly} />
        <ReadOnlyField label={t('settings.settingsForms.status')}>
          <StatusBadge status={organization.status.toLowerCase()} />
        </ReadOnlyField>
      </div>
    </SettingsForm>
  );
}

/** The slug, read-only. An Owner can change it from here, applied at once. */
function SlugField({
  organization,
  canChange,
}: {
  organization: ConsoleOrganization;
  canChange: boolean;
}) {
  const [changing, setChanging] = useState(false);
  return (
    <ReadOnlyField label={t('settings.settingsForms.slug')}>
      <code className="truncate font-mono">{organization.slug}</code>
      <CopyButton value={organization.slug} />
      {canChange && (
        <>
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setChanging(true)}>
            {t('settings.settingsForms.changeSlug')}
          </button>
          <SlugChangeDialog
            open={changing}
            onClose={() => setChanging(false)}
            organizationId={organization.id}
            currentSlug={organization.slug}
          />
        </>
      )}
    </ReadOnlyField>
  );
}

/**
 * Whether a Developer's voucher waits for the Owner before it goes live. Off, a Developer
 * activates a draft directly; on, they submit it and the Owner approves or rejects it.
 */
export function VoucherApprovalForm({
  organization,
  readOnly = false,
}: {
  organization: ConsoleOrganization;
  readOnly?: boolean;
}) {
  const { run, busy, savedAt } = useOrganizationAction();
  const [required, setRequired] = useState(organization.voucherApprovalRequired);
  const dirty = required !== organization.voucherApprovalRequired;
  // Core needs the feature only to turn approval on; turning it off always works.
  const approvalIncluded = useLicenseFeature('voucher.approval');
  const turningOn = dirty && required;

  return (
    <SettingsForm
      dirty={dirty}
      busy={busy}
      savedAt={savedAt}
      readOnly={readOnly}
      locked={turningOn && !approvalIncluded ? 'voucher.approval' : undefined}
      submitLabel={t('settings.settingsForms.save')}
      onCancel={() => setRequired(organization.voucherApprovalRequired)}
      onSubmit={(event) => {
        event.preventDefault();
        run(async (api) => {
          await unwrap(
            api.console.settings({
              organizationId: organization.id,
              body: { voucherApprovalRequired: required },
            }),
          );
        }, '');
      }}
    >
      <label className="flex cursor-pointer items-start justify-between gap-4">
        <span className="flex flex-col gap-1">
          <span className="text-sm font-medium">
            {t('settings.settingsForms.developersNeedApprovalToActivateVouchers')}
          </span>
          <span className="text-xs opacity-60">
            {required
              ? t('settings.settingsForms.aDeveloperSubmitsADraftAnd')
              : t('settings.settingsForms.aDeveloperActivatesADraftStraight')}
          </span>
        </span>
        <input
          type="checkbox"
          className="toggle toggle-primary mt-0.5 shrink-0"
          checked={required}
          disabled={readOnly || busy}
          onChange={(event) => setRequired(event.target.checked)}
        />
      </label>
    </SettingsForm>
  );
}

/**
 * The organization's legal identity. Core only changes it through an UPDATE_IDENTITY change
 * request, which needs a reason and a System Admin's approval, so the form sends only the fields
 * that differ from what Core has, and asks for the reason once something has changed.
 */
export function OrganizationIdentityForm({
  organization,
  readOnly = false,
}: {
  organization: ConsoleOrganization;
  readOnly?: boolean;
}) {
  const { run, busy } = useOrganizationAction();
  // Empty when nothing is saved: a prefilled name would count as a change nobody made.
  const initial = {
    type: organization.organizationType ?? '',
    legalName: organization.legalName ?? '',
    taxId: organization.taxId ?? '',
    representativeName: organization.representativeName ?? '',
    nationalId: '',
    reason: '',
  };
  const [values, setValues] = useState(initial);
  const [error, setError] = useState('');
  const set = (key: keyof typeof initial) => (value: string) =>
    setValues((current) => ({ ...current, [key]: value }));

  // Only what differs from what Core has, so the request shows the real change.
  const changes: IdentityChangePayload = {};
  const type = values.type as OrganizationType | '';
  if (type && type !== organization.organizationType) changes.organizationType = type;
  if (type === 'COMPANY') {
    if (values.legalName.trim() !== (organization.legalName ?? ''))
      changes.legalName = values.legalName.trim();
    if (values.taxId.trim() !== (organization.taxId ?? '')) changes.taxId = values.taxId.trim();
  } else if (type === 'INDIVIDUAL_HOUSEHOLD') {
    if (values.representativeName.trim() !== (organization.representativeName ?? ''))
      changes.representativeName = values.representativeName.trim();
    if (values.nationalId.trim()) changes.nationalId = values.nationalId.trim();
  }
  const dirty = Object.keys(changes).length > 0;

  return (
    <SettingsForm
      dirty={dirty}
      busy={busy}
      readOnly={readOnly}
      submitLabel={t('settings.settingsForms.requestChange')}
      error={error}
      onCancel={() => {
        setValues(initial);
        setError('');
      }}
      onSubmit={(event) => {
        formFields(event);
        const reason = values.reason.trim();
        if (reason.length < 3) return setError(t('settings.settingsForms.addAReasonSoOctapCan'));
        setError('');
        run(
          async (api) => {
            await unwrap(
              api.console.propose({
                organizationId: organization.id,
                body: { requestType: 'UPDATE_IDENTITY', reason, payload: changes },
              }),
            );
          },
          t('settings.settingsForms.changeSentForApproval'),
          () => setValues(initial),
        );
      }}
    >
      {!readOnly && (
        <p className="flex items-start gap-2 text-sm opacity-70">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
          {t('settings.settingsForms.changesHereGoToOctapFor')}
        </p>
      )}

      {organization.organizationType || readOnly ? (
        <ReadOnlyField label={t('settings.settingsForms.type')}>
          {organizationTypeLabel(organization.organizationType)}
        </ReadOnlyField>
      ) : (
        <FormField label={t('settings.settingsForms.type')}>
          <Select
            className="w-full"
            label={t('settings.settingsForms.type')}
            placeholder={t('settings.settingsForms.selectAnOrganizationType')}
            value={values.type}
            required
            onValueChange={set('type')}
            options={[
              {
                value: 'INDIVIDUAL_HOUSEHOLD',
                label: t('settings.settingsForms.individualHouseholdBusiness'),
              },
              { value: 'COMPANY', label: t('settings.settingsForms.companyRegisteredLegalEntity') },
            ]}
          />
        </FormField>
      )}

      {type === 'COMPANY' && (
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label={t('settings.settingsForms.companyLegalName')}>
            <TextInput
              value={values.legalName}
              readOnly={readOnly}
              onChange={(event) => set('legalName')(event.target.value)}
              required
              minLength={2}
              maxLength={160}
            />
          </FormField>
          <FormField label={t('settings.settingsForms.registrationTaxNumber')}>
            <TextInput
              value={values.taxId}
              readOnly={readOnly}
              onChange={(event) => set('taxId')(event.target.value)}
              required
              pattern="[A-Za-z0-9][A-Za-z0-9-]{1,30}[A-Za-z0-9]"
              maxLength={32}
            />
          </FormField>
        </div>
      )}

      {type === 'INDIVIDUAL_HOUSEHOLD' && (
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label={t('settings.settingsForms.ownerOrRepresentative')}>
            <TextInput
              value={values.representativeName}
              readOnly={readOnly}
              onChange={(event) => set('representativeName')(event.target.value)}
              required
              minLength={2}
              maxLength={160}
            />
          </FormField>
          {readOnly ? (
            <ReadOnlyField label={t('settings.settingsForms.cccdNumber')}>
              <span className="opacity-65">
                {t('settings.settingsForms.onlyTheOwnerCanSeeThis')}
              </span>
            </ReadOnlyField>
          ) : (
            <FormField
              label={t('settings.settingsForms.cccdNumber')}
              hint={
                organization.nationalIdLast4
                  ? t('settings.settingsForms.savedNationalidlast4NotVerifiedLeaveBlan', {
                      nationalIdLast4: organization.nationalIdLast4,
                    })
                  : t('settings.settingsForms.noCccdOnFileSendingOneDoesNotVerify')
              }
            >
              <TextInput
                value={values.nationalId}
                onChange={(event) => set('nationalId')(event.target.value)}
                inputMode="numeric"
                pattern="[0-9]{12}"
                maxLength={12}
                autoComplete="off"
              />
            </FormField>
          )}
        </div>
      )}

      {dirty && !readOnly && (
        <Field.Root className="flex flex-col gap-1">
          <Field.Label className="text-sm font-medium">
            {t('settings.settingsForms.reasonForTheChange')}
          </Field.Label>
          <Field.Control
            render={<textarea />}
            className="textarea w-full"
            value={values.reason}
            onChange={(event) => set('reason')(event.target.value)}
            maxLength={1000}
            required
          />
          <Field.Description className="text-xs opacity-60">
            {t('settings.settingsForms.octapReadsThisWhenReviewingThe')}
          </Field.Description>
        </Field.Root>
      )}
    </SettingsForm>
  );
}
