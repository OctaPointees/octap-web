import { useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Info, QrCode, Warning } from 'phosphor-react';
import type {
  LicenseDto,
  LicenseOrderDto,
  LicensePlanDto,
  LicenseUsage,
} from '@octap/internal-sdk';
import { Button, ConfirmDialog } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtDate, fmtNumber, fmtVnd } from '@/utils/format';
import {
  buyablePlans,
  FEATURE_LABELS,
  featureLostMessage,
  featuresLost,
  LIMIT_KEYS,
  LIMIT_LABELS,
  limitShortfalls,
  orderTotal,
  purchaseTiming,
  type PurchaseTiming,
} from '../domain/license';
import {
  useCancelOrder,
  useLicenseOrder,
  useLicensePlans,
  usePlaceOrder,
} from '../hooks/useLicense';
import { PaymentDetails } from './PaymentDetails';
import { t } from '@octap/shared/i18n';

export type CheckoutStart =
  { step: 'plan' } | { step: 'term'; planId: string } | { step: 'pay'; order: LicenseOrderDto };

type Step = 'plan' | 'term' | 'review' | 'pay';

const STEPS: Array<{ step: Step; label: string }> = [
  {
    step: 'plan',
    get label() {
      return t('billing.checkout.plan');
    },
  },
  {
    step: 'term',
    get label() {
      return t('billing.checkout.term');
    },
  },
  {
    step: 'review',
    get label() {
      return t('billing.checkout.review');
    },
  },
  {
    step: 'pay',
    get label() {
      return t('billing.checkout.pay');
    },
  },
];

const NEXT_LABEL: Partial<Record<Step, string>> = {
  get plan() {
    return t('billing.checkout.term');
  },
  get term() {
    return t('billing.checkout.review');
  },
};

/**
 * The Owner buys or renews in four steps: a plan, a term, a review of when it starts and what
 * changes, then a VietQR to pay by bank transfer. The order lives in Core, so leaving loses
 * nothing: Plan & Billing keeps showing the payment waiting.
 */
