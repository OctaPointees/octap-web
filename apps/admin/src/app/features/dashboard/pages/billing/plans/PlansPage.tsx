import { useMemo, useState } from 'react';
import { Plus } from 'phosphor-react';
import type { LicensePlanDto, LicenseTier } from '@octap/internal-sdk';
import { Button, createColumnHelper, SidePanel, useExitValue } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { Field } from '@/components/shared/Field';
import { Select } from '@/components/shared/Select';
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
import { BillingLayout, PageTitle } from '../components/Bits';
import { TableCard, Right } from '@/components/shared/TableCard';
import { openRow } from '../components/rows';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';
import { useTranslation } from 'react-i18next';

const column = createColumnHelper<LicensePlanDto>();

const limitText = (value: number | null) => (value === null ? '∞' : fmtNumber(value));

/** Each limit's column header: short, since the column is narrow. */
const LIMIT_COLUMNS = {
  get transactionsMonthly() {
    return t('billing.plansPage.transactions');
  },
  get members() {
    return t('billing.plansPage.members');
  },
  get apiKeys() {
    return t('billing.plansPage.apiKeys');
  },
  get teamMembers() {
    return t('billing.plansPage.team');
  },
  get assistantTokensMonthly() {
    return t('billing.plansPage.aiTokens');
  },
} as const;

/**
 * The plans organizations can buy. A plan is never deleted, only turned off; editing one
 * changes nothing for licenses already granted or orders already placed.
 */
export function PlansPage() {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const plans = useLicensePlans();
  // `opened` starts each opening with a fresh form, even for the same plan.
  const [editing, setEditing] = useState<{ plan: LicensePlanDto | 'new'; opened: number } | null>(
    null,
  );
  // The form keeps its plan while it slides out.
  const shown = useExitValue(editing);

  const columns = useMemo(
    () => [
      column.accessor('name', {
        header: t('billing.plansPage.plan'),
        size: 170,
        cell: ({ getValue }) => <span className="font-semibold">{getValue()}</span>,
      }),
      column.accessor('monthlyPriceVnd', {
        header: () => <Right>{t('billing.plansPage.priceMonth')}</Right>,
        size: 140,
        cell: ({ getValue, row }) => (
          <Right className={cn(getValue() > 0 && 'font-semibold')}>
            {fmtVnd(getValue())}
            {row.original.listPriceVnd !== null && (
              <span className="block text-xs font-normal opacity-60">
                {t('billing.plansPage.shownAs', { price: fmtVnd(row.original.listPriceVnd) })}
              </span>
            )}
          </Right>
        ),
      }),
      column.accessor((plan) => plan.termMonthsAllowed.join(', '), {
        id: 'terms',
        header: t('billing.plansPage.terms'),
        size: 130,
        cell: ({ row }) => (
          <span className="pl-4 opacity-70">
            {row.original.tier === 'TRIAL'
              ? row.original.durationDays == null
                ? '—'
                : countOf(row.original.durationDays, 'day')
              : row.original.termMonthsAllowed.length
                ? t('billing.plansPage.termMonths', {
                    months: row.original.termMonthsAllowed.join(', '),
                  })
                : '—'}
          </span>
        ),
      }),
      ...LIMIT_KEYS.map((key) =>
        column.display({
          id: key,
          header: () => <Right>{LIMIT_COLUMNS[key]}</Right>,
          size: key === 'transactionsMonthly' ? 130 : 110,
          cell: ({ row }) => {
            // A plan saved before the AI token limit existed has none.
            const value = row.original.entitlements.limits[key] ?? null;
            return <Right className={cn(value === null && 'opacity-60')}>{limitText(value)}</Right>;
          },
        }),
      ),
      column.display({
        id: 'flags',
        header: () => <span className="pl-6">{t('billing.plansPage.status')}</span>,
        size: 190,
        cell: ({ row }) => (
          <span className="flex flex-wrap gap-1.5 pl-6">
            <span
              className={cn(
                'badge badge-soft badge-sm font-semibold',
                row.original.active ? 'badge-success' : 'badge-ghost',
              )}
            >
              {row.original.active ? t('billing.plansPage.active') : t('billing.plansPage.off')}
            </span>
            {row.original.purchasable && (
              <span className="badge badge-soft badge-sm badge-info font-semibold">
                {t('billing.plansPage.onSale')}
              </span>
            )}
          </span>
        ),
      }),
      column.display({
        id: 'edit',
        size: 90,
        cell: ({ row }) => (
          <Right>
            <Button
              className="btn-sm border-base-300 bg-base-100 shadow-none"
              onClick={(event) => {
                event.stopPropagation();
                setEditing({ plan: row.original, opened: Date.now() });
              }}
            >
              {t('billing.plansPage.edit')}
            </Button>
          </Right>
        ),
      }),
    ],
    [t],
  );

  return (
    <BillingLayout>
      <PageTitle
        title={t('billing.plansPage.plans')}
        description={t('billing.plansPage.whatOrganizationsCanBuyPriceTerms')}
        actions={
          <Button
            className="btn-primary gap-2"
            onClick={() => setEditing({ plan: 'new', opened: Date.now() })}
          >
            <Plus size={16} weight="bold" aria-hidden className="mr-1" />{' '}
            {t('billing.plansPage.newPlan')}
          </Button>
        }
      />
      {plans.error ? (
        <div role="alert" className="alert alert-error alert-soft">
          {t('billing.plansPage.couldntLoadPlans')}
          <Button className="btn-sm" onClick={() => void plans.refetch()}>
            {t('billing.plansPage.retry')}
          </Button>
        </div>
      ) : !plans.data ? (
        <div className="flex min-h-48 items-center justify-center">
          <span
            className="loading loading-spinner loading-lg"
            aria-label={t('billing.plansPage.loading')}
          />
        </div>
      ) : (
        <TableCard
          data={plans.data}
          columns={columns}
          emptyMessage={t('billing.plansPage.noPlansYet')}
          rowProps={(plan) => openRow(() => setEditing({ plan, opened: Date.now() }))}
        />
      )}
      <PlanForm
        key={shown?.opened ?? 'none'}
        plan={shown?.plan ?? null}
        open={editing !== null}
        plans={plans.data ?? []}
        onClose={() => setEditing(null)}
      />
    </BillingLayout>
  );
}

