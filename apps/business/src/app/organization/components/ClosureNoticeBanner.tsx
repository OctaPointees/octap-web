import { Link } from 'react-router';
import { WarningOctagon } from 'phosphor-react';
import { t } from '@octap/shared/i18n';
import { fmtDateTime } from '@/utils/format';
import { useOrganization } from '../hooks/useOrganization';
import { settingsPath } from '../utils';

/**
 * The organization closes on a date OctaP approved (#19): above every page until it does or the
 * founder cancels, for the whole team. Not dismissible, as the date matters to everyone.
 */
export function ClosureNoticeBanner() {
  const { membership, owner, slug } = useOrganization();
  const scheduled = membership.scheduledClosure;
  if (!scheduled) return null;
  return (
    <div role="alert" className="alert alert-soft alert-error mt-4 text-sm">
      <WarningOctagon size={20} aria-hidden />
      <div className="flex flex-col gap-1">
        <span className="font-medium">
          {t('organization.closureNotice.title', { date: fmtDateTime(scheduled.closesAt) })}
        </span>
        <span className="opacity-80">{t('organization.closureNotice.whatStops')}</span>
        <span className="opacity-80">{t('organization.closureNotice.drive')}</span>
        {owner && (
          <Link to={`${settingsPath(slug)}#close-organization`} className="link opacity-80">
            {t('organization.closureNotice.cancelHint')}
          </Link>
        )}
      </div>
    </div>
  );
}
