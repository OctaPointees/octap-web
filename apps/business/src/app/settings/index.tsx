import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Info } from 'phosphor-react';
import { PageHeader } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath, settingsPath } from '@/app/organization/utils';
import { MOVED_SECTION_HASHES } from './domain/groups';
import { UnsavedChangesGuard } from './components/UnsavedChangesGuard';
import { t } from '@octap/shared/i18n';

/**
 * The organization's settings, on one page (General and Legal information were tabs until
 * 2026-12-20). Every member can read them; only the Owner can change them, as Core allows, so a
 * Business Developer gets the same page read-only. Leaving with unsaved changes asks first.
 */
export default function SettingsLayout() {
  const { slug, owner } = useOrganization();
  const { pathname, search, hash } = useLocation();

  // A link to a section, such as #refund-policy, lands on it once the page is drawn.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash, pathname]);

  // The settings used to be one page with a hash per section. Only that page's links move.
  const onIndex = pathname.replace(/\/+$/, '') === settingsPath(slug);
  const moved = onIndex ? MOVED_SECTION_HASHES[hash] : undefined;
  if (moved) {
    const [page, section] = moved.split('#');
    return (
      <Navigate
        to={`${organizationPath(slug)}/${page}${search}${section ? `#${section}` : ''}`}
        replace
      />
    );
  }

  return (
    <>
      <PageHeader
        title={t('settings.settings.settings')}
        description={t('settings.settings.controlsHowYourOrganizationOperates')}
      />
      {!owner && (
        <p role="note" className="mb-6 flex items-start gap-2 text-sm opacity-75">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
          {t('settings.settings.onlyTheOwnerChangesSettings')}
        </p>
      )}
      <div className="min-w-0">
        <UnsavedChangesGuard />
      </div>
    </>
  );
}
