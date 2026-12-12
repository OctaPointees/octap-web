import { GoogleSignInForm } from '@octap/shared/authentication';
import { t } from '@octap/shared/i18n';

/** The sign-in side: Google only. Core checks the account for the System Admin role. */
export function SignInPanel() {
  return (
    <div className="max-w-115 flex flex-1 flex-col justify-center gap-4 rounded-box h-full">
      <div>
        <h2 className="text-2xl font-bold">{t('authentication.components.signInWithGoogle')}</h2>
        <p className="mt-2 text-sm text-base-content/67">
          {t('authentication.components.useYourGoogleAccountYourPermissions')}
        </p>
      </div>
      <GoogleSignInForm />
    </div>
  );
}

export function LeftPanel() {
  return (
    <div className="flex flex-1 flex-col p-4">
      <img src="/favicon.svg" className="size-24" />

      <div className="space-y-1 my-4">
        <div className="text-lg">{t('authentication.components.signInTo')}</div>
        <div className="text-3xl font-bold text-primary">
          {t('authentication.components.octapBackOffice')}
        </div>
      </div>

      <div className="flex-1"></div>

      <div className="text-justify max-w-2xl mt-4 text-base-content/67">
        {t('authentication.components.systemDashboardLoginAreYouA')}{' '}
        <a href="#" className="underline font-medium hover:text-primary">
          {t('authentication.components.logInHere')}
        </a>
        {t('authentication.components.lookingForTheCustomerPortal')}{' '}
        <a href="#" className="underline font-medium hover:text-primary">
          {t('authentication.components.logInHere')}
        </a>
        .
      </div>
    </div>
  );
}
