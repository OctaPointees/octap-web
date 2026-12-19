import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ArrowLeft, Gift } from 'phosphor-react';
import type { LicenseDto, LicenseHistoryEntry, LicenseUsage } from '@octap/internal-sdk';
import { Button, Modal } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { Select } from '@/components/shared/Select';
import {
  FEATURE_LABELS,
  FEATURES,
  fmtDay,
  fmtMoment,
  fmtNumber,
  grantablePlans,
  grantPreview,
  LIMIT_KEYS,
  LIMIT_LABELS,
  percentOf,
  SOURCE_LABELS,
  TERM_CHOICES,
} from '../domain';
import {
  useGrantLicense,
  useLicenseHistory,
  useLicensePlans,
  useOrganizationLicense,
} from '../hooks';
import { BillingLayout, LicenseStateBadge, PageTitle, UsageGauge } from '../components/Bits';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

/**
 * One organization's license: what's in force and used, a free grant or renewal, and, when asked,
 * every license it ever had. Reading the history is recorded in the organization's audit log.
 */
export function LicenseDetailPage() {
  const { organizationId = '' } = useParams();
  const license = useOrganizationLicense(organizationId);
  const [granting, setGranting] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const current = license.data?.license ?? null;
  const usage = license.data?.usage ?? null;
  // The list's filters came along in the link, for Back.
  const { search } = useLocation();

  return (
    <BillingLayout>
      <Link to={{ pathname: '..', search }} relative="path" className="btn btn-ghost btn-sm w-fit">
        <ArrowLeft size={16} aria-hidden /> {t('billing.licenseDetailPage.licenses')}
      </Link>
      <PageTitle
        title={current ? current.planName : t('billing.licenseDetailPage.license')}
        description={
          <>
            {t('billing.licenseDetailPage.organization')}{' '}
            <Link to={`/partners/${organizationId}`} className="link">
              {organizationId.slice(0, 8)}
            </Link>
          </>
        }
        actions={
          <Button className="btn-primary btn-sm" onClick={() => setGranting(true)}>
            <Gift size={16} aria-hidden /> {t('billing.licenseDetailPage.grantOrRenew')}
          </Button>
        }
      />

      {license.error ? (
        <div role="alert" className="alert alert-error alert-soft">
          {t('billing.licenseDetailPage.couldntLoadThisLicense')}
          <Button className="btn-sm" onClick={() => void license.refetch()}>
            {t('billing.licenseDetailPage.retry')}
          </Button>
        </div>
      ) : !license.data ? (
        <span
          className="loading loading-spinner loading-lg mx-auto my-12"
          aria-label={t('billing.licenseDetailPage.loading')}
        />
      ) : !current ? (
        <div className="rounded-box border border-base-300 p-8 text-center">
          <p className="font-semibold">{t('billing.licenseDetailPage.noLicense')}</p>
          <p className="text-sm opacity-60">
            {t('billing.licenseDetailPage.thisOrganizationIsNeverLimitedUntil')}
          </p>
        </div>
      ) : (
        <LicenseOverview license={current} usage={usage} />
      )}

      <section className="rounded-box border border-base-300">
        <header className="flex items-center justify-between gap-2 p-3">
          <div>
            <h2 className="font-semibold">{t('billing.licenseDetailPage.history')}</h2>
            <p className="text-xs opacity-60">
              {t('billing.licenseDetailPage.everyLicenseWithEachLicenseMonth')}
            </p>
          </div>
          {!showHistory && (
            <Button className="btn-sm" onClick={() => setShowHistory(true)}>
              {t('billing.licenseDetailPage.showHistory')}
            </Button>
          )}
        </header>
        {showHistory && <History organizationId={organizationId} />}
      </section>

      <GrantDialog
        open={granting}
        onOpenChange={setGranting}
        organizationId={organizationId}
        current={current}
      />
    </BillingLayout>
  );
}

