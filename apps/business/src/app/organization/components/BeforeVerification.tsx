import { t } from '@octap/shared/i18n';
import { CloseOrganizationCard } from '@/app/settings/components/CloseOrganizationCard';
import { FounderChangeCard } from '@/app/team/components/FounderChangeCard';
import { useStaff } from '@/app/team/hooks/useStaff';

/**
 * What an Owner can still do while their organization isn't verified: change the founder (one who
 * left can't verify it) and close it. Inside `UnverifiedOrganization`.
 */
export function BeforeVerification({ organizationId }: { organizationId: string }) {
  const staff = useStaff(organizationId, true);
  return (
    <div className="mt-6 flex flex-col gap-5 border-t border-base-300 pt-6">
      <FounderChangeCard members={staff.data} />
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t('settings.closeOrganization.title')}</h2>
        <CloseOrganizationCard />
      </section>
    </div>
  );
}
