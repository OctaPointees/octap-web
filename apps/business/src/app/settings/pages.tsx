import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { MembershipLevels } from '@/app/membership';
import { CloseOrganizationCard } from './components/CloseOrganizationCard';
import { ProgramSettings } from './components/ProgramSettings';
import { RefundPolicySection } from './components/RefundPolicyForm';
import {
  OrganizationGeneralForm,
  OrganizationIdentityForm,
  VoucherApprovalForm,
} from './components/SettingsForms';
import { SignInOriginsSection } from './components/SignInOriginsForm';
import { SignInProfileFieldsSection } from './components/SignInProfileFieldsForm';
import { SETTINGS_GROUPS, type SettingsGroup } from './domain/groups';
import { t } from '@octap/shared/i18n';

/**
 * One settings topic: its title and explanation on the left, its card on the right; stacked on
 * smaller screens.
 */
function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  /** For links to the section, such as `#refund-policy`. */
  id?: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    // A link to the section (`#refund-policy`) stops it just below the sticky top bar.
    <section
      id={id}
      className="grid scroll-mt-[calc(var(--size-main-toolbar)+(--spacing(4)))] gap-3 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-10"
    >
      <div className="lg:mt-4">
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-1 text-sm opacity-65">{description}</p>
      </div>
      <div className="min-w-0 max-w-5xl">{children}</div>
    </section>
  );
}

/** A settings page with one topic: the group's own label and description. */
function SingleSection({ group, children }: { group: SettingsGroup | ''; children: ReactNode }) {
  const { label, description } = SETTINGS_GROUPS.find((g) => g.path === group)!;
  return (
    <SettingsSection title={label} description={description}>
      {children}
    </SettingsSection>
  );
}

// Each form starts again only when what it shows changes in Core, so saving one form (which
// reloads the organization) never drops what someone is typing in another.

/** `settings`: the name, slug and status, and (Owners) closing the organization (#19). */
export function GeneralSettings() {
  const { organization, owner } = useOrganization();
  return (
    <div className="flex flex-col gap-10">
      <SingleSection group="">
        <OrganizationGeneralForm
          key={`${organization.id}-${organization.name}`}
          organization={organization}
          readOnly={!owner}
        />
      </SingleSection>
      {owner && (
        <SettingsSection
          id="close-organization"
          title={t('settings.closeOrganization.title')}
          description={t('settings.closeOrganization.description')}
        >
          <CloseOrganizationCard />
        </SettingsSection>
      )}
    </div>
  );
}

/** `settings/identity`: the legal identity OctaP holds, from the identity verification; read-only. */
export function IdentitySettings() {
  const { organization, owner } = useOrganization();
  const key = [
    organization.id,
    organization.organizationType,
    organization.legalName,
    organization.taxId,
    organization.representativeName,
    organization.nationalIdLast4,
  ].join('-');
  return (
    <SingleSection group="identity">
      {/* An organization from before eKYC, or one whose representative changed, verifies here. */}
      {owner && organization.verificationStatus !== 'VERIFIED' && (
        <div
          role="status"
          className="alert alert-warning mb-6 flex flex-wrap justify-between gap-3"
        >
          <span>
            {organization.verificationStatus === 'IN_REVIEW'
              ? t('settings.pages.identityInReview')
              : t('settings.pages.organizationNotVerified')}
          </span>
          <Link to={`/verify/${organization.id}`} className="btn btn-sm">
            {t('settings.pages.identityVerification')}
          </Link>
        </div>
      )}
      <OrganizationIdentityForm key={key} organization={organization} owner={owner} />
    </SingleSection>
  );
}

/** `settings/program`: the loyalty program's points rules, budget and requests. */
export function ProgramSettingsPage() {
  const { organization, owner } = useOrganization();
  return (
    <SingleSection group="program">
      <ProgramSettings organization={organization} owner={owner} />
    </SingleSection>
  );
}

/** `settings/membership`: the levels customers reach, and how they move between them. */
export function MembershipSettings() {
  return (
    <SingleSection group="membership">
      <MembershipLevels />
    </SingleSection>
  );
}

/** `settings/vouchers`: voucher approval, and (Owner only) the refund policy. */
export function VoucherSettings() {
  const { organization, owner } = useOrganization();
  return (
    <div className="flex flex-col gap-10">
      <SettingsSection
        id="voucher-approval"
        title={t('settings.pages.voucherApproval')}
        description={t('settings.pages.whetherVouchersADeveloperCreatesWait')}
      >
        <VoucherApprovalForm
          key={`${organization.id}-${organization.voucherApprovalRequired}`}
          organization={organization}
          readOnly={!owner}
        />
      </SettingsSection>
      {/* Core answers 403 to anyone else, reads included, so it has no read-only view. */}
      {owner && (
        <SettingsSection
          id="refund-policy"
          title={t('settings.pages.refundPolicy')}
          description={t('settings.pages.whenCustomersCanGetPointsBack')}
        >
          <RefundPolicySection />
        </SettingsSection>
      )}
    </div>
  );
}

/**
 * `settings/sign-in`: the sites customers sign in from, and what a new customer is asked for besides
 * name and phone. Owners and Developers both change them.
 */
export function SignInSettings() {
  return (
    <div className="flex flex-col gap-10">
      <SingleSection group="sign-in">
        <SignInOriginsSection />
      </SingleSection>
      <SettingsSection
        id="sign-up-details"
        title={t('settings.pages.signUpDetails')}
        description={t('settings.pages.whatTheSignInPageAsksANewCustomer')}
      >
        <SignInProfileFieldsSection />
      </SettingsSection>
    </div>
  );
}
