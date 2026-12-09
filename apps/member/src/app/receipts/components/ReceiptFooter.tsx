import { Link } from 'react-router';
import { usePortalSession } from '@/app/portal/session';

/** Opened from a shared link, a receipt invites the customer in; inside the portal, it leads back. */
export function ReceiptFooter() {
  const { session } = usePortalSession();
  return (
    <Link to="/" className="btn btn-ghost min-h-11 self-center">
      {session ? 'Back to my shops' : 'Sign in to see your full history'}
    </Link>
  );
}
