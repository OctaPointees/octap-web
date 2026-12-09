import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { ShareNetwork } from 'phosphor-react';
import { Card } from '@/app/layout/MemberShell';
import { points } from '@/app/receipts/receipt-words';
import { usePrograms, useVouchers } from '@/queries/portal';
import { PortalShell } from '../components/PortalShell';
import { PortalSkeleton } from '../components/PortalStates';
import { GoToShop } from '../components/ShopParts';
import { formatShortDay } from '../portal-words';

/** OctaP support's address, set per deployment; the line is left out until there is one. */
const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL as string | undefined;

/**
 * M5 "Something wrong?". The shop gives and takes back points, so it is the first to ask; "Share
 * details" hands it what it needs to look the matter up, and never the customer's email or phone.
 */
export default function HelpPage() {
  const [params] = useSearchParams();
  const programs = usePrograms();
  const vouchers = useVouchers();
  const [copied, setCopied] = useState(false);

  if (!programs.data)
    return (
      <PortalShell>
        <PortalSkeleton label="Loading" />
      </PortalShell>
    );

  const program = programs.data.programs.find((item) => item.membershipId === params.get('shop'));
  const voucher = vouchers.data?.vouchers.find((item) => item.serialCode === params.get('voucher'));
  const shopName = program?.shop.name ?? 'the shop';

  async function share() {
    const lines = [
      `Shop: ${shopName}`,
      `Date: ${formatShortDay(new Date().toISOString())}`,
      ...(voucher
        ? [
            `Voucher: ${voucher.title}`,
            `Reference: ${voucher.serialCode}`,
            `Receipt: ${window.location.origin}${voucher.receiptPath}`,
          ]
        : program
          ? [`Points shown: ${points(program.points)}`]
          : []),
    ];
    const text = lines.join('\n');
    try {
      if (navigator.share) {
        await navigator.share({ title: `Rewards at ${shopName}`, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // The share sheet was closed, or the clipboard is blocked: nothing to undo.
    }
  }

  return (
    <PortalShell>
      <div className="flex w-full max-w-2xl flex-col gap-6">
        <h1 className="text-2xl font-semibold tracking-tight">Something wrong?</h1>
        <Card>
          {program && program.pointsOnTheWay > 0 ? (
            <p className="text-sm">
              Some points are still being verified. Check again in a minute.
            </p>
          ) : (
            <p className="text-sm">Points from a purchase usually appear within a minute.</p>
          )}
        </Card>
        <Card>
          <p className="text-sm">
            Points are given and taken back by {shopName}, not by OctaP. Contact them first.
          </p>
          <div className="flex flex-wrap gap-3">
            {program && <GoToShop shop={program.shop} className="sm:w-auto" />}
            <button type="button" className="btn btn-outline min-h-11" onClick={share}>
              <ShareNetwork size={16} aria-hidden />
              Share details
            </button>
          </div>
          {copied && (
            <p className="text-sm" role="status">
              Copied. Paste it into your message to {shopName}.
            </p>
          )}
        </Card>
        {SUPPORT_EMAIL && (
          <p className="text-sm text-base-content/70">
            Still stuck? Write to OctaP support at{' '}
            <a className="link" href={`mailto:${SUPPORT_EMAIL}`}>
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        )}
      </div>
    </PortalShell>
  );
}
