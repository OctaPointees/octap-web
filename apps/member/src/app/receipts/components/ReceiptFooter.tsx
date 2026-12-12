import { Link } from 'react-router';
import { usePortalSession } from '@/app/portal/session';
import { t } from '@octap/shared/i18n';

/** Opened from a shared link, a receipt invites the customer in; inside the portal, it leads back. */
export function ReceiptFooter() {
  const { session } = usePortalSession();
  return (
    <Link to="/" className="btn btn-ghost min-h-11 self-center">
      {session
        ? t('receipts.receiptFooter.backToMyShops')
        : t('receipts.receiptFooter.signInToSeeYourFull')}
    </Link>
  );
}
