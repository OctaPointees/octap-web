import { useMemo, useState } from 'react';
import { Plus } from 'phosphor-react';
import type { LicensePlanDto, LicenseTier } from '@octap/internal-sdk';
import { Button, createColumnHelper, SidePanel, Table } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import {
  emptyPlanDraft,
  FEATURE_LABELS,
  FEATURES,
  fmtNumber,
  fmtVnd,
  isLastActiveTrial,
  LIMIT_KEYS,
  LIMIT_LABELS,
  planDraftOf,
  planInput,
  planProblems,
  TERM_CHOICES,
  TIER_LABELS,
  TIERS,
  type PlanDraft,
} from '../domain';
import { useCreatePlan, useLicensePlans, useUpdatePlan } from '../hooks';
import { PageTitle } from '../components/Bits';
import { openRow } from '../components/rows';

const column = createColumnHelper<LicensePlanDto>();

const limitText = (value: number | null) => (value === null ? '∞' : fmtNumber(value));

/**
 * The plans organizations can buy (OCT-332). A plan is never deleted, only turned off; editing one
 * changes nothing for licenses already granted or orders already placed.
 */
export function PlansPage() {
  const plans = useLicensePlans();
  const [editing, setEditing] = useState<LicensePlanDto | 'new' | null>(null);

  const columns = useMemo(
    () => [
      column.accessor('name', {
        header: 'Plan',
        size: 180,
        cell: ({ row }) => (
          <span className="block">
            <span className="font-medium">{row.original.name}</span>
            <span className="block text-xs opacity-60">{TIER_LABELS[row.original.tier]}</span>
          </span>
        ),
      }),
      column.accessor('monthlyPriceVnd', {
        header: 'Price / month',
        size: 140,
        cell: ({ getValue }) => <span className="tabular-nums">{fmtVnd(getValue())}</span>,
      }),
      column.accessor((plan) => plan.termMonthsAllowed.join(', '), {
        id: 'terms',
        header: 'Terms',
        size: 120,
        cell: ({ row }) =>
          row.original.tier === 'TRIAL'
            ? `${row.original.durationDays ?? '?'} days`
            : row.original.termMonthsAllowed.length
              ? `${row.original.termMonthsAllowed.join(', ')} mo`
              : '—',
      }),
      column.display({
        id: 'limits',
        header: 'Tx · Members · Keys · Team',
        size: 230,
        cell: ({ row }) => (
          <span className="text-sm tabular-nums">
            {LIMIT_KEYS.map((key) => limitText(row.original.entitlements.limits[key])).join(' · ')}
          </span>
        ),
      }),
      column.display({
        id: 'flags',
        header: 'Status',
        size: 170,
        cell: ({ row }) => (
          <span className="flex flex-wrap gap-1">
            <span
              className={cn(
                'badge badge-soft badge-sm',
                row.original.active ? 'badge-success' : 'badge-ghost',
              )}
            >
              {row.original.active ? 'Active' : 'Off'}
            </span>
            {row.original.purchasable && (
              <span className="badge badge-soft badge-sm badge-info">On sale</span>
            )}
          </span>
        ),
      }),
    ],
    [],
  );

  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        title="Plans"
        description="What organizations can buy: price, terms, limits and features."
        actions={
          <Button className="btn-primary btn-sm" onClick={() => setEditing('new')}>
            <Plus size={16} aria-hidden /> New plan
          </Button>
        }
      />
      {plans.error ? (
        <div role="alert" className="alert alert-error alert-soft">
          Couldn't load plans.
          <Button className="btn-sm" onClick={() => void plans.refetch()}>
            Retry
          </Button>
        </div>
      ) : !plans.data ? (
        <div className="flex min-h-48 items-center justify-center">
          <span className="loading loading-spinner loading-lg" aria-label="Loading" />
        </div>
      ) : (
        <Table
          data={plans.data}
          columns={columns}
          emptyMessage="No plans yet."
          rowProps={(plan) => openRow(() => setEditing(plan))}
        />
      )}
      <PlanForm
        key={editing === null ? 'closed' : editing === 'new' ? 'new' : editing.id}
        plan={editing}
        plans={plans.data ?? []}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

function PlanForm({
  plan,
  plans,
  onClose,
}: {
  plan: LicensePlanDto | 'new' | null;
  plans: LicensePlanDto[];
  onClose: () => void;
}) {
  const existing = plan && plan !== 'new' ? plan : null;
  const [draft, setDraft] = useState<PlanDraft>(() =>
    existing ? planDraftOf(existing) : emptyPlanDraft(),
  );
  const [touched, setTouched] = useState(false);
  const create = useCreatePlan();
  const update = useUpdatePlan();
  const problems = planProblems(draft);
  const shown = touched ? problems : {};
  const set = (patch: Partial<PlanDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const trial = draft.tier === 'TRIAL';
  const lockedOn = existing ? isLastActiveTrial(existing, plans) : false;

  const save = () => {
    setTouched(true);
    if (Object.keys(problems).length) return;
    const input = planInput(draft);
    if (existing) update.mutate({ id: existing.id, body: input }, { onSuccess: onClose });
    else create.mutate({ tier: draft.tier, ...input }, { onSuccess: onClose });
  };

  return (
    <SidePanel
      open={plan !== null}
      onOpenChange={(open) => !open && onClose()}
      title={existing ? `Edit ${existing.name}` : 'New plan'}
      description="Changes apply to new purchases only. Licenses already granted and orders already placed keep their terms."
      className="max-w-xl"
      footer={
        <>
          <Button className="btn-ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="btn-primary"
            loading={create.isPending || update.isPending}
            onClick={save}
          >
            {existing ? 'Save' : 'Create plan'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 py-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Tier</span>
          <select
            className="select w-full"
            value={draft.tier}
            disabled={!!existing}
            onChange={(e) => set({ tier: e.target.value as LicenseTier })}
          >
            {TIERS.map((tier) => (
              <option key={tier} value={tier}>
                {TIER_LABELS[tier]}
              </option>
            ))}
          </select>
          {existing && <span className="text-xs opacity-60">A plan's tier can't change.</span>}
        </label>
        <TextField
          label="Name"
          value={draft.name}
          error={shown.name}
          onChange={(name) => set({ name })}
        />
        <TextField
          label="Price per month (VND)"
          value={draft.monthlyPriceVnd}
          error={shown.monthlyPriceVnd}
          inputMode="numeric"
          hint={
            /^\d+$/.test(draft.monthlyPriceVnd.trim())
              ? fmtVnd(Number(draft.monthlyPriceVnd))
              : 'A whole number, such as 990000'
          }
          onChange={(monthlyPriceVnd) => set({ monthlyPriceVnd })}
        />
        {trial ? (
          <TextField
            label="Trial length (days)"
            value={draft.durationDays}
            error={shown.durationDays}
            inputMode="numeric"
            onChange={(durationDays) => set({ durationDays })}
          />
        ) : (
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-sm font-medium">Terms sold (months)</legend>
            <div className="flex flex-wrap gap-1.5">
              {TERM_CHOICES.map((months) => {
                const on = draft.termMonthsAllowed.includes(months);
                return (
                  <button
                    key={months}
                    type="button"
                    aria-pressed={on}
                    className={cn('btn btn-sm', on ? 'btn-primary' : 'btn-ghost')}
                    onClick={() =>
                      set({
                        termMonthsAllowed: on
                          ? draft.termMonthsAllowed.filter((m) => m !== months)
                          : [...draft.termMonthsAllowed, months],
                      })
                    }
                  >
                    {months}
                  </button>
                );
              })}
            </div>
            {shown.termMonthsAllowed && (
              <span className="text-xs text-error">{shown.termMonthsAllowed}</span>
            )}
          </fieldset>
        )}

        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-1 text-sm font-medium">Limits (empty: no limit)</legend>
          {LIMIT_KEYS.map((key) => (
            <TextField
              key={key}
              label={LIMIT_LABELS[key]}
              value={draft.limits[key]}
              error={shown[key]}
              inputMode="numeric"
              placeholder="Unlimited"
              onChange={(value) => set({ limits: { ...draft.limits, [key]: value } })}
            />
          ))}
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Features</legend>
          {FEATURES.map((feature) => (
            <label key={feature} className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                checked={draft.features.includes(feature)}
                onChange={(e) =>
                  set({
                    features: e.target.checked
                      ? [...draft.features, feature]
                      : draft.features.filter((f) => f !== feature),
                  })
                }
              />
              {FEATURE_LABELS[feature]}
            </label>
          ))}
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Availability</legend>
          {!trial && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="toggle toggle-sm"
                checked={draft.purchasable}
                onChange={(e) => set({ purchasable: e.target.checked })}
              />
              On sale: Owners can buy it in the console
            </label>
          )}
          <label
            className={cn(
              'flex items-center gap-2 text-sm',
              lockedOn ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
            )}
          >
            <input
              type="checkbox"
              className="toggle toggle-sm"
              checked={draft.active}
              disabled={lockedOn}
              onChange={(e) => set({ active: e.target.checked })}
            />
            Active
          </label>
          {lockedOn && (
            <span className="text-xs opacity-60">
              The last active trial plan can't be turned off: approving an organization needs one.
            </span>
          )}
        </fieldset>
      </div>
    </SidePanel>
  );
}

function TextField({
  label,
  value,
  onChange,
  error,
  hint,
  inputMode,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  inputMode?: 'numeric';
  placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      <input
        className={cn('input w-full', error && 'input-error')}
        value={value}
        inputMode={inputMode}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {(error || hint) && (
        <span className={cn('text-xs', error ? 'text-error' : 'opacity-60')}>{error ?? hint}</span>
      )}
    </label>
  );
}
