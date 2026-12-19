import { Warning } from 'phosphor-react';
import { AccountControls, GoogleSignInForm, useAuth } from '@octap/shared/authentication';
import { Button } from '@octap/shared/components';
import { useDeliveryStatus } from './hooks';
import { Messages } from './Messages';
import { SendCode } from './SendCode';
import { LanguageToggle, Trans } from '@octap/shared/language';
import { t } from '@octap/shared/i18n';

const ENVIRONMENT = import.meta.env.VITE_ENVIRONMENT ?? 'local';

function Shell({ children, signedIn }: { children: React.ReactNode; signedIn: boolean }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img src="/favicon.svg" className="size-9" alt="" />
          <div>
            <h1 className="text-xl font-bold">{t('common.app.testMessages')}</h1>
            <p className="text-xs opacity-60">
              {t('common.app.octapInternalEnvironment', {
                ENVIRONMENT: ENVIRONMENT,
              })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <LanguageToggle />
          {signedIn && <AccountControls />}
        </div>
      </header>
      {children}
    </div>
  );
}

/**
 * Signed in as a System Admin, on a Core that keeps codes as test messages: all of them with mock
 * delivery, only SMS ones with `smtp` (email codes are really emailed there, as on staging).
 */
function Workspace() {
  const status = useDeliveryStatus();
  if (status.isPending)
    return (
      <div className="flex justify-center py-24">
        <span
          className="loading loading-spinner loading-lg"
          aria-label={t('common.app.checkingCore')}
        />
      </div>
    );
  if (status.error)
    return (
      <div role="alert" className="alert alert-error alert-soft">
        <span>
          {status.error instanceof Error ? status.error.message : t('common.app.couldntReachCore')}
        </span>
        <Button className="btn-sm" onClick={() => void status.refetch()}>
          {t('common.app.tryAgain')}
        </Button>
      </div>
    );
  if (status.data.delivery === 'off')
    return (
      <div className="card bg-base-100 shadow-xs">
        <div className="card-body items-center py-16 text-center">
          <h2 className="card-title">{t('common.app.codesArentMockDeliveredOnThis')}</h2>
          <p className="max-w-md text-sm opacity-70">
            <Trans i18nKey="common.app.setMockDelivery" components={{ code: <code /> }} />
          </p>
        </div>
      </div>
    );
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <SendCode emailed={status.data.delivery === 'smtp'} />
      <Messages emailed={status.data.delivery === 'smtp'} />
    </div>
  );
}

export default function App() {
  const { identity, resuming, signOut } = useAuth();

  if (resuming)
    return (
      <Shell signedIn={false}>
        <div className="flex justify-center py-24">
          <span
            className="loading loading-spinner loading-lg"
            aria-label={t('common.app.signingYouInAgain')}
          />
        </div>
      </Shell>
    );

  if (!identity)
    return (
      <Shell signedIn={false}>
        <div className="card mx-auto w-full max-w-md bg-base-100 shadow-xs">
          <div className="card-body gap-4">
            <h2 className="card-title">{t('common.app.signIn')}</h2>
            <p className="text-sm opacity-70">{t('common.app.withTheGoogleAccountOfA')}</p>
            <GoogleSignInForm />
          </div>
        </div>
      </Shell>
    );

  if (identity.user.systemRole !== 'SYSTEM_ADMIN')
    return (
      <Shell signedIn>
        <div className="card mx-auto w-full max-w-md bg-base-100 shadow-xs">
          <div className="card-body items-center gap-3 text-center">
            <Warning size={48} className="text-error" aria-hidden />
            <h2 className="card-title">{t('common.app.systemAdminsOnly')}</h2>
            <p className="text-sm opacity-70">{t('common.app.thisAccountCantReadTestMessages')}</p>
            <Button className="btn-primary btn-sm" onClick={signOut}>
              {t('common.app.signOut')}
            </Button>
          </div>
        </div>
      </Shell>
    );

  return (
    <Shell signedIn>
      <Workspace />
    </Shell>
  );
}
