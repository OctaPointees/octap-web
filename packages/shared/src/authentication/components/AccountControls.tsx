import { useState } from 'react';
import { notify } from '../../components/toast';
import { useAuth } from '../hooks/useAuth';
import { t } from '../../i18n';

/** Refresh access and sign out, for screens that block the signed-in user (no access, errors). */
export function AccountControls() {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  if (!auth.identity) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs hidden xl:block">
        {auth.identity.user.systemRole === 'SYSTEM_ADMIN'
          ? t('authentication.accountControls.systemAdmin')
          : t('authentication.accountControls.systemUser')}
      </span>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          auth
            .refresh()
            .then(() => notify.success(t('authentication.accountControls.accessRefreshed')))
            .catch((cause) =>
              notify.error(cause, t('authentication.accountControls.thatDidNotWork')),
            )
            .finally(() => setBusy(false));
        }}
      >
        {t('authentication.accountControls.refreshAccess')}
      </button>
      <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={auth.signOut}>
        {t('authentication.accountControls.signOut')}
      </button>
    </div>
  );
}
