import { t } from '@octap/shared/i18n';
/** Marks a key that works against the test ledger, not real points. */
export function SandboxBadge() {
  return (
    <span
      className="badge badge-soft badge-info badge-sm shrink-0"
      title={t('api-keys.sandboxBadge.forTestingNeverTouchesRealPoints')}
    >
      {t('api-keys.sandboxBadge.sandbox')}
    </span>
  );
}
