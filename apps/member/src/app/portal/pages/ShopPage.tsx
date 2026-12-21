import { Link, useParams } from 'react-router';
import { Clock } from 'phosphor-react';
import { Card } from '@/app/layout/MemberShell';
import { points } from '@/app/receipts/receipt-words';
import { useBalanceCheck } from '@/queries/balance-check';
import { useActivity, usePrograms, useShopCampaigns, useVouchers } from '@/queries/portal';
import { pictureSrc } from '@/services/portal.service';
import type { MemberPortalCampaign, MemberPortalProgram } from '@octap/internal-sdk';
import { ActivityRow } from '../components/ActivityRow';
import { BalanceStatus } from '../components/BalanceCheck';
import { PortalShell } from '../components/PortalShell';
import { PortalProblem, PortalSkeleton } from '../components/PortalStates';
import { GoToShop, ShopLogo, VerifiedBusiness } from '../components/ShopParts';
import { VoucherCard } from '../components/VoucherCard';
import { arrivingLine, formatShortDay, pointValueLine } from '../portal-words';
import { ShopClosingNote } from './HomePage';
import { NotFound } from './NotFound';
import { t } from '@octap/shared/i18n';

/**
 * M2: one shop. On a desktop the balance and what to do with it sit on the left, the history on the
 * right; on a phone they stack in that order.
 */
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
        <PortalSkeleton label={t('portal.shopPage.loadingTheShop')} />
      </PortalShell>
    );
  const program = programs.data.programs.find((item) => item.membershipId === membershipId);
  if (!program) return <NotFound what="shop" />;
  // Keyed by shop, so nothing opened on one shop's page stays open on the next.
  return <Shop key={program.membershipId} program={program} />;
}

