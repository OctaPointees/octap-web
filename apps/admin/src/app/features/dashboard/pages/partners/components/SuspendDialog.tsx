import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  OrganizationSuspensionReason,
  PlatformChangeRequestsSuspensionImpactResponse,
} from '@octap/internal-sdk';
import { useAuth } from '@octap/shared/authentication';
import { Button, Modal } from '@octap/shared/components';
import { fmt, t } from '@octap/shared/i18n';

import { IMMEDIATE, REASONS } from './suspensionReasons';

/** As Core (`MIN_`, `DEFAULT_`, `MAX_SUSPENSION_NOTICE_DAYS`): 0 at once, otherwise 5–30 days. */
const MIN_NOTICE_DAYS = 5;
const DEFAULT_NOTICE_DAYS = 7;
const MAX_NOTICE_DAYS = 30;

const impactKey = (organizationId: string) => ['partners', 'suspension-impact', organizationId];

/** What suspending the organization would stop, from Core (`GET …/suspension-impact`). */
function useSuspensionImpact(organizationId: string, enabled: boolean) {
  const { api } = useAuth();
  return useQuery({
    queryKey: impactKey(organizationId),
    enabled,
    queryFn: async () => {
      const response = await api.platform.suspensionImpact({ organizationId });
      if (response.error) throw response.error;
      return response.data;
    },
  });
}

/** One figure of the risk summary. */
function Figure({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-box bg-base-200 p-3">
      <p className="text-xs opacity-70">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
      {detail && <p className="text-xs opacity-70">{detail}</p>}
    </div>
  );
}

function ImpactSummary({ impact }: { impact: PlatformChangeRequestsSuspensionImpactResponse }) {
  const s = (key: string, values: Record<string, string> = {}) =>
    t(`partners.suspendDialog.impact.${key}`, values);
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <Figure
        label={s('customers')}
        value={fmt.number(impact.customers.total)}
        detail={s('activeLast30Days', { n: fmt.number(impact.customers.activeLast30Days) })}
      />
      <Figure
        label={s('points')}
        value={fmt.number(impact.points.held)}
        detail={s('worth', { value: fmt.vnd(impact.points.valueVnd) })}
      />
      <Figure
        label={s('vouchers')}
        value={fmt.number(impact.vouchers.live)}
        detail={s('heldUnused', { n: fmt.number(impact.vouchers.heldUnused) })}
      />
      <Figure label={s('campaigns')} value={fmt.number(impact.campaigns.active)} />
      <Figure
        label={s('licenseOrders')}
        value={fmt.number(impact.money.openLicenseOrders)}
        detail={[
          impact.money.openLicenseOrders ? fmt.vnd(impact.money.openLicenseOrdersVnd) : null,
          impact.money.licenseEndsAt
            ? s('licenseEnds', { date: fmt.date(impact.money.licenseEndsAt) })
            : s('noLicense'),
        ]
          .filter(Boolean)
          .join(' · ')}
      />
      <Figure
        label={s('integrations')}
        value={fmt.number(impact.integrations.activeApiKeys)}
        detail={s('webhooks', { n: fmt.number(impact.integrations.activeWebhookEndpoints) })}
      />
    </div>
  );
}

/**
 * OctaP suspends an organization: first what it would stop, then why (internal), what the
 * team reads, and how many days of notice (7 by default; 0 suspends at once, only for fraud, a
 * security incident or a legal request). A suspension already scheduled can be cancelled here.
 */