export function Checkout({
  start,
  license,
  usage,
  pending,
  onExit,
  onPlaced,
}: {
  start: CheckoutStart;
  license: LicenseDto | null;
  usage: LicenseUsage | null;
  /** The order already waiting, which another choice cancels. */
  pending: LicenseOrderDto | null;
  /** Back to Plan & Billing. */
  onExit: () => void;
  /** An order was placed: its QR code is on screen now. */
  onPlaced: (order: LicenseOrderDto) => void;
}) {
  const plans = useLicensePlans();
  const place = usePlaceOrder();
  const cancel = useCancelOrder();
  const [step, setStep] = useState<Step>(start.step);
  // Which way the last move went, so the next step comes in from that side. None on arrival: the
  // page itself comes in then.
  const [direction, setDirection] = useState<'none' | 'forward' | 'back'>('none');
  const go = (next: Step) => {
    const at = (s: Step) => STEPS.findIndex((x) => x.step === s);
    setDirection(at(next) >= at(step) ? 'forward' : 'back');
    setStep(next);
  };
  const [planId, setPlanId] = useState<string | null>(
    start.step === 'term' ? start.planId : start.step === 'pay' ? start.order.planId : null,
  );
  const [term, setTerm] = useState<number | null>(
    start.step === 'pay' ? start.order.termMonths : null,
  );
  const [orderId, setOrderId] = useState<string | null>(
    start.step === 'pay' ? start.order.id : null,
  );
  // Worked out before paying: once paid, the license in force has changed.
  const [timing, setTiming] = useState<PurchaseTiming | null>(
    start.step === 'pay' ? purchaseTiming(license, start.order.tier) : null,
  );
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const order = useLicenseOrder(orderId);

  const buyable = buyablePlans(plans.data ?? []);
  const plan = buyable.find((p) => p.id === planId) ?? null;
  const replacesPending =
    !!pending && !!plan && (pending.planId !== plan.id || pending.termMonths !== term);

  const placeOrder = (
    choice: { planId: string; termMonths: number },
    tier: LicensePlanDto['tier'],
  ) =>
    place.mutate(choice, {
      onSuccess: (placed) => {
        setTiming(purchaseTiming(license, tier));
        setOrderId(placed.id);
        go('pay');
        onPlaced(placed);
      },
    });

  const title =
    step === 'pay'
      ? t('billing.checkout.payByBankTransfer')
      : license
        ? t('billing.checkout.renewOrChangePlan')
        : t('billing.checkout.chooseAPlan');

  const body =
    step === 'pay' ? (
      order.error ? (
        <ErrorState error={order.error} onRetry={() => void order.refetch()} />
      ) : !order.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-64" />
      ) : (
        <PaymentDetails
          order={order.data}
          startsLater={timing?.kind === 'RENEWAL' ? timing.startsAt : null}
          canceling={cancel.isPending}
          onCancel={() => setConfirmingCancel(true)}
          onDone={onExit}
          onNewOrder={() =>
            placeOrder(
              { planId: order.data.planId, termMonths: order.data.termMonths },
              order.data.tier,
            )
          }
        />
      )
    ) : plans.error ? (
      <ErrorState error={plans.error} onRetry={() => void plans.refetch()} />
    ) : !plans.data ? (
      <Loader variant="loading2" size="lg" block className="min-h-64" />
    ) : !buyable.length ? (
      <EmptyState
        title={t('billing.checkout.noPlansOnSaleRightNow')}
        description={t('billing.checkout.contactOctapToRenewOrChange')}
      />
    ) : step === 'plan' ? (
      <PlanStep
        plans={buyable}
        license={license}
        usage={usage}
        selected={planId}
        onSelect={(id) => {
          setPlanId(id);
          setTerm(null);
        }}
      />
    ) : !plan ? (
      <EmptyState
        title={t('billing.checkout.thatPlanIsNoLongerOn')}
        description={t('billing.checkout.goBackAndPickAnother')}
      />
    ) : step === 'term' ? (
      <TermStep plan={plan} term={term} onTerm={setTerm} />
    ) : (
      term && (
        <ReviewStep
          plan={plan}
          term={term}
          license={license}
          usage={usage}
          replacesPending={replacesPending}
        />
      )
    );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <Stepper current={step} />
      </div>

      <div
        key={step}
        className={cn({
          'animate-step-forward': direction === 'forward',
          'animate-step-back': direction === 'back',
        })}
      >
        {body}
      </div>

      {step !== 'pay' && (
        <footer className="flex flex-wrap items-center gap-2 border-t border-base-300 px-4 py-4 sm:px-6">
          {step !== 'plan' && (
            <Button className="btn-ghost" onClick={() => go(step === 'review' ? 'term' : 'plan')}>
              <ArrowLeft size={16} className="mr-2" aria-hidden /> {t('billing.checkout.back')}
            </Button>
          )}
          <Button className="btn-ghost ml-auto" onClick={onExit}>
            {t('billing.checkout.cancel')}
          </Button>
          {step === 'review' && plan && term ? (
            <Button
              className={replacesPending ? 'btn-warning' : 'btn-primary'}
              loading={place.isPending}
              onClick={() => placeOrder({ planId: plan.id, termMonths: term }, plan.tier)}
            >
              <QrCode size={18} className="mr-2" aria-hidden />
              {replacesPending
                ? t('billing.checkout.cancelTheEarlierPaymentAndContinue')
                : t('billing.checkout.createPayment')}
            </Button>
          ) : (
            <Button
              className="btn-primary"
              disabled={step === 'plan' ? !plan : !term}
              onClick={() => go(step === 'plan' ? 'term' : 'review')}
            >
              {t('billing.checkout.continueToStep', {
                step: NEXT_LABEL[step],
              })}
              <ArrowRight
                size={16}
                className="ml-2 transition-transform duration-(--motion-fast) ease-enter group-hover:translate-x-0.5"
                aria-hidden
              />
            </Button>
          )}
        </footer>
      )}

      <ConfirmDialog
        open={confirmingCancel}
        onOpenChange={setConfirmingCancel}
        title={t('billing.checkout.cancelThisPayment')}
        description={t('billing.checkout.itsQrCodeStopsWorkingDont')}
        confirmLabel={t('billing.checkout.cancelPayment')}
        tone="error"
        loading={cancel.isPending}
        onConfirm={() =>
          orderId &&
          cancel.mutate(
            { id: orderId },
            { onSettled: () => setConfirmingCancel(false), onSuccess: onExit },
          )
        }
      />
    </div>
  );
}

