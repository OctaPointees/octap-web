import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Gift } from 'phosphor-react';
import type { LicenseDto, LicenseHistoryEntry, LicenseUsage } from '@octap/internal-sdk';
import { Button, Modal } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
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
  SOURCE_LABELS,
  TERM_CHOICES,
} from '../domain';
import {
  useGrantLicense,
  useLicenseHistory,
  useLicensePlans,
  useOrganizationLicense,
} from '../hooks';
import { LicenseStateBadge, PageTitle, UsageGauge } from '../components/Bits';

const percentOf = (used: number, allowed: number | null) =>
  allowed === null ? null : allowed <= 0 ? 100 : Math.floor((used * 100) / allowed);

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

  return (
    <div className="flex flex-col gap-4">
      <Link to=".." relative="path" className="btn btn-ghost btn-sm w-fit">
        <ArrowLeft size={16} aria-hidden /> Licenses
      </Link>
      <PageTitle
        title={current ? current.planName : 'License'}
        description={
          <>
            Organization{' '}
            <Link to={`/partners/${organizationId}`} className="link">
              {organizationId.slice(0, 8)}
            </Link>
          </>
        }
        actions={
          <Button className="btn-primary btn-sm" onClick={() => setGranting(true)}>
            <Gift size={16} aria-hidden /> Grant or renew
          </Button>
        }
      />

      {license.error ? (
        <div role="alert" className="alert alert-error alert-soft">
          Couldn't load this license.
          <Button className="btn-sm" onClick={() => void license.refetch()}>
            Retry
          </Button>
        </div>
      ) : !license.data ? (
        <span className="loading loading-spinner loading-lg mx-auto my-12" aria-label="Loading" />
      ) : !current ? (
        <div className="rounded-box border border-base-300 p-8 text-center">
          <p className="font-semibold">No license</p>
          <p className="text-sm opacity-60">
            This organization is never limited until it has one. Grant one to start.
          </p>
        </div>
      ) : (
        <LicenseOverview license={current} usage={usage} />
      )}

      <section className="rounded-box border border-base-300">
        <header className="flex items-center justify-between gap-2 p-4">
          <div>
            <h2 className="font-semibold">History</h2>
            <p className="text-xs opacity-60">
              Every license, with each license month. Opening it is recorded in the organization's
              audit log.
            </p>
          </div>
          {!showHistory && (
            <Button className="btn-sm" onClick={() => setShowHistory(true)}>
              Show history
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
    </div>
  );
}

function LicenseOverview({ license, usage }: { license: LicenseDto; usage: LicenseUsage | null }) {
  const included = new Set(license.entitlements.features);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="flex flex-col gap-3 rounded-box border border-base-300 p-4">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold">{license.planName}</span>
          <LicenseStateBadge state={license.state} />
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt className="opacity-60">Term</dt>
          <dd className="tabular-nums">
            {fmtDay(license.startsAt)} → {fmtDay(license.endsAt)}
          </dd>
          <dt className="opacity-60">Days left</dt>
          <dd className="tabular-nums">{license.daysLeft}</dd>
          <dt className="opacity-60">Grace ends</dt>
          <dd className="tabular-nums">{fmtDay(license.graceEndsAt)}</dd>
          <dt className="opacity-60">Source</dt>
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
      <section className="flex flex-col gap-3 rounded-box border border-base-300 p-4">
        <h2 className="font-semibold">
          Usage
          {usage && (
            <span className="ml-2 text-xs font-normal opacity-60">
              {fmtDay(usage.periodStart)} → {fmtDay(usage.periodEnd)}
            </span>
          )}
        </h2>
        {usage ? (
          <div className="grid grid-cols-2 gap-3">
            {LIMIT_KEYS.map((key) => {
              const allowed = license.entitlements.limits[key];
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
          <p className="text-sm opacity-60">No usage recorded yet.</p>
        )}
      </section>
    </div>
  );
}

function History({ organizationId }: { organizationId: string }) {
  const history = useLicenseHistory(organizationId, true);
  if (history.error)
    return <p className="px-4 pb-4 text-sm text-error">Couldn't load the history.</p>;
  if (!history.data)
    return <span className="loading loading-spinner mx-auto mb-4 block" aria-label="Loading" />;
  if (!history.data.licenses.length)
    return <p className="px-4 pb-4 text-sm opacity-60">No license yet.</p>;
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
            <span className="badge badge-ghost badge-sm">Replaced by an upgrade</span>
          ) : (
            <LicenseStateBadge state={entry.state} />
          )}
        </summary>
        {entry.months.length ? (
          <table className="table table-sm">
            <thead>
              <tr>
                <th>License month</th>
                <th>Transactions</th>
                <th>80% warned</th>
                <th>100% warned</th>
                <th>Refused</th>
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
                    {month.refused.transactions} tx · {month.refused.resources} adds
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-3 pb-3 text-sm opacity-60">No transactions counted.</p>
        )}
      </details>
    </li>
  );
}

/**
 * Grants a plan for some months, free of charge, by the same rules as a purchase: a renewal follows
 * the license in force; a higher tier starts now with unused paid time as extra days.
 */
function GrantDialog({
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
      title="Grant or renew"
      description="Free of charge. Recorded in the organization's audit log as a license grant."
      footer={
        <>
          <Button className="btn-ghost" onClick={() => onOpenChange(false)}>
            Cancel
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
            Grant {validMonths ? `${monthCount} month${monthCount === 1 ? '' : 's'}` : ''}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Plan</span>
          <select
            className="select w-full"
            value={planId}
            onChange={(event) => setPlanId(event.target.value)}
          >
            <option value="" disabled>
              {plans.isPending ? 'Loading plans…' : 'Pick a plan'}
            </option>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <span className="text-xs opacity-60">Active plans only. The trial can't be granted.</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Months</span>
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
              <button
                key={m}
                type="button"
                className={cn('btn btn-xs', monthCount === m ? 'btn-primary' : 'btn-ghost')}
                onClick={() => setMonths(String(m))}
              >
                {m}
              </button>
            ))}
          </div>
          <span className={cn('text-xs', validMonths ? 'opacity-60' : 'text-error')}>
            1 to 36 months.
          </span>
        </label>
        {preview && plan && (
          <div role="status" className="alert alert-info alert-soft text-sm">
            {preview.kind === 'RENEWAL' && preview.startsAt
              ? `Renewal: ${plan.name} starts on ${fmtDay(preview.startsAt)}, when the license in force ends (or after a renewal already queued).`
              : preview.kind === 'UPGRADE'
                ? `Upgrade: ${plan.name} starts now. Time left on paid licenses is added as extra days; free ones add none.`
                : `${plan.name} starts now.`}
          </div>
        )}
      </div>
    </Modal>
  );
}