function PlanForm({
  plan,
  open,
  plans,
  onClose,
}: {
  plan: LicensePlanDto | 'new' | null;
  open: boolean;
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
      open={open}
      onOpenChange={(open) => !open && onClose()}
      title={
        existing
          ? t('billing.plansPage.editName', {
              name: existing.name,
            })
          : t('billing.plansPage.newPlan')
      }
      description={t('billing.plansPage.changesApplyToNewPurchasesOnly')}
      className="max-w-3xl"
      footer={
        <>
          <Button className="btn-ghost" onClick={onClose}>
            {t('billing.plansPage.cancel')}
          </Button>
          <Button
            className="btn-primary"
            loading={create.isPending || update.isPending}
            onClick={save}
          >
            {existing ? t('billing.plansPage.save') : t('billing.plansPage.createPlan')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 py-2">
        <div className="flex flex-col gap-1">
          <Select<LicenseTier>
            label={t('billing.plansPage.tier')}
            value={draft.tier}
            options={TIERS.map((tier) => ({ value: tier, label: TIER_LABELS[tier] }))}
            onChange={(tier) => set({ tier })}
            disabled={!!existing}
          />
          {existing && (
            <span className="text-xs opacity-60">
              {t('billing.plansPage.aPlansTierCantChange')}
            </span>
          )}
        </div>
        <Field
          label={t('billing.plansPage.name')}
          control={[draft.name, (name) => set({ name })]}
          supportText={support(shown.name)}
        />
        <Field
          label={t('billing.plansPage.pricePerMonthVnd')}
          control={[draft.monthlyPriceVnd, (monthlyPriceVnd) => set({ monthlyPriceVnd })]}
          inputMode="numeric"
          supportText={support(
            shown.monthlyPriceVnd,
            /^\d+$/.test(draft.monthlyPriceVnd.trim())
              ? fmtVnd(Number(draft.monthlyPriceVnd))
              : t('billing.plansPage.aWholeNumberSuchAs990000'),
          )}
        />
        <Field
          label={t('billing.plansPage.priceShownToOwners')}
          control={[draft.listPriceVnd, (listPriceVnd) => set({ listPriceVnd })]}
          inputMode="numeric"
          supportText={support(
            shown.listPriceVnd,
            /^\d+$/.test(draft.listPriceVnd.trim())
              ? fmtVnd(Number(draft.listPriceVnd))
              : t('billing.plansPage.emptyOwnersSeeTheRealPrice'),
          )}
        />
        {trial ? (
          <Field
            label={t('billing.plansPage.trialLengthDays')}
            control={[draft.durationDays, (durationDays) => set({ durationDays })]}
            inputMode="numeric"
            supportText={support(shown.durationDays)}
          />
        ) : (
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-sm font-medium">
              {t('billing.plansPage.termsSoldMonths')}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {TERM_CHOICES.map((months) => {
                const on = draft.termMonthsAllowed.includes(months);
                return (
                  <Button
                    key={months}
                    aria-pressed={on}
                    className={cn('btn-sm min-w-0', on ? 'btn-primary' : 'btn-ghost')}
                    onClick={() =>
                      set({
                        termMonthsAllowed: on
                          ? draft.termMonthsAllowed.filter((m) => m !== months)
                          : [...draft.termMonthsAllowed, months],
                      })
                    }
                  >
                    {months}
                  </Button>
                );
              })}
            </div>
            {shown.termMonthsAllowed && (
              <span className="text-xs text-error">{shown.termMonthsAllowed}</span>
            )}
          </fieldset>
        )}

        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-1 text-sm font-medium">
            {t('billing.plansPage.limitsEmptyNoLimit')}
          </legend>
          {LIMIT_KEYS.map((key) => (
            <Field
              key={key}
              label={LIMIT_LABELS[key]}
              control={[
                draft.limits[key],
                (value) => set({ limits: { ...draft.limits, [key]: value } }),
              ]}
              inputMode="numeric"
              placeholder={t('billing.plansPage.unlimited')}
              supportText={support(shown[key])}
            />
          ))}
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">{t('billing.plansPage.features')}</legend>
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
          <legend className="mb-1 text-sm font-medium">
            {t('billing.plansPage.availability')}
          </legend>
          {!trial && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="toggle toggle-sm"
                checked={draft.purchasable}
                onChange={(e) => set({ purchasable: e.target.checked })}
              />
              {t('billing.plansPage.onSaleOwnersCanBuyIt')}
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
            {t('billing.plansPage.active')}
          </label>
          {lockedOn && (
            <span className="text-xs opacity-60">
              {t('billing.plansPage.theLastActiveTrialPlanCant')}
            </span>
          )}
        </fieldset>
      </div>
    </SidePanel>
  );
}

/** A field's note under it: its problem once the form was sent, else its hint. */
function support(error: string | undefined, hint?: string) {
  if (error) return { text: error, type: 'error' as const };
  return hint ? { text: hint, type: 'info' as const } : undefined;
}