function LicenseOverview({ license, usage }: { license: LicenseDto; usage: LicenseUsage | null }) {
  const included = new Set(license.entitlements.features);
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <section className="flex flex-col gap-2 rounded-box border border-base-300 p-3">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold">{license.planName}</span>
          <LicenseStateBadge state={license.state} />
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt className="opacity-60">{t('billing.licenseDetailPage.term')}</dt>
          <dd className="tabular-nums">
            {fmtDay(license.startsAt)} → {fmtDay(license.endsAt)}
          </dd>
          <dt className="opacity-60">{t('billing.licenseDetailPage.daysLeft')}</dt>
          <dd className="tabular-nums">{license.daysLeft}</dd>
          <dt className="opacity-60">{t('billing.licenseDetailPage.graceEnds')}</dt>
          <dd className="tabular-nums">{fmtDay(license.graceEndsAt)}</dd>
          <dt className="opacity-60">{t('billing.licenseDetailPage.source')}</dt>
          <dd>{SOURCE_LABELS[license.source]}</dd>
        </dl>
        <ul className="flex flex-wrap gap-1.5">
          {FEATURES.map((feature) => (
            <li
              key={feature}
              className={cn(
                'badge badge-sm',
                included.has(feature) ? 'badge-success badge-soft' : 'badge-ghost opacity-50',
              )}
            >
              {FEATURE_LABELS[feature]}
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2 rounded-box border border-base-300 p-3">
        <h2 className="font-semibold">
          {t('billing.licenseDetailPage.usage')}
          {usage && (
            <span className="ml-2 text-xs font-normal opacity-60">
              {fmtDay(usage.periodStart)} → {fmtDay(usage.periodEnd)}
            </span>
          )}
        </h2>
        {usage ? (
          <div className="grid grid-cols-2 gap-3">
            {LIMIT_KEYS.map((key) => {
              const allowed = license.entitlements.limits[key] ?? null;
              return (
                <UsageGauge
                  key={key}
                  label={LIMIT_LABELS[key]}
                  cap={key === 'transactionsMonthly' ? 110 : 100}
                  usage={{ used: usage[key], allowed, percent: percentOf(usage[key], allowed) }}
                />
              );
            })}
          </div>
        ) : (
          <p className="text-sm opacity-60">{t('billing.licenseDetailPage.noUsageRecordedYet')}</p>
        )}
      </section>
    </div>
  );
}

export function History({ organizationId }: { organizationId: string }) {
  const history = useLicenseHistory(organizationId, true);
  if (history.error)
    return (
      <div role="alert" className="flex items-center gap-2 px-4 pb-4 text-sm text-error">
        {t('billing.licenseDetailPage.couldntLoadTheHistory')}
        <Button className="btn-sm" onClick={() => void history.refetch()}>
          {t('billing.licenseDetailPage.retry')}
        </Button>
      </div>
    );
  if (!history.data)
    return (
      <span
        className="loading loading-spinner mx-auto mb-4 block"
        aria-label={t('billing.licenseDetailPage.loading')}
      />
    );
  if (!history.data.licenses.length)
    return (
      <p className="px-4 pb-4 text-sm opacity-60">{t('billing.licenseDetailPage.noLicenseYet')}</p>
    );
  return (
    <ol className="flex flex-col gap-2 px-4 pb-4">
      {history.data.licenses.map((entry) => (
        <HistoryEntry key={entry.id} entry={entry} />
      ))}
    </ol>
  );
}

function HistoryEntry({ entry }: { entry: LicenseHistoryEntry }) {
  const replaced = !!entry.replacedByLicenseId;
  return (
    <li className="rounded-box border border-base-300">
      <details>
        <summary className="flex cursor-pointer flex-wrap items-center gap-2 p-3 text-sm">
          <span className={cn('font-semibold', replaced && 'line-through opacity-60')}>
            {entry.planName}
          </span>
          <span className="tabular-nums opacity-70">
            {fmtDay(entry.startsAt)} → {fmtDay(entry.endsAt)}
          </span>
          <span className="badge badge-ghost badge-sm">{SOURCE_LABELS[entry.source]}</span>
          {replaced ? (
            <span className="badge badge-ghost badge-sm">
              {t('billing.licenseDetailPage.replacedByAnUpgrade')}
            </span>
          ) : (
            <LicenseStateBadge state={entry.state} />
          )}
        </summary>
        {entry.months.length ? (
          <table className="table table-sm">
            <thead>
              <tr>
                <th>{t('billing.licenseDetailPage.licenseMonth')}</th>
                <th>{t('billing.licenseDetailPage.transactions')}</th>
                <th>{t('billing.licenseDetailPage.s80Warned')}</th>
                <th>{t('billing.licenseDetailPage.s100Warned')}</th>
                <th>{t('billing.licenseDetailPage.refused')}</th>
              </tr>
            </thead>
            <tbody>
              {entry.months.map((month) => (
                <tr key={month.periodStart}>
                  <td className="tabular-nums">
                    {fmtDay(month.periodStart)} → {fmtDay(month.periodEnd)}
                  </td>
                  <td className="tabular-nums">{fmtNumber(month.transactions)}</td>
                  <td>{month.warned80At ? fmtMoment(month.warned80At) : '—'}</td>
                  <td>{month.warned100At ? fmtMoment(month.warned100At) : '—'}</td>
                  <td
                    className={cn(
                      month.refused.transactions + month.refused.resources > 0 && 'text-error',
                    )}
                  >
                    {t('billing.licenseDetailPage.transactionsTxResourcesAdds', {
                      transactions: month.refused.transactions,
                      resources: month.refused.resources,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-3 pb-3 text-sm opacity-60">
            {t('billing.licenseDetailPage.noTransactionsCounted')}
          </p>
        )}
      </details>
    </li>
  );
}

/**
 * Grants a plan for some months, free of charge, by the same rules as a purchase: a renewal follows
 * the license in force; a higher tier starts now with unused paid time as extra days.
 */
export function GrantDialog({
  open,
  onOpenChange,
  organizationId,
  current,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  current: LicenseDto | null;
}) {
  const plans = useLicensePlans();
  const grant = useGrantLicense(organizationId);
  const [planId, setPlanId] = useState('');
  const [months, setMonths] = useState('12');
  const options = grantablePlans(plans.data ?? []);
  const plan = options.find((p) => p.id === planId) ?? null;
  const monthCount = Number(months);
  const validMonths = Number.isInteger(monthCount) && monthCount >= 1 && monthCount <= 36;
  const preview = plan ? grantPreview(current, plan.tier) : null;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      onExited={() => {
        setPlanId('');
        setMonths('12');
        grant.reset();
      }}
      title={t('billing.licenseDetailPage.grantOrRenew')}
      description={t('billing.licenseDetailPage.freeOfChargeRecordedInThe')}
      footer={
        <>
          <Button className="btn-ghost" onClick={() => onOpenChange(false)}>
            {t('billing.licenseDetailPage.cancel')}
          </Button>
          <Button
            className="btn-primary"
            disabled={!plan || !validMonths}
            loading={grant.isPending}
            onClick={() =>
              plan &&
              grant.mutate(
                { planId: plan.id, months: monthCount },
                { onSuccess: () => onOpenChange(false) },
              )
            }
          >
            {t('billing.licenseDetailPage.grant')} {validMonths ? countOf(monthCount, 'month') : ''}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Select
            label={t('billing.licenseDetailPage.plan')}
            value={planId || null}
            options={options.map((p) => ({ value: p.id, label: p.name }))}
            onChange={setPlanId}
            placeholder={
              plans.isPending
                ? t('billing.licenseDetailPage.loadingPlans')
                : t('billing.licenseDetailPage.pickAPlan')
            }
            disabled={plans.isPending}
          />
          <span className="text-xs opacity-60">
            {t('billing.licenseDetailPage.activePlansOnlyTheTrialCant')}
          </span>
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">{t('billing.licenseDetailPage.months')}</span>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={1}
              max={36}
              className={cn('input w-24', !validMonths && 'input-error')}
              value={months}
              onChange={(event) => setMonths(event.target.value)}
            />
            {TERM_CHOICES.filter((m) => m !== 24 && m !== 36).map((m) => (
              <Button
                key={m}
                aria-pressed={monthCount === m}
                className={cn('btn-xs min-w-0', monthCount === m ? 'btn-primary' : 'btn-ghost')}
                onClick={() => setMonths(String(m))}
              >
                {m}
              </Button>
            ))}
          </div>
          <span className={cn('text-xs', validMonths ? 'opacity-60' : 'text-error')}>
            {t('billing.licenseDetailPage.s1To36Months')}
          </span>
        </label>
        {preview && plan && (
          <div role="status" className="alert alert-info alert-soft text-sm">
            {preview.kind === 'RENEWAL' && preview.startsAt
              ? t('billing.licenseDetailPage.renewalNameStartsOnStartsatWhen', {
                  name: plan.name,
                  startsAt: fmtDay(preview.startsAt),
                })
              : preview.kind === 'UPGRADE'
                ? t('billing.licenseDetailPage.upgradeNameStartsNowTimeLeft', {
                    name: plan.name,
                  })
                : t('billing.licenseDetailPage.nameStartsNow', {
                    name: plan.name,
                  })}
          </div>
        )}
      </div>
    </Modal>
  );
}