function Shop({ program }: { program: MemberPortalProgram }) {
  const { shop } = program;
  const vouchers = useVouchers();
  const check = useBalanceCheck(program);
  const open = shop.status === 'ACTIVE';
  const here = (vouchers.data?.vouchers ?? []).filter(
    (voucher) => voucher.membershipId === program.membershipId && voucher.status === 'AVAILABLE',
  );

  return (
    <PortalShell>
      <header className="flex flex-wrap items-center gap-4">
        <ShopLogo shop={shop} />
        <div className="min-w-0 flex-1">
          <h1 className="line-clamp-2 text-2xl leading-tight font-semibold tracking-tight">
            {shop.name}
          </h1>
          <VerifiedBusiness shop={shop} />
        </div>
        {open && shop.websiteUrl && (
          <GoToShop shop={shop} className="hidden w-auto md:inline-flex" />
        )}
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6">
          {shop.closesAt && <ShopClosingNote name={shop.name} closesAt={shop.closesAt} />}
          <Card>
            {open ? (
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium text-base-content/70">
                  {t('portal.shopPage.yourPoints')}
                </p>
                <p className="text-4xl font-semibold tracking-tight">{points(program.points)}</p>
                <p className="text-sm text-base-content/70">
                  {pointValueLine(shop.name, program.pointValueVnd)}
                </p>
                {program.levelName && (
                  <p className="text-sm font-medium">
                    {t('portal.shopPage.levelnameMember', {
                      levelName: program.levelName,
                    })}
                  </p>
                )}
                {program.pointsOnTheWay > 0 && (
                  <p className="text-sm text-base-content/70">
                    {arrivingLine(program.pointsOnTheWay)}
                  </p>
                )}
                {check && <BalanceStatus program={program} check={check} />}
                {!shop.websiteUrl && <GoToShop shop={shop} className="mt-2" />}
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <p className="text-2xl font-semibold">{points(program.points)}</p>
                {shop.status === 'PAUSED' ? (
                  <>
                    <p className="font-medium">
                      {t('portal.homePage.namePaused', { name: shop.name })}
                    </p>
                    <p className="text-sm text-base-content/70">
                      {t('portal.homePage.pointsKeptWhilePaused')}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-medium">
                      {t('portal.shopPage.nameNoLongerRunsRewardsWith', {
                        name: shop.name,
                      })}
                    </p>
                    <p className="text-sm text-base-content/70">
                      {t('portal.shopPage.yourHistoryStaysHerePointsCould', {
                        name: shop.name,
                      })}
                    </p>
                  </>
                )}
              </div>
            )}
          </Card>

          {open && program.expiring.length > 0 && (
            <Card>
              <h2 className="flex items-center gap-2 font-semibold">
                <Clock size={18} aria-hidden />
                {t('portal.shopPage.expiringSoon')}
              </h2>
              <ul className="flex flex-col gap-1 text-sm">
                {program.expiring.map((bucket, index) => (
                  <li key={`${bucket.expiresAt}-${index}`} className="flex justify-between gap-4">
                    <span>{points(bucket.points)}</span>
                    <span className="text-base-content/70">{formatShortDay(bucket.expiresAt)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {open && <CampaignsHere membershipId={program.membershipId} />}

          {here.length > 0 && (
            <section className="flex flex-col gap-3" aria-labelledby="vouchers-here">
              <div className="flex items-center justify-between gap-3">
                <h2 id="vouchers-here" className="font-semibold">
                  {t('portal.shopPage.yourVouchersHere')}
                </h2>
                <Link
                  to={`/vouchers?shop=${program.membershipId}`}
                  className="link min-h-11 content-center text-sm"
                >
                  {t('portal.shopPage.allVouchersHere')}
                </Link>
              </div>
              {here.map((voucher) => (
                <VoucherCard key={voucher.serialCode} voucher={voucher} showShop={false} />
              ))}
            </section>
          )}

          <Link
            to={`/help?shop=${program.membershipId}`}
            className="link min-h-11 content-center self-start text-sm"
          >
            {t('portal.shopPage.somethingWrong')}
          </Link>
        </div>

        <History program={program} />
      </div>

      {open && shop.websiteUrl && (
        // On a phone it stays in reach above the tab bar while the customer scrolls the history.
        <div className="sticky bottom-18 z-10 md:hidden">
          <GoToShop shop={shop} className="shadow-md" />
        </div>
      )}
    </PortalShell>
  );
}

function History({ program }: { program: MemberPortalProgram }) {
  const activity = useActivity(program.membershipId);
  const lines = activity.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Card className="lg:col-span-2">
      <h2 className="font-semibold">{t('portal.shopPage.history')}</h2>
      {activity.isError ? (
        <div className="flex flex-col items-start gap-2 text-sm" role="alert">
          <p>{t('portal.shopPage.weCantLoadYourHistoryRight')}</p>
          <button
            type="button"
            className="btn btn-sm min-h-11"
            onClick={() => void activity.refetch()}
          >
            {t('portal.shopPage.tryAgain')}
          </button>
        </div>
      ) : !activity.data ? (
        <div
          className="skeleton h-24 w-full"
          aria-busy="true"
          aria-label={t('portal.shopPage.loadingYourHistory')}
        />
      ) : lines.length === 0 ? (
        <p className="text-sm text-base-content/70">{t('portal.shopPage.nothingHereYet')}</p>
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
          {t('portal.shopPage.showEarlier')}
        </button>
      )}
    </Card>
  );
}

/** The shop's promotions running now, each with its cover and its detail pictures. Nothing while none. */
function CampaignsHere({ membershipId }: { membershipId: string }) {
  const campaigns = useShopCampaigns(membershipId).data?.campaigns ?? [];
  if (campaigns.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="campaigns-here">
      <h2 id="campaigns-here" className="font-semibold">
        {t('portal.shopPage.runningNow')}
      </h2>
      {campaigns.map((campaign) => (
        <CampaignCard key={campaign.id} campaign={campaign} />
      ))}
    </section>
  );
}

function CampaignCard({ campaign }: { campaign: MemberPortalCampaign }) {
  return (
    <Card className="gap-0 overflow-hidden p-0 sm:p-0">
      {campaign.coverImage && (
        <img
          src={pictureSrc(campaign.coverImage.url)}
          alt=""
          loading="lazy"
          className="aspect-video w-full object-cover"
        />
      )}
      <div className="flex flex-col gap-1 p-4">
        <h3 className="font-semibold">{campaign.name}</h3>
        <p className="text-sm text-base-content/70">
          {campaign.multiplierBps !== null &&
            `${t('portal.shopPage.timesPoints', { times: campaign.multiplierBps / 10_000 })} · `}
          {t('portal.shopPage.untilDay', { day: formatShortDay(campaign.endsAt) })}
        </p>
        {campaign.description && (
          <p className="text-sm whitespace-pre-line">{campaign.description}</p>
        )}
        {campaign.images.length > 0 && (
          <ul
            className="mt-2 flex gap-2 overflow-x-auto"
            aria-label={t('portal.shopPage.picturesOfName', { name: campaign.name })}
          >
            {campaign.images.map((image, index) => (
              <li key={image.id} className="shrink-0">
                <a href={pictureSrc(image.url)} target="_blank" rel="noreferrer">
                  <img
                    src={pictureSrc(image.url)}
                    alt={t('portal.shopPage.pictureNOfName', { n: index + 1, name: campaign.name })}
                    loading="lazy"
                    className="size-20 rounded-box object-cover"
                  />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
