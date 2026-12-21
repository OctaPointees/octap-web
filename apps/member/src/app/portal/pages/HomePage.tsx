import { Link } from 'react-router';
import { ArrowRight, Clock, Ticket } from 'phosphor-react';
import type { MemberPortalProgram } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
import { Card } from '@/app/layout/MemberShell';
import { points } from '@/app/receipts/receipt-words';
import { useActivity, useProfile, usePrograms, useVouchers } from '@/queries/portal';
import { ActivityRow } from '../components/ActivityRow';
import { PortalShell } from '../components/PortalShell';
import { PortalProblem, PortalSkeleton } from '../components/PortalStates';
import { ShopLogo, VerifiedBusiness } from '../components/ShopParts';
import { arrivingLine, formatShortDay, pointValueLine, whenItEnds } from '../portal-words';
import { t } from '@octap/shared/i18n';

/**
 * M1 "My shops": what the customer has at each shop, side by side and never added up. Shops with
 * the latest activity come first, as Core sends them; nothing is ranked by points or value.
 */
export default function HomePage() {
  const profile = useProfile();
  const programs = usePrograms();
  const vouchers = useVouchers();

  if (programs.isError)
    return (
      <PortalShell>
        <PortalProblem onRetry={() => void programs.refetch()} />
      </PortalShell>
    );
  if (!programs.data)
    return (
      <PortalShell>
        <PortalSkeleton label={t('portal.homePage.loadingYourShops')} />
      </PortalShell>
    );

  const shops = programs.data.programs;
  const ready = (vouchers.data?.vouchers ?? []).filter((voucher) => voucher.status === 'AVAILABLE');
  const name = profile.data?.displayName?.split(' ')[0];

  return (
    <PortalShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {profile.data?.avatarUrl ? (
            <img
              src={profile.data.avatarUrl}
              alt=""
              className="size-11 rounded-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : null}
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {name ? t('portal.homePage.hiName', { name }) : t('portal.homePage.hi')}
            </h1>
            <p className="text-sm text-base-content/70">
              {t('portal.homePage.yourPointsAndVouchersShopBy')}
            </p>
          </div>
        </div>
        {ready.length > 0 && (
          <Link to="/vouchers" className="btn btn-soft btn-primary min-h-11">
            <Ticket size={18} aria-hidden />
            {ready.length === 1
              ? t('portal.homePage.s1VoucherReadyToUse')
              : t('portal.homePage.lengthVouchersReadyToUse', {
                  length: ready.length,
                })}
            <ArrowRight size={16} aria-hidden />
          </Link>
        )}
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="shops-heading">
        <h2 id="shops-heading" className="text-lg font-semibold">
          {t('portal.homePage.myShops')}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map((program) => (
            <ShopCard key={program.membershipId} program={program} />
          ))}
        </div>
        {shops.length === 1 && <RecentLines program={shops[0]} />}
      </section>
    </PortalShell>
  );
}

/** One shop's card: its own points, its own point value, and what is arriving or ending. */
export function ShopCard({ program }: { program: MemberPortalProgram }) {
  const { shop } = program;
  // PAUSED: OctaP suspended the shop for now; the points are kept and shown.
  const paused = shop.status === 'PAUSED';
  const closed = shop.status !== 'ACTIVE';
  const firstExpiring = program.expiring[0];
  return (
    <Link
      to={`/shops/${program.membershipId}`}
      className={cn(
        'flex flex-col gap-4 rounded-box border border-base-300 bg-base-100 p-5 transition-colors hover:border-primary/50',
        closed && 'opacity-70',
      )}
    >
      <div className="flex items-center gap-3">
        <ShopLogo shop={shop} />
        <div className="min-w-0">
          <p className="line-clamp-2 leading-tight font-semibold">{shop.name}</p>
          <VerifiedBusiness shop={shop} />
        </div>
      </div>
      {shop.closesAt && <ShopClosingNote name={shop.name} closesAt={shop.closesAt} />}
      {paused ? (
        <div className="flex flex-col gap-1 text-sm">
          <p className="text-3xl font-semibold tracking-tight">{points(program.points)}</p>
          <p className="font-medium">{t('portal.homePage.namePaused', { name: shop.name })}</p>
          <p className="text-base-content/70">{t('portal.homePage.pointsKeptWhilePaused')}</p>
        </div>
      ) : closed ? (
        <div className="text-sm">
          <p className="font-medium">
            {t('portal.homePage.nameNoLongerRunsRewardsWith', {
              name: shop.name,
            })}
          </p>
          <p className="text-base-content/70">
            {t('portal.homePage.yourHistoryStaysHerePointsCould', {
              name: shop.name,
            })}
          </p>
        </div>
      ) : program.points === 0 && program.pointsOnTheWay === 0 ? (
        <div>
          <p className="text-2xl font-semibold">{t('portal.homePage.noPointsYet')}</p>
          <p className="text-sm text-base-content/70">
            {t('portal.homePage.earnPointsWhenYouBuyAt', {
              name: shop.name,
            })}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-3xl font-semibold tracking-tight">{points(program.points)}</p>
          <p className="text-xs text-base-content/70">
            {pointValueLine(shop.name, program.pointValueVnd)}
          </p>
          {program.levelName && (
            <p className="text-sm font-medium">
              {t('portal.homePage.levelnameMember', {
                levelName: program.levelName,
              })}
            </p>
          )}
          {program.pointsOnTheWay > 0 && (
            <p className="text-sm text-base-content/70">{arrivingLine(program.pointsOnTheWay)}</p>
          )}
          {firstExpiring && (
            <p className="mt-1 flex items-center gap-1 self-start rounded-full bg-warning/20 px-2 py-0.5 text-sm font-medium">
              <Clock size={14} aria-hidden />
              {t('portal.homePage.pointsExpireExpiresat', {
                points: points(firstExpiring.points),
                expiresAt: whenItEnds(firstExpiring.expiresAt),
              })}
            </p>
          )}
        </div>
      )}
    </Link>
  );
}

/** With one shop only, its latest three lines sit right under the card. */
function RecentLines({ program }: { program: MemberPortalProgram }) {
  const activity = useActivity(program.membershipId);
  const lines = activity.data?.pages[0]?.items.slice(0, 3) ?? [];
  if (!lines.length) return null;
  return (
    <Card>
      <h3 className="font-semibold">{t('portal.homePage.history')}</h3>
      <ul className="-my-2">
        {lines.map((line, index) => (
          <ActivityRow
            key={`${line.at}-${index}`}
            line={line}
            shop={program.shop.name}
            membershipId={program.membershipId}
          />
        ))}
      </ul>
      <Link
        to={`/shops/${program.membershipId}`}
        className="btn btn-ghost btn-sm min-h-11 self-start"
      >
        {t('portal.homePage.seeAll')}
      </Link>
    </Card>
  );
}

/** The shop closes its rewards on a date (#19): use what you hold before then. */
export function ShopClosingNote({ name, closesAt }: { name: string; closesAt: string }) {
  return (
    <div role="note" className="rounded-box bg-warning/15 p-3 text-sm">
      <p className="font-medium">
        {t('portal.shopClosing.closesOn', { name, date: formatShortDay(closesAt) })}
      </p>
      <p className="text-base-content/70">{t('portal.shopClosing.useFirst')}</p>
    </div>
  );
}
