import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Tooltip } from '@base-ui/react/tooltip';
import { LockSimple } from 'phosphor-react';
import type { LicenseFeature } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { FEATURE_LABELS } from '../domain/license';
import { t } from '@octap/shared/i18n';

/**
 * Stands in for a button whose feature the license doesn't include: it looks disabled, and says why
 * on hover or focus. What already exists keeps working, so only buttons that start something new
 * are swapped for this.
 */
export function PlanLockedButton({
  feature,
  children,
  className,
}: {
  feature: LicenseFeature;
  children: ReactNode;
  className?: string;
}) {
  const { slug } = useOrganization();
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        render={<span />}
        tabIndex={0}
        aria-disabled
        className={cn('btn btn-disabled pointer-events-auto cursor-not-allowed gap-1.5', className)}
      >
        <LockSimple size={14} aria-hidden />
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} className="z-50">
          <Tooltip.Popup className="max-w-64 rounded-field bg-neutral px-3 py-2 text-xs text-neutral-content shadow-lg">
            {t('billing.planLock.featureIsntInYourPlan', {
              feature: FEATURE_LABELS[feature],
            })}
            <Link to={organizationPath(slug, 'billing')} className="link font-semibold">
              {t('billing.planLock.seePlans')}
            </Link>
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
