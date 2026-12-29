import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Flag, ShareNetwork } from 'phosphor-react';
import { Card } from '@/app/layout/MemberShell';
import { atSentenceEnd, points } from '@/app/receipts/receipt-words';
import { usePrograms, useVouchers } from '@/queries/portal';
import { PortalShell } from '../components/PortalShell';
import { PortalProblem, PortalSkeleton } from '../components/PortalStates';
import { GoToShop } from '../components/ShopParts';
import { formatShortDay } from '../portal-words';
import { t } from '@octap/shared/i18n';

/** OctaP support's address, set per deployment; the line is left out until there is one. */
const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined) || 'mndkhanh@gmail.com';

/**
 * M5 "Something wrong?". The shop gives and takes back points, so it is the first to ask; "Share
 * details" hands it what it needs to look the matter up, and never the customer's email or phone.
 */
export default function HelpPage() {
  const [params] = useSearchParams();
  const programs = usePrograms();
  const vouchers = useVouchers();
  const [copied, setCopied] = useState(false);

  if (programs.isError)
    return (
      <PortalShell>
        <PortalProblem onRetry={() => void programs.refetch()} />
      </PortalShell>
    );
  if (!programs.data)
    return (
      <PortalShell>
        <PortalSkeleton label={t('portal.helpPage.loading')} />
      </PortalShell>
    );

  const program = programs.data.programs.find((item) => item.membershipId === params.get('shop'));
  const voucher = vouchers.data?.vouchers.find((item) => item.serialCode === params.get('voucher'));
  const shopName = program?.shop.name ?? t('portal.helpPage.theShop');

  async function share() {
    const lines = [
      t('portal.helpPage.share.shop', { shop: shopName }),
      t('portal.helpPage.share.date', { date: formatShortDay(new Date().toISOString()) }),
      ...(voucher
        ? [
            t('portal.helpPage.share.voucher', { title: voucher.title }),
            t('portal.helpPage.share.reference', { reference: voucher.serialCode }),
            t('portal.helpPage.share.receipt', {
              url: `${window.location.origin}${voucher.receiptPath}`,
            }),
          ]
        : program
          ? [
              t('portal.helpPage.pointsShownPoints', {
                points: points(program.points),
              }),
            ]
          : []),
    ];
    const text = lines.join('\n');
    try {
      if (navigator.share) {
        await navigator.share({
          title: t('portal.helpPage.rewardsAtShopname', {
            shopName: shopName,
          }),
          text,
        });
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
        <h1 className="text-2xl font-semibold tracking-tight">
          {t('portal.helpPage.somethingWrong')}
        </h1>
        <Card>
          {program && program.pointsOnTheWay > 0 ? (
            <p className="text-sm">{t('portal.helpPage.somePointsAreStillBeingVerified')}</p>
          ) : (
            <p className="text-sm">{t('portal.helpPage.pointsFromAPurchaseUsuallyAppear')}</p>
          )}
        </Card>
        {program && program.shop.status === 'ACTIVE' && (
          <Card>
            <p className="text-sm">
              {t('portal.helpPage.reportFromShop', { shopName: program.shop.name })}
            </p>
            <Link
              to={`/shops/${program.membershipId}#reports`}
              className="btn btn-primary min-h-11 self-start"
            >
              <Flag size={16} aria-hidden />
              {t('portal.helpPage.reportAProblem')}
            </Link>
          </Card>
        )}
        <Card>
          <p className="text-sm">
            {t('portal.helpPage.pointsAreGivenAndTakenBack', {
              shopName: shopName,
            })}
          </p>
          <div className="flex flex-wrap gap-3">
            {program && <GoToShop shop={program.shop} className="sm:w-auto" />}
            <button type="button" className="btn btn-outline min-h-11" onClick={share}>
              <ShareNetwork size={16} aria-hidden />
              {t('portal.helpPage.shareDetails')}
            </button>
          </div>
          {copied && (
            <p className="text-sm" role="status">
              {t('portal.helpPage.copiedPasteItIntoYourMessage', {
                shopName: atSentenceEnd(shopName),
              })}
            </p>
          )}
        </Card>
        {SUPPORT_EMAIL && (
          <p className="text-sm text-base-content/70">
            {t('portal.helpPage.stillStuckWriteToOctapSupport')}{' '}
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
