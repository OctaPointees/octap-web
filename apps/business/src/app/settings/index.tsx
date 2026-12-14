import { useEffect } from 'react';
import { Navigate, NavLink, Outlet, useBlocker, useLocation } from 'react-router';
import { Info } from 'phosphor-react';
import { ConfirmDialog } from '@octap/shared/components';
import { PageHeader } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { settingsPath } from '@/app/organization/utils';
import { cn } from '@/utils/cn';
import { LEGACY_SECTION_HASHES, SETTINGS_GROUPS, type SettingsGroup } from './domain/groups';
import { UnsavedChangesContext, useUnsavedChangesTracker } from './hooks/useUnsavedChanges';
import { t } from '@octap/shared/i18n';

/**
 * The organization's settings, one page per group, with a row of tabs above them. Every member
 * can read them; only the Owner can change them, as Core allows, so a Business Developer gets the
 * same pages read-only. The exception is the sign-in origins, which both can change. Leaving a
 * page with unsaved changes asks first.
 */
export default function SettingsLayout() {
  const { slug, owner } = useOrganization();
  const { pathname, search, hash } = useLocation();
  const { report, hasUnsaved } = useUnsavedChangesTracker();

  // Another settings page, or anywhere else in the app: a change of hash or query stays.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsaved && currentLocation.pathname !== nextLocation.pathname,
  );
  // Closing the tab or reloading: the browser asks in its own words.
  useEffect(() => {
    if (!hasUnsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsaved]);

  // A link to a section, such as #refund-policy, lands on it once the page is drawn.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash, pathname]);

  // The settings used to be one page with a hash per section. Only that page's links move: on a
  // group's own page the same hash (`vouchers#refund-policy`) is where it should land, and moving
  // it again would redirect to itself and draw nothing.
  const onIndex = pathname.replace(/\/+$/, '') === settingsPath(slug);
  const legacy = onIndex ? LEGACY_SECTION_HASHES[hash] : undefined;
  if (legacy) {
    const [group, section] = legacy.split('#');
    return (
      <Navigate
        to={`${settingsPath(slug, group as SettingsGroup)}${search}${section ? `#${section}` : ''}`}
        replace
      />
    );
  }

  const tab = ({ isActive }: { isActive: boolean }) =>
    cn(
      '-mb-px flex border-b-2 border-transparent py-3 whitespace-nowrap text-base-content/70 outline-none hover:text-base-content focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset',
      isActive && 'border-primary font-semibold text-primary hover:text-primary',
    );

  return (
    <>
      <PageHeader
        title={t('settings.settings.settings')}
        description={t('settings.settings.controlsHowYourOrganizationOperates')}
      />
      {!owner && (
        <p role="note" className="mb-6 flex items-start gap-2 text-sm opacity-75">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
          {t('settings.settings.youCanChangeTheSignIn')}
        </p>
      )}
      <nav aria-label={t('settings.settings.settings')} className="mb-6 border-b border-base-300">
        <ul className="-mx-1 flex gap-6 overflow-x-auto overflow-y-hidden px-1">
          {SETTINGS_GROUPS.map((group) => (
            <li key={group.path} className="shrink-0">
              <NavLink to={settingsPath(slug, group.path || undefined)} end className={tab}>
                {group.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0">
        <UnsavedChangesContext.Provider value={report}>
          <Outlet />
        </UnsavedChangesContext.Provider>
      </div>

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => !open && blocker.state === 'blocked' && blocker.reset()}
        title={t('settings.settings.leaveWithoutSaving')}
        description={t('settings.settings.youHaveChangesOnThisPage')}
        confirmLabel={t('settings.settings.leave')}
        tone="warning"
        onConfirm={() => blocker.state === 'blocked' && blocker.proceed()}
      />
    </>
  );
}
