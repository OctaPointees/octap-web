import type { ReactNode } from 'react';
import { CheckCircle, Clock, Warning } from 'phosphor-react';
import type { LicenseOrderDto } from '@octap/internal-sdk';
import { useNow } from '@octap/shared/notifications';
import { Button } from '@octap/shared/components';
import { CopyButton } from '@/components/shared/Controls';
import { fmtDate, fmtVnd } from '@/utils/format';
import { bankName, countdown, orderStateAt } from '../domain/license';
import { t } from '@octap/shared/i18n';

/** One line to copy into a banking app. */
function CopyRow({
  label,
  value,
  shown,
  mono,
}: {
  label: string;
  value: string;
  shown?: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-base-300 py-4 first:pt-0">
      <span className="text-sm opacity-70">{label}</span>
      <span className="flex min-w-0 items-center gap-1">
        <span
          className={
            mono ? 'truncate font-mono text-sm tracking-wide' : 'truncate font-bold tabular-nums'
          }
        >
          {shown ?? value}
        </span>
        <CopyButton value={value} label={undefined} />
      </span>
    </div>
  );
}

/** A finished payment: paid, or no longer payable. */
function Outcome({
  icon,
  title,
  children,
  actions,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    // It replaces the QR code while the Owner watches, so it comes in rather than cutting over.
    <section className="flex animate-rise flex-col items-center gap-3 rounded-box border border-base-300 bg-base-100 px-6 py-12 text-center">
      {icon}
      <h2 className="animate-rise text-xl font-bold [animation-delay:120ms]">{title}</h2>
      <p className="max-w-md animate-rise text-sm opacity-75 [animation-delay:170ms]">{children}</p>
      <div className="mt-2 flex animate-rise flex-wrap justify-center gap-2 [animation-delay:220ms]">
        {actions}
      </div>
    </section>
  );
}

/**
 * How to pay an order: the VietQR image with the amount and code filled in, and the same details to
 * type by hand. It follows the order live: paid, expired or canceled replace the QR, so an old code
 * can't be scanned by mistake.
 */
export function PaymentDetails({
  order,
  onNewOrder,
  onCancel,
  onDone,
  canceling,
  startsLater,
}: {
  order: LicenseOrderDto;
  /** Places the same plan and term again, after this one expired or was canceled. */
  onNewOrder: () => void;
  onCancel: () => void;
  /** Back to Plan & Billing; the payment keeps waiting there. */
  onDone: () => void;
  canceling: boolean;
  /**
   * For a renewal: the end of the license in force. Core starts the paid one after the latest
   * license, which may be a renewal already bought; the console can't see those yet.
   */
  startsLater?: string | null;
}) {
  const now = useNow(1000);
  const state = orderStateAt(order, now);
  const done = (
    <Button className="border-base-300 bg-base-100" onClick={onDone}>
      {t('billing.paymentDetails.backToPlanBilling')}
    </Button>
  );

  if (state === 'PAID')
    return (
      <Outcome
        icon={
          // Rare and worth marking: the check grows in and two soft rings spread from it.
          <span className="relative grid place-items-center">
            <span
              aria-hidden
              className="absolute size-12 animate-ping rounded-full bg-success/30 [animation-delay:200ms] [animation-iteration-count:2]"
            />
            <CheckCircle
              size={56}
              weight="fill"
              className="relative animate-pop text-success"
              aria-hidden
            />
          </span>
        }
        title={t('billing.paymentDetails.paymentReceived')}
        actions={done}
      >
        {t('billing.paymentDetails.termmonthsMonthsOfPlannameArePaid', {
          termMonths: order.termMonths,
          planName: order.planName,
        })}
        {startsLater
          ? t('billing.paymentDetails.theyStartAfterYourCurrentLicense', {
              startsLater: fmtDate(startsLater),
            })
          : ''}
        .
      </Outcome>
    );

  if (state === 'EXPIRED' || state === 'CANCELED')
    return (
      <Outcome
        icon={<Warning size={48} className="animate-pop text-warning" aria-hidden />}
        title={
          state === 'EXPIRED'
            ? t('billing.paymentDetails.thisPaymentExpired')
            : t('billing.paymentDetails.thisPaymentWasCanceled')
        }
        actions={
          <>
            {done}
            <Button className="btn-primary" onClick={onNewOrder}>
              {t('billing.paymentDetails.createANewPayment')}
            </Button>
          </>
        }
      >
        {state === 'EXPIRED'
          ? t('billing.paymentDetails.itsQrCodeCantBePaid')
          : t('billing.paymentDetails.dontTransferMoneyForItCreate')}
      </Outcome>
    );

  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section className="flex flex-col items-center gap-3 rounded-box border border-base-300 bg-base-100 p-6">
        <img
          src={order.qrUrl}
          alt={t('billing.paymentDetails.vietqrCodeToTransferAmountvndWith', {
            amountVnd: fmtVnd(order.amountVnd),
            paymentCode: order.paymentCode,
          })}
          width={220}
          height={220}
          className="size-55 rounded-box border border-base-300 bg-white p-3"
        />
        <span className="text-sm opacity-70">
          {t('billing.paymentDetails.scanWithAnyVietnameseBankingApp')}
        </span>
      </section>

      <section className="flex min-w-0 flex-col gap-4 rounded-box border border-base-300 bg-base-100 p-6">
        <div>
          <CopyRow
            label={t('billing.paymentDetails.amount')}
            value={String(order.amountVnd)}
            shown={fmtVnd(order.amountVnd)}
          />
          <CopyRow label={t('billing.paymentDetails.bank')} value={bankName(order.bankCode)} />
          <CopyRow label={t('billing.paymentDetails.account')} value={order.bankAccount} mono />
          <CopyRow label={t('billing.paymentDetails.content')} value={order.paymentCode} mono />
        </div>

        <div
          role="status"
          className="rounded-box border border-warning/40 bg-[color-mix(in_oklab,var(--color-warning)_7%,var(--color-base-100))] px-4 py-3 text-sm"
        >
          <p className="flex items-center gap-1.5 text-warning">
            <Clock size={16} weight="bold" aria-hidden />
            {t('billing.paymentDetails.payWithin')}{' '}
            <span className="font-mono tabular-nums" aria-live="off">
              {countdown(order.expiresAt, now)}
            </span>
          </p>
          <p className="mt-1 flex items-center gap-2 font-semibold text-primary">
            {/* A live dot: the page is listening, not stuck. */}
            <span aria-hidden className="relative flex size-2 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
            {t('billing.paymentDetails.waitingForYourTransferThisPage')}
          </p>
        </div>

        <ul className="list-disc space-y-1.5 pl-5 text-sm opacity-80">
          <li>
            {t('billing.paymentDetails.scanningFillsInTheAmountAnd')}{' '}
            <strong>{t('billing.paymentDetails.exactly')}</strong>
            {t('billing.paymentDetails.withNothingElse')}
          </li>
          <li>{t('billing.paymentDetails.sentTooLittleSendTheRest')}</li>
          <li>{t('billing.paymentDetails.sentTooMuchTheLicenseStill')}</li>
        </ul>

        <div className="mt-2 flex items-center justify-between gap-2">
          <Button className="btn-ghost btn-sm text-error" loading={canceling} onClick={onCancel}>
            {t('billing.paymentDetails.cancelThisPayment')}
          </Button>
          <Button className="border-base-300 bg-base-100" onClick={onDone}>
            {t('billing.paymentDetails.done')}
          </Button>
        </div>
      </section>
    </div>
  );
}
