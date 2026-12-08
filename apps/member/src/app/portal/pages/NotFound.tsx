import { Link } from 'react-router';
import { MagnifyingGlass } from 'phosphor-react';
import { Card } from '@/app/layout/MemberShell';
import { PortalShell } from '../components/PortalShell';

/** A shop or voucher that isn't this customer's reads exactly like one that doesn't exist. */
export function NotFound({ what }: { what: 'shop' | 'voucher' | 'page' }) {
  return (
    <PortalShell>
      <Card>
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <MagnifyingGlass size={36} className="text-base-content/50" aria-hidden />
          <p className="text-lg font-semibold">We couldn&apos;t find this {what}</p>
          <Link to="/" className="btn btn-primary min-h-11">
            Back to my shops
          </Link>
        </div>
      </Card>
    </PortalShell>
  );
}
