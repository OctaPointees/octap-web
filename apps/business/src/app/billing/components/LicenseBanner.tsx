import { useState } from 'react';
import { Link } from 'react-router';
import { Info, Warning, WarningOctagon, X } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { checkoutPath, organizationPath } from '@/app/organization/utils';
import { fmtDate } from '@/utils/format';
import { bannerFor, type BannerTone } from '../domain/license';
import { useLicense } from '../hooks/useLicense';
import { t } from '@octap/shared/i18n';

/** Which banners this browser has closed. Per viewer only: losing it shows a banner again. */
const STORAGE_KEY = 'octap.licenseBanner.dismissed';

function readDismissed(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function writeDismissed(ids: string[]) {
  try {
    // The last few are enough: each license month and stage has its own id.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids.slice(-20)));
  } catch {
    // Private mode or blocked storage: the banner simply comes back next time.
  }
}

const TONES: Record<BannerTone, { className: string; icon: typeof Info }> = {
  info: { className: 'alert-info', icon: Info },
  warning: { className: 'alert-warning', icon: Warning },
  error: { className: 'alert-error', icon: WarningOctagon },
};

/**
 * The one notice about the license above every page of the workspace: expired, in grace, ending
 * soon, or a limit nearly used up. The Owner gets a link to renew; a Developer is told who can.
 */
export function LicenseBanner() {
  const { slug, owner } = useOrganization();
  const license = useLicense();
  const [dismissed, setDismissed] = useState(readDismissed);
  const banner = bannerFor(license.data?.license, license.data?.usage, fmtDate);
  if (!banner || dismissed.includes(banner.id)) return null;

  const { className, icon: Icon } = TONES[banner.tone];
  const link =
    banner.action === 'usage'
      ? {
          to: `${organizationPath(slug, 'billing')}#usage`,
          label: t('billing.licenseBanner.seeUsage'),
        }
      : owner
        ? { to: checkoutPath(slug, { renew: true }), label: t('billing.licenseBanner.renew') }
        : { to: organizationPath(slug, 'billing'), label: t('billing.licenseBanner.details') };

  return (
    <div role="status" className={cn('alert alert-soft mt-4 text-sm', className)}>
      <Icon size={20} aria-hidden />
      <div>
        <span>{banner.title}</span>
        {banner.action === 'renew' && !owner && (
          <span className="opacity-80"> {t('billing.licenseBanner.askYourOwnerToRenewIt')}</span>
        )}
      </div>
      <div className="flex items-center gap-1">
        <Link to={link.to} className="btn btn-sm">
          {link.label}
        </Link>
        {banner.dismissible && (
          <Button
            className="btn-ghost btn-sm btn-square"
            aria-label={t('billing.licenseBanner.dismiss')}
            onClick={() => {
              const next = [...dismissed, banner.id];
              setDismissed(next);
              writeDismissed(next);
            }}
          >
            <X size={16} />
          </Button>
        )}
      </div>
    </div>
  );
}