export function SuspendDialog({
  organizationId,
  name,
  open,
  onOpenChange,
}: {
  organizationId: string;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  const impact = useSuspensionImpact(organizationId, open);
  // No reason is picked for the System Admin: a default would be sent by mistake.
  const [reasonCode, setReasonCode] = useState<OrganizationSuspensionReason | ''>('');
  const [noticeDays, setNoticeDays] = useState(String(DEFAULT_NOTICE_DAYS));
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = () =>
    Promise.all(
      [
        impactKey(organizationId),
        ['partners', 'organization', organizationId],
        ['partners', 'organizations'],
        ['partners', 'change-requests', organizationId],
        ['requests', 'change-requests'],
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
  const suspend = useMutation({
    mutationFn: async () => {
      if (!reasonCode) throw new Error(t('partners.suspendDialog.chooseAReason'));
      const response = await api.platform.suspend({
        organizationId,
        body: {
          reasonCode,
          reason: reason.trim(),
          ...(notice.trim() ? { notice: notice.trim() } : {}),
          noticeDays: Number(noticeDays),
        },
      });
      if (response.error) throw response.error;
      return response.data;
    },
    onSuccess: async () => {
      await refresh();
      onOpenChange(false);
    },
  });
  const cancel = useMutation({
    mutationFn: async () => {
      const response = await api.platform.cancelSuspension({
        organizationId,
        body: { reason: reason.trim() },
      });
      if (response.error) throw response.error;
      return response.data;
    },
    onSuccess: refresh,
  });

  const days = Number(noticeDays);
  const daysProblem =
    !Number.isInteger(days) ||
    days < 0 ||
    days > MAX_NOTICE_DAYS ||
    (days > 0 && days < MIN_NOTICE_DAYS)
      ? t('partners.suspendDialog.daysRange', { min: MIN_NOTICE_DAYS, max: MAX_NOTICE_DAYS })
      : days === 0 && reasonCode && !IMMEDIATE.includes(reasonCode)
        ? t('partners.suspendDialog.atOnceOnlyFor')
        : '';
  const pending = suspend.isPending || cancel.isPending;
  const failure = suspend.error ?? cancel.error;
  const scheduled = impact.data?.scheduledSuspension ?? null;

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && !pending && onOpenChange(false)}
      onExited={() => {
        setReasonCode('');
        setNoticeDays(String(DEFAULT_NOTICE_DAYS));
        setReason('');
        setNotice('');
        suspend.reset();
        cancel.reset();
      }}
      size="xl"
      title={t('partners.suspendDialog.title', { name })}
      description={t('partners.suspendDialog.description')}
      footer={
        <>
          <Button
            type="button"
            className="btn-ghost"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            {t('partners.suspendDialog.close')}
          </Button>
          <Button
            type="button"
            className="btn-warning"
            loading={suspend.isPending}
            disabled={pending || !reasonCode || !reason.trim() || !!daysProblem}
            onClick={() => suspend.mutate()}
          >
            {days === 0
              ? t('partners.suspendDialog.suspendNow')
              : t('partners.suspendDialog.scheduleIn', { n: days })}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4" aria-busy={pending}>
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t('partners.suspendDialog.whatItStops')}</h3>
          {impact.isPending ? (
            <p className="text-sm opacity-70">{t('partners.suspendDialog.loadingImpact')}</p>
          ) : impact.data ? (
            <ImpactSummary impact={impact.data} />
          ) : (
            <p className="text-sm text-error">{t('partners.suspendDialog.impactFailed')}</p>
          )}
        </section>

        {scheduled && (
          <div className="alert alert-warning text-sm" role="status">
            <span>
              {t('partners.suspendDialog.alreadyScheduled', {
                date: fmt.dateTime(scheduled.effectiveAt),
              })}
            </span>
            <Button
              type="button"
              className="btn-sm"
              loading={cancel.isPending}
              disabled={pending || !reason.trim()}
              onClick={() => cancel.mutate()}
            >
              {t('partners.suspendDialog.cancelScheduled')}
            </Button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className="font-medium">{t('partners.suspendDialog.reasonCode')}</span>
            <select
              className="select select-bordered w-full"
              value={reasonCode}
              disabled={pending}
              onChange={(event) =>
                setReasonCode(event.target.value as OrganizationSuspensionReason)
              }
            >
              <option value="" disabled>
                {t('partners.suspendDialog.chooseAReason')}
              </option>
              {REASONS.map((code) => (
                <option key={code} value={code}>
                  {t(`partners.suspendDialog.reasons.${code}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-2">
            <span className="font-medium">{t('partners.suspendDialog.noticeDays')}</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_NOTICE_DAYS}
              className="input input-bordered w-full"
              value={noticeDays}
              disabled={pending}
              onChange={(event) => setNoticeDays(event.target.value)}
            />
            <span className={daysProblem ? 'text-xs text-error' : 'text-xs opacity-70'}>
              {daysProblem || t('partners.suspendDialog.noticeDaysHint')}
            </span>
          </label>
        </div>

        <label className="flex flex-col gap-2">
          <span className="font-medium">{t('partners.suspendDialog.reason')}</span>
          <textarea
            className="textarea textarea-bordered min-h-20 w-full"
            value={reason}
            maxLength={1000}
            disabled={pending}
            onChange={(event) => setReason(event.target.value)}
            placeholder={t('partners.suspendDialog.reasonPlaceholder')}
          />
          <span className="text-xs opacity-70">{t('partners.suspendDialog.reasonHint')}</span>
        </label>

        <label className="flex flex-col gap-2">
          <span className="font-medium">{t('partners.suspendDialog.notice')}</span>
          <textarea
            className="textarea textarea-bordered min-h-20 w-full"
            value={notice}
            maxLength={1000}
            disabled={pending}
            onChange={(event) => setNotice(event.target.value)}
            placeholder={t('partners.suspendDialog.noticePlaceholder')}
          />
          <span className="text-xs opacity-70">{t('partners.suspendDialog.noticeHint')}</span>
        </label>

        {failure && (
          <div className="alert alert-error" role="alert">
            {failure instanceof Error && failure.message
              ? failure.message
              : t('partners.suspendDialog.failed')}
          </div>
        )}
      </div>
    </Modal>
  );
}
