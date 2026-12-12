import { Link } from 'react-router';
import { t } from '@octap/shared/i18n';

export default function NotFoundPage() {
  return (
    <div className="app-wrapper flex flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="text-7xl font-bold text-primary">404</div>
      <p className="opacity-70">{t('common.notFoundPage.thisPageDoesntExistInThe')}</p>
      <Link to="/" className="btn btn-primary">
        {t('common.notFoundPage.backToHome')}
      </Link>
    </div>
  );
}
