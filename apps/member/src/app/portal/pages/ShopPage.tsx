import { Link, useNavigate, useParams } from 'react-router';
import { Clock } from 'phosphor-react';
import { Card } from '@/app/layout/MemberShell';
import { points } from '@/app/receipts/receipt-words';
import { useBalanceCheck } from '@/queries/balance-check';
import { useActivity, usePrograms, useVouchers } from '@/queries/portal';
import type { MemberPortalProgram } from '@octap/internal-sdk';
import { ActivityRow } from '../components/ActivityRow';
import { BalanceCheckResult, WhatsThis } from '../components/BalanceCheck';
import { PortalShell } from '../components/PortalShell';
import { PortalProblem, PortalSkeleton } from '../components/PortalStates';
import { GoToShop, ShopLogo, VerifiedBusiness } from '../components/ShopParts';
import { VoucherCard } from '../components/VoucherCard';
import { formatShortDay, pointValueLine } from '../portal-words';
import { NotFound } from './NotFound';

/** M2: one shop. What to do comes first (balance, go to the shop); the checks sit at the end. */
export default function ShopPage() {
  const { membershipId = '' } = useParams();
  const programs = usePrograms();
  if (programs.isError)
    return (
      <PortalShell>
        <PortalProblem onRetry={() => void programs.refetch()} />
      </PortalShell>
    );
  if (!programs.data)
    return (
      <PortalShell>
        <PortalSkeleton label="Loading the shop" />
      </PortalShell>
    );
  const program = programs.data.programs.find((item) => item.membershipId === membershipId);
  if (!program) return <NotFound what="shop" />;
  return <Shop program={program} />;
}

function Shop({ program }: { program: MemberPortalProgram }) {
  const { shop } = program;
  const navigate = useNavigate();
  const vouchers = useVouchers();
  const balance = useBalanceCheck(program);
  const open = shop.status === 'ACTIVE';
  const here = (vouchers.data?.vouchers ?? []).filter(
    (voucher) => voucher.membershipId === program.membershipId && voucher.status === 'AVAILABLE',
  );
  const help = () => navigate(`/help?shop=${program.membershipId}`);

  return (
    <PortalShell>
      <header className="flex items-center gap-3">
        <ShopLogo shop={shop} />
        <div className="min-w-0">
          <h1 className="line-clamp-2 text-lg leading-tight font-semibold">{shop.name}</h1>
          <p className="flex flex-wrap items-center gap-x-1 text-xs text-base-content/70">
            Issued by {shop.name}
            {shop.verifiedBusiness && <span aria-hidden>·</span>}
            <VerifiedBusiness shop={shop} />
          </p>
        </div>
      </header>

      <Card>
        {open ? (
          <div className="flex flex-col gap-1">
            <p className="text-4xl font-semibold tracking-tight">{points(program.points)}</p>
            <p className="text-sm text-base-content/70">
              {pointValueLine(shop.name, program.pointValueVnd)}
            </p>
            {program.levelName && <p className="text-sm font-medium">{program.levelName} member</p>}
            {program.pointsOnTheWay > 0 && (
              <p className="text-sm text-base-content/60">
                +{program.pointsOnTheWay.toLocaleString('en-US')} on the way
              </p>
            )}
            {!shop.websiteUrl && <GoToShop shop={shop} className="mt-2" />}
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <p className="text-2xl font-semibold">{points(program.points)}</p>
            <p className="font-medium">{shop.name} no longer runs rewards with OctaP.</p>
            <p className="text-sm text-base-content/70">
              Your history stays here. Points could only be used at {shop.name}.
            </p>
          </div>
        )}
      </Card>

      {open && shop.websiteUrl && (
        // Stays in reach above the tab bar while the customer scrolls the history.
        <div className="sticky bottom-18 z-10">
          <GoToShop shop={shop} className="shadow-md" />
        </div>
      )}

      {open && program.expiring.length > 0 && (
        <Card>
          <h2 className="flex items-center gap-2 font-semibold">
            <Clock size={18} aria-hidden />
            Expiring soon
          </h2>
          <ul className="flex flex-col gap-1 text-sm">
            {program.expiring.map((bucket, index) => (
              <li key={index}>
                {points(bucket.points)} · {formatShortDay(bucket.expiresAt)}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {here.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="vouchers-here">
          <h2 id="vouchers-here" className="font-semibold">
            Your vouchers here
          </h2>
          {here.map((voucher) => (
            <VoucherCard key={voucher.serialCode} voucher={voucher} />
          ))}
        </section>
      )}

      <History program={program} />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {balance.run && (
            <>
              <button type="button" className="link min-h-11" onClick={balance.run}>
                Double-check this balance
              </button>
              <WhatsThis shop={shop.name} />
            </>
          )}
          <Link to={`/help?shop=${program.membershipId}`} className="link min-h-11 content-center">
            Something wrong?
          </Link>
        </div>
        <BalanceCheckResult program={program} check={balance.check} onShare={help} />
      </section>
    </PortalShell>
  );
}

function History({ program }: { program: MemberPortalProgram }) {
  const activity = useActivity(program.membershipId);
  const lines = activity.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Card>
      <h2 className="font-semibold">History</h2>
      {activity.isError ? (
        <div className="flex flex-col items-start gap-2 text-sm" role="alert">
          <p>We can&apos;t load your history right now. Please try again in a moment.</p>
          <button
            type="button"
            className="btn btn-sm min-h-11"
            onClick={() => void activity.refetch()}
          >
            Try again
          </button>
        </div>
      ) : !activity.data ? (
        <div className="skeleton h-24 w-full" aria-busy="true" aria-label="Loading your history" />
      ) : lines.length === 0 ? (
        <p className="text-sm text-base-content/70">Nothing here yet.</p>
      ) : (
        <ul className="-my-2">
          {lines.map((line, index) => (
            <ActivityRow key={`${line.at}-${index}`} line={line} shop={program.shop.name} />
          ))}
        </ul>
      )}
      {activity.hasNextPage && (
        <button
          type="button"
          className="btn btn-ghost btn-sm min-h-11 self-start"
          onClick={() => void activity.fetchNextPage()}
          disabled={activity.isFetchingNextPage}
        >
          Show earlier
        </button>
      )}
    </Card>
  );
}
