import { useEffect, type ReactNode } from 'react';
import { Outlet, useBlocker } from 'react-router';
import { ConfirmDialog } from '@octap/shared/components';
import { UnsavedChangesContext, useUnsavedChangesTracker } from '../hooks/useUnsavedChanges';
import { t } from '@octap/shared/i18n';

/**
 * Leaving a page with a form nobody saved asks first. Forms inside report through
 * `useReportUnsaved` (every `SettingsForm` does). Wraps its children, or the child route.
 */
export function UnsavedChangesGuard({ children }: { children?: ReactNode }) {
  const { report, hasUnsaved } = useUnsavedChangesTracker();

  // Another page: asks. A change of hash or query stays.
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

  return (
    <>
      <UnsavedChangesContext.Provider value={report}>
        {children ?? <Outlet />}
      </UnsavedChangesContext.Provider>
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
