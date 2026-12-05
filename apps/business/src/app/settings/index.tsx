import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { Info } from 'phosphor-react';
import { PageHeader } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { ProgramSettings } from './components/ProgramSettings';
import { RefundPolicySection } from './components/RefundPolicyForm';
import {
  OrganizationGeneralForm,
  OrganizationIdentityForm,
  VoucherApprovalForm,
} from './components/SettingsForms';
import { SignInOriginsSection } from './components/SignInOriginsForm';

/** One settings topic: its title and explanation on the left, its card on the right. */
function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  /** For links to the section, such as the dashboard's to the loyalty program. */
  id?: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-20 grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-10"
    >
      <div className="mt-4">
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-1 text-sm opacity-65">{description}</p>
      </div>
      <div className="max-w-3xl">{children}</div>
    </section>
  );
}

/**
 * The organization's settings. Every member can read them; only the Owner can change them, as
 * Core allows, so a Business Developer gets the same sections read-only. The exception is the
 * sign-in origins, which both can change.
 */
export default function SettingsPage() {
  const { organization, owner } = useOrganization();
  // Each form starts again only when what it shows changes in Core, so saving one form (which
  // reloads the organization) never drops what someone is typing in another.
  const keys = {
    general: `${organization.id}-${organization.name}`,
    identity: [
      organization.id,
      organization.organizationType,
      organization.legalName,
      organization.taxId,
      organization.representativeName,
      organization.nationalIdLast4,
    ].join('-'),
    approval: `${organization.id}-${organization.voucherApprovalRequired}`,
  };
  const readOnly = !owner;
  // A link to a section, such as #loyalty-program, lands on it once the page is drawn.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <>
      <PageHeader
        title="Organization settings"
        description={
          owner
            ? "Your organization's name, loyalty program, legal identity, voucher approval, sign-in origins and refund rules."
            : "Your organization's name, the legal identity OctaP holds for it, and the sites customers sign in from."
        }
      />
      {readOnly && (
        <p role="note" className="mb-6 flex items-start gap-2 text-sm opacity-75">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
          You can change the sign-in origins. Only the organization's Owner can change the other
          settings.
        </p>
      )}
      <div className="flex flex-col gap-10">
        <SettingsSection
          title="General"
          description="How the organization appears in OctaP. The name saves straight away."
        >
          <OrganizationGeneralForm
            key={keys.general}
            organization={organization}
            readOnly={readOnly}
          />
        </SettingsSection>
        <SettingsSection
          id="loyalty-program"
          title="Loyalty program"
          description="How members earn points, how long points last and how many OctaP can issue. A System Admin reviews the set-up and a higher budget cap; top-ups within the cap, earn-rate changes and a lower cap apply without review."
        >
          <ProgramSettings organization={organization} owner={owner} />
        </SettingsSection>
        <SettingsSection
          title="Legal identity"
          description="Who the organization is legally. A System Admin approves every change."
        >
          <OrganizationIdentityForm
            key={keys.identity}
            organization={organization}
            readOnly={readOnly}
          />
        </SettingsSection>
        <SettingsSection
          title="Voucher approval"
          description="Whether vouchers a Developer creates wait for the Owner before members can claim them. Owners always activate their own."
        >
          <VoucherApprovalForm
            key={keys.approval}
            organization={organization}
            readOnly={readOnly}
          />
        </SettingsSection>
        <SettingsSection
          id="sign-in-origins"
          title="Sign-in origins"
          description="The sites where your customers can sign in with OctaP, such as your online store."
        >
          <SignInOriginsSection />
        </SettingsSection>
        {/* Core answers 403 to anyone else, reads included, so it has no read-only view. */}
        {owner && (
          <SettingsSection
            id="refund-policy"
            title="Refund policy"
            description="When customers can get points back on a claimed voucher. Each change is a new version and applies to vouchers activated afterwards."
          >
            <RefundPolicySection />
          </SettingsSection>
        )}
      </div>
    </>
  );
}
