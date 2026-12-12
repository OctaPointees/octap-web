import { Warning } from 'phosphor-react';
import { useAuth } from '@octap/shared/authentication';
import { Button } from '@octap/shared/components';

import AdminAuthentication from './features/authentication';
import AdminDashboard from './features/dashboard';
import { t } from '@octap/shared/i18n';

/** Shown while a reload signs the returning admin in again. */
function CheckingSession() {
  const { cancelResume } = useAuth();
  return (
    <div
      className="screen-wrapper flex place-center bg-contain bg-no-repeat flex-col"
      style={{ backgroundImage: 'url(/illustrations/server.png)' }}
      role="status"
      aria-label={t('common.app.checkingSession')}
    >
      <div className="flex flex-col place-center w-1/3 h-1/3 gap-8 bg-base-300/58 backdrop-blur-2xl rounded-box">
        <img src="/favicon.svg" className="size-30" alt="" />
        <span className="loading loading-spinner loading-lg" />
        {t('common.app.fetchingTheLatestDataForYou')}
        <Button className="btn-ghost btn-sm" onClick={cancelResume}>
          {t('common.app.signInWithGoogleInstead')}
        </Button>
      </div>

      <div className="text-base-content/67 text-center py-8">
        <div className="font-bold">
          {t('common.app.version100')}{' '}
          <span>ENV_{import.meta.env['VITE_ENVIRONMENT'] ?? 'UNKNOWN'}</span>
        </div>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const { identity, resuming, signOut } = useAuth();

  if (resuming) return <CheckingSession />;
  if (!identity) return <AdminAuthentication />;

  if (identity.user.systemRole !== 'SYSTEM_ADMIN') {
    return (
      <div className="screen-wrapper flex flex-col place-center gap-5 p-6 text-center">
        <Warning size={56} className="text-error" />
        <div>
          <h1 className="text-2xl font-bold">{t('common.app.accessDenied')}</h1>
          <p className="mt-2 text-base-content/70">
            {t('common.app.thisAccountDoesNotHaveSystem')}
          </p>
        </div>
        <Button className="btn-primary" onClick={signOut}>
          {t('common.app.signOut')}
        </Button>
      </div>
    );
  }

  return <AdminDashboard />;
}
