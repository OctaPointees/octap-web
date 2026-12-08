import { Link } from 'react-router';
import { Clock } from 'phosphor-react';
import type { MemberPortalProgram, MemberPortalVoucher } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
import { Card } from '@/app/layout/MemberShell';
import { points } from '@/app/receipts/receipt-words';
import { useActivity, useProfile, usePrograms, useVouchers } from '@/queries/portal';
import { ActivityRow } from '../components/ActivityRow';
import { PortalShell } from '../components/PortalShell';
import { PortalProblem, PortalSkeleton } from '../components/PortalStates';
import { ShopLogo, VerifiedBusiness } from '../components/ShopParts';
import { VoucherCard } from '../components/VoucherCard';
import { formatShortDay, isSoon, pointValueLine, whenItEnds } from '../portal-words';

const MAX_REMINDERS = 3;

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
        <PortalSkeleton label="Loading your shops" />
      </PortalShell>
    );

  const shops = programs.data.programs;
  const ready = (vouchers.data?.vouchers ?? []).filter((voucher) => voucher.status === 'AVAILABLE');
  const name = profile.data?.displayName?.split(' ')[0];

  return (
    <PortalShell>
      <Link to="/account" className="flex min-h-11 items-center gap-3">
        {profile.data?.avatarUrl ? (
          <img
            src={profile.data.avatarUrl}
            alt=""
            className="size-10 rounded-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : null}
        <h1 className="text-xl font-semibold">{name ? `Hi, ${name}` : 'Hi'}</h1>
      </Link>

      <Reminders shops={shops} vouchers={ready} />

      {ready.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="ready-heading">
          <h2 id="ready-heading" className="font-semibold">
            Ready to use
          </h2>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
            {ready.map((voucher) => (
              <VoucherCard
                key={voucher.serialCode}
                voucher={voucher}
                className="w-56 shrink-0 snap-start"
              />
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3" aria-labelledby="shops-heading">
        <h2 id="shops-heading" className="font-semibold">
          My shops
        </h2>
        {shops.map((program) => (
          <ShopCard key={program.membershipId} program={program} />
        ))}
        {shops.length === 1 && <RecentLines program={shops[0]} />}
      </section>
    </PortalShell>
  );
}

interface Reminder {
  key: string;
  at: string;
  text: string;
  to: string;
}

/** Points and vouchers ending within 30 days, soonest first; at most three lines. */
function Reminders({
  shops,
  vouchers,
}: {
  shops: MemberPortalProgram[];
  vouchers: MemberPortalVoucher[];
}) {
  const reminders: Reminder[] = [
    ...shops
      .filter((program) => program.shop.status === 'ACTIVE')
      .flatMap((program) =>
        program.expiring.map((bucket, index) => ({
          key: `${program.membershipId}-${index}`,
          at: bucket.expiresAt,
          text: `${points(bucket.points)} at ${program.shop.name} expire ${whenItEnds(bucket.expiresAt)}`,
          to: `/shops/${program.membershipId}`,
        })),
      ),
    ...vouchers
      .filter((voucher) => isSoon(voucher.expiresAt))
      .map((voucher) => ({
        key: voucher.serialCode,
        at: voucher.expiresAt!,
        text: `Your '${voucher.title}' voucher at ${voucher.shopName} ends ${whenItEnds(voucher.expiresAt!)}`,
        to: `/vouchers/${encodeURIComponent(voucher.serialCode)}`,
      })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  if (!reminders.length) return null;
  const more = reminders.length - MAX_REMINDERS;
  return (
    <section
      aria-label="Ending soon"
      className="flex flex-col rounded-box border border-warning/40 bg-warning/10 px-4 py-2"
    >
      <ul>
        {reminders.slice(0, MAX_REMINDERS).map((reminder) => (
          <li key={reminder.key}>
            <Link to={reminder.to} className="flex min-h-11 items-center gap-2 text-sm">
              <Clock size={18} className="shrink-0" aria-hidden />
              {reminder.text}
            </Link>
          </li>
        ))}
      </ul>
      {more > 0 && <p className="pb-2 pl-7 text-sm text-base-content/70">+{more} more</p>}
    </section>
  );
}

/** One shop's card: its own points, its own point value, and what is on the way or ending. */
export function ShopCard({ program }: { program: MemberPortalProgram }) {
  const { shop } = program;
  const closed = shop.status !== 'ACTIVE';
  const firstExpiring = program.expiring[0];
  return (
    <Link
      to={`/shops/${program.membershipId}`}
      className={cn(
        'flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-4 hover:border-primary/50',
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
      {closed ? (
        <div className="text-sm">
          <p className="font-medium">{shop.name} no longer runs rewards with OctaP.</p>
          <p className="text-base-content/70">
            Your history stays here. Points could only be used at {shop.name}.
          </p>
        </div>
      ) : program.points === 0 && program.pointsOnTheWay === 0 ? (
        <div>
          <p className="text-2xl font-semibold">No points yet</p>
          <p className="text-sm text-base-content/70">Earn points when you buy at {shop.name}.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-3xl font-semibold tracking-tight">{points(program.points)}</p>
          <p className="text-xs text-base-content/70">
            {pointValueLine(shop.name, program.pointValueVnd)}
          </p>
          {program.levelName && <p className="text-sm font-medium">{program.levelName} member</p>}
          {firstExpiring && (
            <p className="flex items-center gap-1 self-start rounded-full bg-warning/20 px-2 py-0.5 text-sm font-medium">
              <Clock size={14} aria-hidden />
              {program.expiring[0].points.toLocaleString('en-US')} expire on{' '}
              {formatShortDay(firstExpiring.expiresAt)}
            </p>
          )}
          {program.pointsOnTheWay > 0 && (
            <p className="text-sm text-base-content/60">
              +{program.pointsOnTheWay.toLocaleString('en-US')} on the way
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
      <h3 className="font-semibold">History</h3>
      <ul className="-my-2">
        {lines.map((line, index) => (
          <ActivityRow key={`${line.at}-${index}`} line={line} shop={program.shop.name} />
        ))}
      </ul>
      <Link
        to={`/shops/${program.membershipId}`}
        className="btn btn-ghost btn-sm min-h-11 self-start"
      >
        See all
      </Link>
    </Card>
  );
}
