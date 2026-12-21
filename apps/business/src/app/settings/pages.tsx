import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { CloseOrganizationCard } from './components/CloseOrganizationCard';
import { IdentityChange } from './components/IdentityChange';
import { ProgramSettings } from './components/ProgramSettings';
import { RefundPolicySection } from './components/RefundPolicyForm';
import {
  OrganizationGeneralForm,
  OrganizationIdentityForm,
  VoucherApprovalForm,
} from './components/SettingsForms';
import { ConnectWebsite } from './components/ConnectWebsite';
import { SignInOriginsSection } from './components/SignInOriginsForm';
import { SignInProfileFieldsSection } from './components/SignInProfileFieldsForm';
import { PageHeader } from '@/components/shared/Display';
import { SETTINGS_SECTIONS, type SettingsSectionName } from './domain/groups';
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
function SingleSection({
  group,
  id,
  children,
}: {
  group: SettingsSectionName | '';
  id?: string;
  children: ReactNode;
}) {
  const { label, description } = SETTINGS_SECTIONS.find((g) => g.path === group)!;
  return (
    <SettingsSection id={id} title={label} description={description}>
      {children}
    </SettingsSection>
  );
}

// Each form starts again only when what it shows changes in Core, so saving one form (which
// reloads the organization) never drops what someone is typing in another.

/**
 * `settings`, one page since 2026-12-20 (Khánh): the name, slug and status, the legal information,
 * and (Owners) closing the organization (#19).
 */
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
      <IdentitySettings />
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

/**
 * The legal identity OctaP holds, from the identity verification (`#legal-identity`). The Owner asks
 * for a change, which a System Admin reviews.
 */
function IdentitySettings() {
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
    <SingleSection group="identity" id="legal-identity">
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
      <IdentityChange />
    </SingleSection>
  );
}

/**
 * `/program`: the loyalty program's points rules, budget and requests, in the sidebar's program
 * group (Khánh, 2026-12-20). Open before the program is live: it is where an Owner sets it up.
 */
export function ProgramPage() {
  const { organization, owner } = useOrganization();
  return (
    <>
      <PageHeader
        title={t('settings.groups.loyaltyProgram')}
        description={t('settings.groups.howMembersEarnPointsHowLong')}
      />
      <div className="max-w-5xl">
        <ProgramSettings organization={organization} owner={owner} />
      </div>
    </>
  );
}

/** Voucher approval, and (Owner only) the refund policy: on the Vouchers page's settings since 2026-12-20. */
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
 * `/sign-in`: the sites customers sign in from, and what a new customer is asked for besides name and
 * phone, in the sidebar's integration group (Khánh, 2026-12-20). Owners and Developers both change
 * them.
 */
export function SignInPage() {
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title={t('settings.groups.customerSignIn')}
        description={t('settings.groups.theSitesWhereYourCustomersCan')}
      />
      <SettingsSection
        id="connect-website"
        title={t('settings.connectWebsite.title')}
        description={t('settings.connectWebsite.description')}
      >
        <ConnectWebsite />
      </SettingsSection>
      <SettingsSection
        id="sign-in-origins"
        title={t('settings.pages.signInSites')}
        description={t('settings.pages.signInSitesHint')}
      >
        <SignInOriginsSection />
      </SettingsSection>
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