function Stepper({ current }: { current: Step }) {
  const index = STEPS.findIndex((s) => s.step === current);
  return (
    <ol
      className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm"
      aria-label={t('billing.checkout.steps')}
    >
      {STEPS.map((s, i) => {
        const done = i < index;
        const now = i === index;
        return (
          <li
            key={s.step}
            aria-current={now ? 'step' : undefined}
            className={cn('flex items-center gap-2', {
              'font-semibold text-primary': now,
              'opacity-75': !now,
            })}
          >
            <span
              className={cn(
                'inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold transition-colors duration-(--motion-base)',
                {
                  'bg-primary text-primary-content': now,
                  'bg-success/15 text-success': done,
                  'border border-base-300 bg-base-100': !now && !done,
                },
              )}
            >
              {done ? <Check size={12} weight="bold" className="animate-pop" aria-hidden /> : i + 1}
            </span>
            {s.label}
            {done && <span className="sr-only">{t('billing.checkout.done')}</span>}
            {i < STEPS.length - 1 && (
              <span aria-hidden className="ml-1 font-normal text-base-content opacity-40">
                ›
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function limitText(value: number | null) {
  return value === null ? t('billing.checkout.unlimited') : fmtNumber(value);
}

function PlanStep({
  plans,
  license,
  usage,
  selected,
  onSelect,
}: {
  plans: LicensePlanDto[];
  license: LicenseDto | null;
  usage: LicenseUsage | null;
  selected: string | null;
  onSelect: (planId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div
        role="radiogroup"
        aria-label={t('billing.checkout.plan')}
        // The cards share the row between them: two plans take half each, three a third.
        className={cn('grid gap-4', plans.length >= 3 ? 'md:grid-cols-3' : 'sm:grid-cols-2')}
      >
        {plans.map((plan) => {
          const timing = purchaseTiming(license, plan.tier);
          const current = license?.planId === plan.id && license.state !== 'EXPIRED';
          const short = limitShortfalls(plan.entitlements.limits, usage).length > 0;
          const checked = selected === plan.id;
          return (
            <button
              key={plan.id}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => onSelect(plan.id)}
              className={cn(
                'flex flex-col rounded-box border-2 bg-base-100 p-6 text-left transition-[border-color,box-shadow,translate,scale] duration-(--motion-base) ease-enter outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.99]',
                checked
                  ? 'border-primary shadow-lg shadow-primary/10'
                  : 'border-base-300 hover:-translate-y-0.5 hover:border-base-content/25 hover:shadow-md',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-lg font-bold">{plan.name}</span>
                {current ? (
                  <span className="badge badge-soft badge-sm badge-primary font-semibold">
                    {t('billing.checkout.current')}
                  </span>
                ) : timing.kind === 'UPGRADE' ? (
                  <span className="badge badge-soft badge-sm badge-success font-semibold">
                    {t('billing.checkout.upgrade')}
                  </span>
                ) : null}
              </div>
              <div className="mt-4">
                <span className="text-2xl font-bold tabular-nums">
                  {fmtVnd(plan.monthlyPriceVnd)}
                </span>
                <span className="text-sm opacity-70"> {t('billing.checkout.perMonth')}</span>
              </div>
              <ul className="mt-4 space-y-2 border-t border-base-300 pt-4 text-sm">
                {LIMIT_KEYS.map((key) => (
                  <li key={key} className="flex justify-between gap-2">
                    <span className="opacity-70">{LIMIT_LABELS[key]}</span>
                    <span className="font-semibold tabular-nums">
                      {limitText(plan.entitlements.limits[key])}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-base-300 pt-4 text-sm opacity-80">
                {plan.entitlements.features.length
                  ? plan.entitlements.features.map((f) => FEATURE_LABELS[f]).join(' · ')
                  : t('billing.checkout.coreFeaturesOnly')}
              </p>
              {short && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-warning">
                  <Warning size={14} weight="bold" aria-hidden />{' '}
                  {t('billing.checkout.belowWhatYouUseToday')}
                </p>
              )}
            </button>
          );
        })}
      </div>
      <p className="mx-auto max-w-2xl text-center text-sm text-balance opacity-75">
        {t('billing.checkout.pricesAreInVndPaidOnce')}
      </p>
    </div>
  );
}

function TermStep({
  plan,
  term,
  onTerm,
}: {
  plan: LicensePlanDto;
  term: number | null;
  onTerm: (months: number) => void;
}) {
  const terms = [...plan.termMonthsAllowed].sort((a, b) => a - b);
  return (
    <div className="flex flex-col gap-4">
      <h2 id="term-question" className="text-xl font-semibold">
        {t('billing.checkout.howLongDoYouWantName', {
          name: plan.name,
        })}
      </h2>
      <div role="radiogroup" aria-labelledby="term-question" className="flex flex-col gap-3">
        {terms.map((months) => {
          const checked = months === term;
          return (
            <button
              key={months}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => onTerm(months)}
              className={cn(
                'flex items-center gap-4 rounded-box border-2 bg-base-100 px-6 py-5 text-left transition-[border-color,scale] duration-(--motion-fast) ease-enter outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.99]',
                checked ? 'border-primary' : 'border-base-300 hover:border-base-content/25',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'grid size-4 shrink-0 place-items-center rounded-full border-2 transition-colors duration-(--motion-fast)',
                  checked ? 'border-primary' : 'border-base-content/40',
                )}
              >
                <span
                  className={cn(
                    'size-2 rounded-full bg-primary transition-[scale,opacity] duration-(--motion-fast) ease-enter',
                    checked ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
                  )}
                />
              </span>
              <span className="flex-1">
                <span className="block font-semibold">
                  {t('billing.checkout.monthsMonths', {
                    months: months,
                  })}
                </span>
                <span className="block text-xs opacity-70">
                  {fmtVnd(plan.monthlyPriceVnd)} {t('billing.checkout.perMonth')}
                </span>
              </span>
              <span className="text-xl font-bold tabular-nums">
                {fmtVnd(orderTotal(plan, months))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** What this purchase is, beside the summary's title. */
function kindBadge(timing: PurchaseTiming, plan: LicensePlanDto, license: LicenseDto | null) {
  if (timing.kind === 'UPGRADE')
    return {
      label: t('billing.checkout.upgradeFromValue', {
        value: license?.planName,
      }),
      tone: 'badge-success',
    };
  if (timing.kind === 'RENEWAL')
    return license?.planId === plan.id
      ? { label: t('billing.checkout.renewal'), tone: 'badge-info' }
      : {
          label: t('billing.checkout.changeFromValue', {
            value: license?.planName,
          }),
          tone: 'badge-warning',
        };
  return { label: t('billing.checkout.newLicense'), tone: 'badge-info' };
}

function ReviewStep({
  plan,
  term,
  license,
  usage,
  replacesPending,
}: {
  plan: LicensePlanDto;
  term: number;
  license: LicenseDto | null;
  usage: LicenseUsage | null;
  replacesPending: boolean;
}) {
  const timing = purchaseTiming(license, plan.tier);
  const shortfalls = limitShortfalls(plan.entitlements.limits, usage);
  const lost = featuresLost(license, plan);
  const badge = kindBadge(timing, plan, license);
  const starts =
    timing.kind === 'RENEWAL' && timing.startsAt
      ? t('billing.checkout.startsAfterYourCurrentLicenseAnd', {
          startsAt: fmtDate(timing.startsAt),
        })
      : timing.kind === 'UPGRADE'
        ? timing.bonusDays
          ? t('billing.checkout.startsOnTransferWithBonusDays', {
              planName: license?.planName,
              newPlan: plan.name,
            })
          : t('billing.checkout.startsAsSoonAsWeReceive')
        : t('billing.checkout.startsAsSoonAsWeReceive');
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-box border border-base-300 bg-base-100 px-6 py-5">
        <header className="flex items-center justify-between gap-2 border-b border-base-300 pb-4">
          <h2 className="text-lg font-semibold">{t('billing.checkout.orderSummary')}</h2>
          <span className={cn('badge badge-soft badge-sm font-semibold', badge.tone)}>
            {badge.label}
          </span>
        </header>
        <dl className="divide-y divide-base-300">
          <Row
            label={t('billing.checkout.plan')}
            value={<span className="font-semibold">{plan.name}</span>}
          />
          <Row
            label={t('billing.checkout.term')}
            value={
              <span className="font-semibold">
                {t('billing.checkout.termMonths', {
                  term: term,
                })}
              </span>
            }
          />
          <Row
            label={t('billing.checkout.price')}
            value={`${fmtVnd(plan.monthlyPriceVnd)} × ${term}`}
          />
          <Row
            strong
            label={t('billing.checkout.total')}
            value={<span className="text-2xl font-bold">{fmtVnd(orderTotal(plan, term))}</span>}
          />
        </dl>
      </section>

      <div role="note" className="alert alert-info alert-soft items-start text-sm">
        <Info size={18} className="mt-0.5" aria-hidden />
        <div>
          <p className="font-semibold">{starts}</p>
          <p className="mt-1">{t('billing.checkout.theNextStepShowsAVietqr')}</p>
        </div>
      </div>
      {(shortfalls.length > 0 || lost.length > 0) && (
        <div role="alert" className="alert alert-warning alert-soft items-start text-sm">
          <Warning size={18} className="mt-0.5" aria-hidden />
          <div>
            {shortfalls.map((s) => (
              <p key={s.key}>
                {t('billing.checkout.youHaveUsedValueNameAllows', {
                  used: fmtNumber(s.used),
                  value: s.label.toLowerCase(),
                  name: plan.name,
                  allowed: fmtNumber(s.allowed),
                })}
              </p>
            ))}
            {lost.map((feature) => (
              <p key={feature}>{featureLostMessage(plan.name, feature)}</p>
            ))}
          </div>
        </div>
      )}
      {replacesPending && (
        <div role="alert" className="alert alert-warning alert-soft items-start text-sm">
          <Warning size={18} className="mt-0.5" aria-hidden />
          {t('billing.checkout.youHaveAnotherPaymentWaitingContinuing')}
        </div>
      )}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4 text-sm">
      <dt className={strong ? 'text-base font-semibold' : 'opacity-70'}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
