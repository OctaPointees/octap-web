import { createPortal } from 'react-dom';
import { t } from '@octap/shared/i18n';
import { Loader } from '@/components/shared/Loader';

/**
 * Dims the whole screen while the camera check is being verified, so the page can't be used and
 * reads as busy. Shown from the moment the last frame is taken until Core answers.
 */
export function CheckingOverlay() {
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-6 backdrop-blur-sm">
      <div className="grid justify-items-center gap-1 rounded-box bg-base-100 px-8 py-6 text-center shadow-xl">
        <Loader size="lg" label={t('organization.checkingOverlay.checking')} />
        <p className="font-semibold">{t('organization.checkingOverlay.checking')}</p>
        <p className="max-w-xs text-sm text-base-content/70">
          {t('organization.checkingOverlay.keepOpen')}
        </p>
      </div>
    </div>,
    document.body,
  );
}
