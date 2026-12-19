import { Link } from 'react-router';
import { WarningOctagon } from 'phosphor-react';
import { t } from '@octap/shared/i18n';
import { fmtDateTime } from '@/utils/format';
import { useOrganization } from '../hooks/useOrganization';
import { settingsPath } from '../utils';

/**
 * The organization closes on a date OctaP approved (#19): above every page until it does or an
 * Owner cancels, for the whole team. Not dismissible, as the date matters to everyone. The Google
 * Drive advice stays on the Settings card, for the Owners who act on it.
 */
export function ClosureNoticeBanner() {
  const { membership, owner, slug } = useOrganization();
  const scheduled = membership.scheduledClosure;
  if (!scheduled) return null;
  if (scheduled.paused || !scheduled.closesAt)
    return (
      <div role="status" className="alert alert-soft alert-warning mt-4 text-sm">
        <WarningOctagon size={20} aria-hidden />
        <span>{t('organization.closureNotice.paused')}</span>
      </div>
    );
  return (
    <div role="alert" className="alert alert-soft alert-error mt-4 text-sm">
      <WarningOctagon size={20} aria-hidden />
      <div className="flex flex-col gap-1">
        <span className="font-medium">
          {t('organization.closureNotice.title', { date: fmtDateTime(scheduled.closesAt) })}
        </span>
        <span className="opacity-80">{t('organization.closureNotice.whatStops')}</span>
        <span className="opacity-80">{t('organization.closureNotice.lost')}</span>
        {owner && (
          <Link to={`${settingsPath(slug)}#close-organization`} className="link opacity-80">
            {t('organization.closureNotice.cancelHint')}
          </Link>
        )}
      </div>
    </div>
  );
}
