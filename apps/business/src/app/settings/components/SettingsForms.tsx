import { useState, type ReactNode } from 'react';
import type { LicenseFeature } from '@octap/internal-sdk';
import { PlanLockedButton } from '@/app/billing/components/PlanLock';
import { useLicenseFeature } from '@/app/billing/hooks/useLicense';
import { Info } from 'phosphor-react';
import { unwrap } from '@octap/shared/authentication';
import type { ConsoleOrganizationsOrganizationResponse as ConsoleOrganization } from '@octap/internal-sdk';
import { Button } from '@octap/shared/components';
import { CopyButton, FormField, TextInput } from '@/components/shared/Controls';
import { StatusBadge } from '@/components/shared/Display';
import { useOrganizationAction } from '@/app/organization/hooks/useOrganizationAction';
import { formFields, organizationTypeLabel } from '@/app/organization/utils';
import { useReportUnsaved } from '../hooks/useUnsavedChanges';
import { SlugChangeDialog } from './SlugChangeDialog';
import { t } from '@octap/shared/i18n';
import { useVerification } from '@/app/organization/hooks/useOnboarding';
import { fmtDate } from '@/utils/format';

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
      {/* Support and the System Admin ask for it, and it goes in the papers emailed after a failed eKYC. */}
      <ReadOnlyField label={t('settings.settingsForms.organizationId')}>
        <code className="truncate font-mono">{organization.id}</code>
        <CopyButton
          value={organization.id}
          label={t('settings.settingsForms.copyOrganizationId')}
        />
      </ReadOnlyField>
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
 * The organization's legal identity, read-only: it comes from the identity verification (eKYC, and
 * the business registration certificate for a company), so it isn't edited here (Khánh,
 * 2026-12-19). A changed representative goes through verification again, or a founder change. Only
 * an Owner sees the CCCD's last 4 digits.
 */
export function OrganizationIdentityForm({
  organization,
  owner = false,
}: {
  organization: ConsoleOrganization;
  owner?: boolean;
}) {
  const company = organization.organizationType === 'COMPANY';
  const none = <span className="opacity-65">{t('settings.settingsForms.notOnFile')}</span>;
  return (
    <SettingsForm
      dirty={false}
      busy={false}
      readOnly
      submitLabel=""
      error=""
      onCancel={() => undefined}
      onSubmit={(event) => event.preventDefault()}
    >
      <p className="flex items-start gap-2 text-sm opacity-70">
        <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
        {t('settings.settingsForms.legalDetailsComeFromVerification')}
      </p>
      <ReadOnlyField label={t('settings.settingsForms.type')}>
        {organizationTypeLabel(organization.organizationType)}
      </ReadOnlyField>
      {company && (
        <div className="grid gap-5 sm:grid-cols-2">
          <ReadOnlyField label={t('settings.settingsForms.companyLegalName')}>
            {organization.legalName || none}
          </ReadOnlyField>
          <ReadOnlyField label={t('settings.settingsForms.registrationTaxNumber')}>
            {organization.taxId || none}
          </ReadOnlyField>
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <ReadOnlyField
          label={
            company
              ? t('settings.settingsForms.legalRepresentative')
              : t('settings.settingsForms.ownerOrRepresentative')
          }
        >
          {organization.representativeName || none}
        </ReadOnlyField>
        <ReadOnlyField label={t('settings.settingsForms.cccdNumber')}>
          {!owner ? (
            <span className="opacity-65">{t('settings.settingsForms.onlyTheOwnerCanSeeThis')}</span>
          ) : organization.nationalIdLast4 ? (
            `••••••••${organization.nationalIdLast4}`
          ) : (
            none
          )}
        </ReadOnlyField>
      </div>
      {owner && <VerificationSummary organizationId={organization.id} company={company} />}
    </SettingsForm>
  );
}

/**
 * How OctaP verified the organization, for its Owner: the status and date, how (eKYC, and for a
 * company the certificate or authorization papers a System Admin checked), the newest eKYC try and
 * the documents sent. Photos and the full CCCD stay with OctaP's System Admins.
 */
function VerificationSummary({
  organizationId,
  company,
}: {
  organizationId: string;
  company: boolean;
}) {
  const state = useVerification(organizationId);
  if (!state.data) return null;
  const { verificationStatus, verifiedAt, latest, certificate, authorization } = state.data;
  const none = <span className="opacity-65">{t('settings.settingsForms.notOnFile')}</span>;
  const method = !company
    ? t('settings.verification.byEkyc')
    : authorization?.status === 'ACCEPTED'
      ? t('settings.verification.byAuthorization')
      : t('settings.verification.byCertificate');
  return (
    <section className="grid gap-5 border-t border-base-300 pt-5">
      <h3 className="font-semibold">{t('settings.verification.title')}</h3>
      <div className="grid gap-5 sm:grid-cols-2">
        <ReadOnlyField label={t('settings.verification.status')}>
          <span
            className={`badge badge-soft badge-sm ${
              verificationStatus === 'VERIFIED'
                ? 'badge-success'
                : verificationStatus === 'IN_REVIEW'
                  ? 'badge-warning'
                  : verificationStatus === 'REJECTED'
                    ? 'badge-error'
                    : 'badge-neutral'
            }`}
          >
            {t(`settings.verification.statusLabel.${verificationStatus}`)}
          </span>
        </ReadOnlyField>
        <ReadOnlyField label={t('settings.verification.verifiedAt')}>
          {verifiedAt ? fmtDate(verifiedAt) : none}
        </ReadOnlyField>
        <ReadOnlyField label={t('settings.verification.method')}>
          {verificationStatus === 'VERIFIED' ? method : none}
        </ReadOnlyField>
        <ReadOnlyField label={t('settings.verification.latestEkyc')}>
          {latest
            ? t('settings.verification.ekycOn', {
                outcome: t(`settings.verification.outcome.${latest.outcome}`),
                date: fmtDate(latest.createdAt),
              })
            : none}
        </ReadOnlyField>
        {company && (
          <ReadOnlyField label={t('settings.verification.certificate')}>
            {certificate
              ? t('settings.verification.documentOn', {
                  status: t(`settings.verification.document.${certificate.status}`),
                  date: fmtDate(certificate.uploadedAt),
                })
              : none}
          </ReadOnlyField>
        )}
        {company && authorization && (
          <ReadOnlyField label={t('settings.verification.authorization')}>
            {t('settings.verification.documentOn', {
              status: t(`settings.verification.document.${authorization.status}`),
              date: fmtDate(authorization.sentAt),
            })}
          </ReadOnlyField>
        )}
      </div>
    </section>
  );
}
