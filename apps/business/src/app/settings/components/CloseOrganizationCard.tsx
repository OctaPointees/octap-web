import { useState } from 'react';
import { Button, ConfirmDialog } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { FormField, TextInput } from '@/components/shared/Controls';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { fmtDateTime, fmtNumber, fmtVnd } from '@/utils/format';
import { useCancelClosure, useClosure, useRequestClosure } from '../hooks/useClosure';

/** What closing does, one fact a line (Hiếu, 2026-12-17). */
const FACTS = [
  'factVouchersEnd',
  'factRefunds',
  'factCapped',
  'factNoEarn',
  'factLost',
  'factLicense',
  'factCancel',
  'factAfter',
] as const;

/**
 * Closing the organization (#19). Any Owner sees where it stands and what it would end, asks,
 * withdraws or cancels, as Core allows. Asking takes a reason and the slug typed exactly; Core then
 * asks for the email code. Withdrawing and cancelling are confirmed first.
 */
export function CloseOrganizationCard() {
  const { organization, slug } = useOrganization();
  const closure = useClosure({ enabled: true });
  const request = useRequestClosure();
  const cancel = useCancelClosure();
  const [open, setOpen] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmation, setConfirmation] = useState('');

  if (closure.isPending) return <div className="skeleton h-40 w-full" />;
  if (closure.isError)
    return (
      <p role="alert" className="text-sm text-error">
        {t('settings.closeOrganization.couldNotLoad')}
      </p>
    );
  const view = closure.data;
  const { impact } = view;
  const scheduled = view.state === 'SCHEDULED';
  const figures: Array<[string, string, string?]> = [
    [
      t('settings.closeOrganization.customers'),
      fmtNumber(impact.customers.total),
      t('settings.closeOrganization.activeCustomers', {
        count: impact.customers.activeLast30Days,
        n: fmtNumber(impact.customers.activeLast30Days),
      }),
    ],
    [
      t('settings.closeOrganization.pointsHeld'),
      fmtNumber(impact.points.held),
      t('settings.closeOrganization.pointsWorth', { value: fmtVnd(impact.points.valueVnd) }),
    ],
    [
      t('settings.closeOrganization.liveVouchers'),
      fmtNumber(impact.vouchers.live),
      t('settings.closeOrganization.heldVouchers', {
        count: impact.vouchers.heldUnused,
        n: fmtNumber(impact.vouchers.heldUnused),
      }),
    ],
    [t('settings.closeOrganization.activeCampaigns'), fmtNumber(impact.campaigns.active)],
    [
      t('settings.closeOrganization.integrations'),
      t('settings.closeOrganization.integrationsValue', {
        keys: fmtNumber(impact.integrations.activeApiKeys),
        endpoints: fmtNumber(impact.integrations.activeWebhookEndpoints),
      }),
    ],
  ];
  const close = () => {
    setOpen(false);
    setReason('');
    setConfirmation('');
  };

  return (
    <div className="flex flex-col gap-4 rounded-box border border-error/40 bg-base-100 p-5">
      <div className="flex flex-col gap-1 text-sm">
        <p className="font-medium">
          {t('settings.closeOrganization.intro', { days: view.noticeDays })}
        </p>
        <ul className="list-disc ps-5 opacity-80">
          {FACTS.map((fact) => (
            <li key={fact}>{t(`settings.closeOrganization.${fact}`)}</li>
          ))}
        </ul>
      </div>

      {view.state !== 'NONE' && (
        <div
          role="status"
          className={`alert alert-soft text-sm ${scheduled ? 'alert-error' : 'alert-warning'}`}
        >
          <div className="flex flex-col gap-1">
            <span>
              {!scheduled
                ? t('settings.closeOrganization.pending', { date: fmtDateTime(view.requestedAt!) })
                : view.paused || !view.closesAt
                  ? t('settings.closeOrganization.paused')
                  : t('settings.closeOrganization.scheduled', { date: fmtDateTime(view.closesAt) })}
            </span>
            {scheduled && view.refundsPending > 0 && (
              <span className="opacity-80">
                {t('settings.closeOrganization.refundsPending', {
                  count: view.refundsPending,
                  n: fmtNumber(view.refundsPending),
                })}
              </span>
            )}
          </div>
        </div>
      )}

      <div>
        <h3 className="mb-2 text-sm font-medium">{t('settings.closeOrganization.whatItEnds')}</h3>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {figures.map(([label, value, detail]) => (
            <div key={label} className="rounded-box bg-base-200 p-3">
              <dt className="text-xs opacity-70">{label}</dt>
              <dd className="text-lg font-semibold">{value}</dd>
              {detail && <dd className="text-xs opacity-70">{detail}</dd>}
            </div>
          ))}
        </dl>
      </div>
      <p className="text-sm opacity-75">{t('settings.closeOrganization.tellCustomers')}</p>
      <p className="text-sm opacity-75">{t('settings.closeOrganization.drive')}</p>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {view.state === 'NONE' ? (
          view.canRequest && (
            <Button className="btn-error btn-outline" onClick={() => setOpen(true)}>
              {t('settings.closeOrganization.request')}
            </Button>
          )
        ) : (
          <Button className="btn-outline" onClick={() => setConfirmingCancel(true)}>
            {scheduled
              ? t('settings.closeOrganization.cancel')
              : t('settings.closeOrganization.withdraw')}
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        title={t('settings.closeOrganization.dialogTitle', { name: organization.name })}
        description={
          <ul className="list-disc ps-5">
            {(['dialogReview', 'dialogEnds', 'dialogCancel', 'dialogCode'] as const).map((line) => (
              <li key={line}>
                {t(`settings.closeOrganization.${line}`, { days: view.noticeDays })}
              </li>
            ))}
          </ul>
        }
        confirmLabel={t('settings.closeOrganization.confirm')}
        tone="error"
        loading={request.isPending}
        confirmDisabled={!reason.trim() || confirmation !== slug}
        onConfirm={() =>
          request.mutate({ reason: reason.trim(), confirmation }, { onSuccess: close })
        }
      >
        <FormField label={t('settings.closeOrganization.reason')}>
          <TextInput
            className="w-full"
            maxLength={500}
            placeholder={t('settings.closeOrganization.reasonPlaceholder')}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </FormField>
        <FormField
          label={
            <>
              {t('settings.closeOrganization.type')}{' '}
              <code className="rounded bg-base-200 px-1 font-mono">{slug}</code>{' '}
              {t('settings.closeOrganization.toConfirm')}
            </>
          }
        >
          <TextInput
            className="w-full font-mono"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={confirmation !== '' && confirmation !== slug}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </FormField>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmingCancel}
        onOpenChange={setConfirmingCancel}
        title={
          scheduled
            ? t('settings.closeOrganization.cancelTitle')
            : t('settings.closeOrganization.withdrawTitle')
        }
        description={
          scheduled
            ? t('settings.closeOrganization.cancelBody')
            : t('settings.closeOrganization.withdrawBody')
        }
        confirmLabel={
          scheduled
            ? t('settings.closeOrganization.cancel')
            : t('settings.closeOrganization.withdraw')
        }
        loading={cancel.isPending}
        onConfirm={() =>
          cancel.mutate({ scheduled }, { onSuccess: () => setConfirmingCancel(false) })
        }
      />
    </div>
  );
}
