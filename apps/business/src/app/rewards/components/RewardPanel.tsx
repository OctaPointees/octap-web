import { useState, type ReactNode } from 'react';
import {
  EvidenceMarker,
  useEvidenceLink,
  VoucherTicket,
  voucherTermsState,
} from '@octap/shared/evidence';
import { Field } from '@base-ui/react/field';
import { Gift, LockSimple, PencilSimple, Storefront, Ticket, WarningCircle } from 'phosphor-react';
import { Button, ConfirmDialog, DateField, SidePanel } from '@octap/shared/components';
import { HistoryLink } from '@/app/audit/components/HistoryLink';
import { describeRefundRules } from '@/app/settings/domain/refundPolicy';
import { CodeBlock } from '@/components/assistant/CodeBlock';
import { cn } from '@/utils/cn';
import { fmtNumber, fmtPercent, fmtVnd } from '@/utils/format';
import {
  describeBenefit,
  describeClaimDates,
  describeMemberLimit,
  describeValidity,
  suggestTitle,
  ticketPrice,
} from '../domain/describe';
import { grantSnippet } from '../domain/snippets';
import {
  emptyDraft,
  fromReward,
  OFFER_FIELDS,
  suggestCode,
  TEMPLATES,
  planInput,
  toRewardInput,
  vndEcho,
  withTemplate,
  type DraftErrors,
  type DraftField,
  type Reward,
  type RewardDraft,
} from '../domain/draft';
import {
  applyUseCase,
  pointsContext,
  USE_CASE_ORDER,
  USE_CASES,
  type UseCase,
} from '../domain/useCase';
import { useVoucherPlan } from '../hooks/useVoucherPlan';
import { coreErrors } from '../domain/errors';
import { hasDiscountType, KIND_ORDER, KINDS, MAX_VALID_FOR_DAYS } from '../domain/kinds';
import { isLocked } from '../domain/stage';
import { useSaveReward, type RewardReport } from '../hooks/useRewards';
import { CampaignSelect } from '@/app/campaigns/components/CampaignParts';
import { ApprovalNotice, RejectionNotice } from './RejectionNotice';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { t } from '@octap/shared/i18n';
import { localDay } from '@octap/shared/utils';

/** What the panel is for: a new reward (maybe from a copy), editing a draft, or viewing one. */
export type RewardPanelMode =
  | { type: 'create'; from?: RewardDraft; campaignId?: string }
  | { type: 'edit'; reward: Reward }
  | { type: 'view'; reward: Reward };

/** Shown while nothing has been opened yet. */
const CREATE: RewardPanelMode = { type: 'create' };

/** A form section, marked with whether activation freezes it on-chain. */
function Section({
  title,
  locked,
  children,
}: {
  title: string;
  /** Left out for parts that are neither published nor about the voucher's terms. */
  locked?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-b border-base-300 py-6 last:border-b-0">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{title}</h3>
        {locked !== undefined && (
          <span
            className={cn(
              'flex items-center gap-1 text-xs',
              locked ? 'text-warning-content/80' : 'text-success',
            )}
          >
            {locked ? <LockSimple size={13} /> : <PencilSimple size={13} />}
            {locked
              ? t('rewards.rewardPanel.lockedOnceActivated')
              : t('rewards.rewardPanel.canChangeAfterActivation')}
          </span>
        )}
      </header>
      {children}
    </section>
  );
}

/** A labelled input with its hint or error underneath. */
function Input({
  label,
  optional,
  hint,
  error,
  className,
  ...props
}: {
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  className?: string;
} & React.ComponentProps<'input'>) {
  return (
    <Field.Root className={cn('flex min-w-0 flex-col gap-1', className)} invalid={!!error}>
      <Field.Label className="text-sm font-medium">
        {label}{' '}
        {optional && (
          <span className="font-normal opacity-50">{t('rewards.rewardPanel.optional')}</span>
        )}
      </Field.Label>
      <Field.Control
        {...props}
        className={cn('input w-full', error && 'input-error')}
        aria-invalid={!!error || undefined}
      />
      {error ? (
        <p className="text-xs text-error">{error}</p>
      ) : (
        hint && <Field.Description className="text-xs opacity-60">{hint}</Field.Description>
      )}
    </Field.Root>
  );
}

/** Creates, edits or shows a reward in a panel from the right. */
/** The form a panel session starts from: the reward, the copy, or an empty draft. */
const initialDraft = (mode: RewardPanelMode) =>
  mode.type !== 'create' ? fromReward(mode.reward) : (mode.from ?? emptyDraft());

/**
 * Stays mounted, so the panel slides in and out: `open` shows it, and `mode` keeps the last
 * reward on screen while it slides away. Each new `mode` starts the form afresh.
 */
export function RewardPanel({
  open,
  mode: current,
  onSaved,
  onClose,
}: {
  open: boolean;
  mode: RewardPanelMode | null;
  onSaved: RewardReport;
  onClose: () => void;
}) {
  const mode = current ?? CREATE;
  const reward = mode.type === 'create' ? undefined : mode.reward;
  const readOnly = mode.type === 'view' || (reward ? isLocked(reward) : false);
  // With approval on, a Developer's draft goes to the Owner, not straight on-chain.
  const { owner, organization } = useOrganization();
  const submits = !owner && organization.voucherApprovalRequired;
  const [draft, setDraft] = useState(() => initialDraft(mode));
  // What the form held when it opened or a template was applied: anything else was typed.
  const [baseline, setBaseline] = useState(draft);
  const [pendingTemplate, setPendingTemplate] = useState<Partial<RewardDraft> | null>(null);
  const [codeTouched, setCodeTouched] = useState(
    !!reward || (mode.type === 'create' && !!mode.from),
  );
  // Until the merchant types a title, it follows the offer ("20% off, up to 50.000 ₫").
  const [titleTouched, setTitleTouched] = useState(
    !!reward || (mode.type === 'create' && !!mode.from),
  );
  const [localErrors, setLocalErrors] = useState<DraftErrors>({});
  // The campaign a new voucher joins (OCT-350). It can only join when created.
  const [campaignId, setCampaignId] = useState(
    mode.type === 'create' ? (mode.campaignId ?? '') : '',
  );
  const save = useSaveReward(mode.type === 'edit' ? reward : undefined, onSaved);

  // A new session (another reward, or New reward again): start the form from it.
  const [session, setSession] = useState(mode);
  if (mode !== session) {
    const initial = initialDraft(mode);
    setSession(mode);
    setDraft(initial);
    setBaseline(initial);
    setPendingTemplate(null);
    setCodeTouched(!!reward || (mode.type === 'create' && !!mode.from));
    setTitleTouched(!!reward || (mode.type === 'create' && !!mode.from));
    setLocalErrors({});
    setCampaignId(mode.type === 'create' ? (mode.campaignId ?? '') : '');
  }
  const close = () => {
    save.reset();
    onClose();
  };
  const errors: DraftErrors = { ...localErrors, ...coreErrors(save.error) };

  /** Fills in the title and code from the offer, for as long as the merchant hasn't typed them. */
  const suggest = (next: RewardDraft, ownTitle = titleTouched) => {
    if (!ownTitle) next.title = suggestTitle(next);
    if (!codeTouched) next.code = suggestCode(next.title);
    return next;
  };
  const set = <K extends DraftField>(key: K, value: RewardDraft[K]) => {
    setDraft((current) => {
      const next = { ...current, [key]: value };
      return (OFFER_FIELDS as readonly DraftField[]).includes(key) && key !== 'code'
        ? suggest(next, titleTouched || key === 'title')
        : next;
    });
    setLocalErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
    // Core's error was about the value being changed: drop it rather than show it under new input.
    if (save.error) save.reset();
  };
  const input = (key: DraftField) => ({
    value: String(draft[key]),
    error: errors[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => set(key, event.target.value as never),
  });
  const date = (key: 'startsOn' | 'closesOn') => ({
    // Past days can't be picked; a saved one stays shown as it is.
    min: localDay(),
    value: draft[key],
    error: errors[key],
    disabled: readOnly,
    onValueChange: (day: string) => set(key, day),
  });
  const applyTemplate = (template: Partial<RewardDraft>) => {
    setTitleTouched(false);
    const next = suggest(withTemplate(draft, template), false);
    setDraft(next);
    setBaseline(next);
    setPendingTemplate(null);
    setLocalErrors({});
    save.reset();
  };
  const pickUseCase = (useCase: UseCase) => {
    setDraft((current) => applyUseCase(current, useCase));
    setLocalErrors({});
    if (save.error) save.reset();
  };
  // A template replaces only the offer, so only a typed offer needs a confirmation.
  const typed = OFFER_FIELDS.some((key) => draft[key] !== baseline[key]);
  // Core cannot clear a saved discount type, so such a draft keeps to the discount kinds.
  const kindLocked = (kind: typeof draft.kind) => !!reward?.discountType && !hasDiscountType(kind);

  const title = readOnly
    ? t('rewards.rewardPanel.voucherDetails')
    : mode.type === 'edit'
      ? t('rewards.rewardPanel.editDraft')
      : mode.type === 'create' && mode.from
        ? t('rewards.rewardPanel.duplicateVoucher')
        : t('rewards.rewardPanel.newVoucher');
  const description =
    reward && isLocked(reward)
      ? t('rewards.rewardPanel.itsTermsAreLockedAndNever')
      : readOnly
        ? t('rewards.rewardPanel.youCanViewThisVoucherOnly')
        : submits
          ? t('rewards.rewardPanel.savedAsADraftUntilYou')
          : t('rewards.rewardPanel.savedAsADraftUntilIt');

  const useCase = draft.useCase ? USE_CASES[draft.useCase] : undefined;
  const checked = toRewardInput(draft, { metadata: reward?.metadata, saved: reward });
  const plan = useVoucherPlan(
    readOnly ? undefined : planInput(checked.input),
    campaignId || undefined,
  );
  const kind = KINDS[draft.kind];
  const showValue = draft.kind === 'PERCENT_OFF' || draft.kind === 'AMOUNT_OFF';
  const showItem = ['FREE_ITEM', 'BUY_X_GET_Y', 'FIXED_PRICE'].includes(draft.kind);
  const showMaxDiscount = draft.kind === 'PERCENT_OFF' || draft.kind === 'FREE_SHIPPING';

  return (
    <SidePanel
      open={open}
      onOpenChange={(next) => !next && close()}
      className="max-w-none md:w-6/10"
      title={title}
      description={description}
      headerActions={
        reward && (
          <>
            <TermsMarker reward={reward} />
            <HistoryLink targetType="voucher" targetId={reward.id} />
          </>
        )
      }
      footer={
        readOnly ? (
          <Button className="btn-ghost" onClick={close}>
            {t('rewards.rewardPanel.close')}
          </Button>
        ) : (
          <>
            <Button className="btn-ghost" onClick={close}>
              {t('rewards.rewardPanel.cancel')}
            </Button>
            <Button
              type="submit"
              form="reward-form"
              className="btn-primary"
              loading={save.isPending}
            >
              {mode.type === 'edit'
                ? t('rewards.rewardPanel.saveDraft')
                : t('rewards.rewardPanel.saveAsDraft')}
            </Button>
          </>
        )
      }
    >
      <form
        id="reward-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const { input: body, errors: found } = toRewardInput(draft, {
            metadata: reward?.metadata,
            saved: reward,
          });
          setLocalErrors(found);
          save.reset();
          if (body)
            save.mutate(mode.type === 'create' && campaignId ? { ...body, campaignId } : body, {
              onSuccess: close,
            });
        }}
      >
        <fieldset disabled={readOnly} className="contents">
          {/* Stays at the top while the form scrolls, so every change shows as members will see it. */}
          <div className="sticky top-0 z-10 -mx-6 bg-base-100 px-6 pt-1 pb-3">
            <section aria-label={t('rewards.rewardPanel.summary')} className="flex flex-col gap-2">
              <VoucherTicket
                voucher={{
                  title: draft.title || t('rewards.rewardPanel.voucherTitlePlaceholder'),
                  benefit: describeBenefit(draft),
                  validity: describeValidity(draft),
                  code: draft.code || undefined,
                  price: ticketPrice(draft),
                  serial: `${draft.code || 'CODE'}-3F9A`,
                }}
              />
              <p className="text-xs opacity-60">
                {useCase ? `${useCase.window}: ${lowerFirst(describeClaimDates(draft))}` : null}
                {useCase && ' · '}
                {describeMemberLimit(draft)} ·{' '}
                {draft.totalSupply.trim()
                  ? t('rewards.rewardPanel.valueInStock', {
                      value: fmtNumber(Number(draft.totalSupply)),
                    })
                  : t('rewards.rewardPanel.noStockLimit')}
              </p>
            </section>
          </div>

          <RejectionNotice reward={reward} />
          <ApprovalNotice reward={reward} />

          {errors.form && (
            <p role="alert" className="alert alert-error alert-soft mt-4 text-sm">
              {errors.form}
            </p>
          )}

          <Section title={t('rewards.rewardPanel.howWillMembersGetIt')}>
            <div
              role="radiogroup"
              aria-label={t('rewards.rewardPanel.howWillMembersGetIt')}
              className="grid gap-2 sm:grid-cols-3"
            >
              {USE_CASE_ORDER.map((option) => {
                const { label, summary } = USE_CASES[option];
                const selected = draft.useCase === option;
                const OptionIcon = USE_CASE_ICONS[option];
                return (
                  <Button
                    key={option}
                    role="radio"
                    aria-checked={selected}
                    onClick={() => pickUseCase(option)}
                    className={cn(
                      'h-auto min-w-0 rounded-field border p-3 text-left font-normal shadow-none transition-colors',
                      selected
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-base-300 bg-transparent hover:border-base-content/30',
                    )}
                  >
                    <span className="flex w-full min-w-0 flex-col items-start gap-1">
                      <span className="flex items-center gap-2 text-sm font-medium">
                        <OptionIcon size={16} className="shrink-0" />
                        {label}
                      </span>
                      <span className="text-xs whitespace-normal opacity-70">{summary}</span>
                    </span>
                  </Button>
                );
              })}
            </div>
            {errors.useCase && <p className="text-xs text-error">{errors.useCase}</p>}
            {useCase && <p className="text-sm opacity-70">{useCase.note}</p>}
            {draft.useCase === 'gift' && !readOnly && (
              // Code is for the business's developer, not the Owner: closed unless they open it.
              <details
                className="collapse-arrow collapse rounded-box border border-base-300"
                open={!owner}
              >
                <summary className="collapse-title min-h-0 py-2 text-sm font-medium">
                  {t('rewards.rewardPanel.forDevelopers')}
                </summary>
                <div className="collapse-content flex flex-col gap-2 text-xs">
                  <p className="opacity-70">
                    {t('rewards.rewardPanel.yourDeveloperConnectsThisToYour')}
                  </p>
                  <CodeBlock language="ts" code={grantSnippet(reward?.id)} />
                </div>
              </details>
            )}
            {mode.type === 'create' && useCase && (
              <CampaignSelect value={campaignId} onChange={setCampaignId} />
            )}
            {draft.useCase === 'giveaway' && mode.type === 'create' && !campaignId && (
              <p className="text-xs opacity-60">
                {t('rewards.rewardPanel.aGiveawayUsuallyRunsWithA')}
              </p>
            )}
          </Section>

          {useCase && (
            <>
              <Section title={t('rewards.rewardPanel.offer')} locked>
                {mode.type === 'create' && !mode.from && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm opacity-60">{t('rewards.rewardPanel.startFrom')}</span>
                    {TEMPLATES.map((template) => (
                      <Button
                        key={template.id}
                        className="btn-sm btn-outline min-w-0 font-normal"
                        onClick={() =>
                          typed ? setPendingTemplate(template.draft) : applyTemplate(template.draft)
                        }
                      >
                        {template.label}
                      </Button>
                    ))}
                  </div>
                )}

                <div
                  role="radiogroup"
                  aria-label={t('rewards.rewardPanel.voucherType')}
                  className="flex flex-col gap-2"
                >
                  <span className="text-sm font-medium">
                    {t('rewards.rewardPanel.voucherType')}
                  </span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {KIND_ORDER.map((option) => {
                      const { label, icon: KindIcon } = KINDS[option];
                      const selected = draft.kind === option;
                      const locked = kindLocked(option);
                      return (
                        <Button
                          key={option}
                          role="radio"
                          aria-checked={selected}
                          disabled={locked}
                          title={
                            locked ? t('rewards.rewardPanel.savedAsAMoneyOffVoucher') : undefined
                          }
                          onClick={() => set('kind', option)}
                          className={cn(
                            'h-auto min-w-0 rounded-field border px-3 py-2 text-left text-sm font-normal shadow-none transition-colors disabled:opacity-40',
                            selected
                              ? 'border-primary bg-primary/10 font-medium text-primary'
                              : 'border-base-300 bg-transparent hover:border-base-content/30',
                          )}
                        >
                          <span className="flex w-full min-w-0 items-center gap-2">
                            <KindIcon size={16} className="shrink-0" />
                            <span className="truncate">{label}</span>
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                  <p className="text-xs opacity-60">{kind.hint}</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {showValue && (
                    <Input
                      label={
                        draft.kind === 'PERCENT_OFF'
                          ? t('rewards.rewardPanel.percentOff')
                          : t('rewards.rewardPanel.amountOffVnd')
                      }
                      inputMode="decimal"
                      hint={draft.kind === 'AMOUNT_OFF' ? vndEcho(draft.value) : undefined}
                      {...input('value')}
                    />
                  )}
                  {showMaxDiscount && (
                    <Input
                      label={t('rewards.rewardPanel.upToVnd')}
                      optional
                      inputMode="numeric"
                      hint={vndEcho(draft.maxDiscountVnd)}
                      {...input('maxDiscountVnd')}
                    />
                  )}
                  {draft.kind === 'BUY_X_GET_Y' && (
                    <>
                      <Input
                        label={t('rewards.rewardPanel.buy')}
                        inputMode="numeric"
                        {...input('buyQuantity')}
                      />
                      <Input
                        label={t('rewards.rewardPanel.getFree')}
                        inputMode="numeric"
                        {...input('getQuantity')}
                      />
                    </>
                  )}
                  {showItem && (
                    <Input
                      label={
                        draft.kind === 'FIXED_PRICE'
                          ? t('rewards.rewardPanel.whatItIsFor')
                          : t('rewards.rewardPanel.item')
                      }
                      placeholder={
                        draft.kind === 'FIXED_PRICE'
                          ? t('rewards.rewardPanel.eGBreakfastCombo')
                          : t('rewards.rewardPanel.eGAnyDrinkSizeM')
                      }
                      {...input('item')}
                    />
                  )}
                  {draft.kind === 'FIXED_PRICE' && (
                    <Input
                      label={t('rewards.rewardPanel.specialPriceVnd')}
                      inputMode="numeric"
                      hint={vndEcho(draft.priceVnd)}
                      {...input('priceVnd')}
                    />
                  )}
                  {draft.kind === 'CUSTOM' && (
                    <Input
                      label={t('rewards.rewardPanel.whatTheMemberGets')}
                      className="sm:col-span-2"
                      placeholder={t('rewards.rewardPanel.eGAPrivateTastingFor')}
                      {...input('benefit')}
                    />
                  )}
                  <Input
                    label={t('rewards.rewardPanel.minimumOrderVnd')}
                    optional
                    inputMode="numeric"
                    hint={vndEcho(draft.minOrderVnd)}
                    {...input('minOrderVnd')}
                  />
                  <Input
                    label={t('rewards.rewardPanel.appliesTo')}
                    optional
                    placeholder={t('rewards.rewardPanel.eGDrinksOnly')}
                    hint={t('rewards.rewardPanel.shownToMembersAsWrittenYour')}
                    {...input('appliesTo')}
                  />
                </div>

                <Input
                  label={t('rewards.rewardPanel.title')}
                  placeholder={t('rewards.rewardPanel.eGFreeSignatureDrink')}
                  hint={
                    titleTouched ? undefined : t('rewards.rewardPanel.filledInFromTheOfferUntil')
                  }
                  {...input('title')}
                  onChange={(event) => {
                    setTitleTouched(true);
                    set('title', event.target.value);
                  }}
                />
                <Field.Root className="flex flex-col gap-1" invalid={!!errors.description}>
                  <Field.Label className="text-sm font-medium">
                    {t('rewards.rewardPanel.description')}{' '}
                    <span className="font-normal opacity-50">
                      {t('rewards.rewardPanel.optional')}
                    </span>
                  </Field.Label>
                  <Field.Control
                    render={<textarea rows={3} />}
                    className={cn('textarea w-full', errors.description && 'textarea-error')}
                    placeholder={t('rewards.rewardPanel.conditionsOrHowToUseIt')}
                    value={draft.description}
                    onChange={(event) => set('description', event.target.value)}
                  />
                  {errors.description && <p className="text-xs text-error">{errors.description}</p>}
                </Field.Root>
                <Input
                  label={t('rewards.rewardPanel.code')}
                  className="sm:max-w-sm"
                  hint={t('rewards.rewardPanel.uniqueInYourCatalogAndPrinted', {
                    value: draft.code || 'CODE',
                  })}
                  {...input('code')}
                  onChange={(event) => {
                    setCodeTouched(true);
                    set('code', event.target.value);
                  }}
                />
              </Section>

              <Section
                title={
                  useCase.free
                    ? t('rewards.rewardPanel.dates')
                    : t('rewards.rewardPanel.priceAndDates')
                }
                locked
              >
                {!useCase.free && (
                  <Input
                    label={t('rewards.rewardPanel.pointsToExchange')}
                    inputMode="numeric"
                    placeholder="e.g. 4000"
                    hint={pointsHint(draft, organization.program)}
                    className="sm:max-w-md"
                    {...input('pointsCost')}
                  />
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <DateField
                    label={t('rewards.rewardPanel.windowFrom', { window: useCase.window })}
                    optional
                    clearable
                    {...date('startsOn')}
                  />
                  <DateField
                    label={t('rewards.rewardPanel.windowUntil', { window: useCase.window })}
                    optional
                    clearable
                    {...date('closesOn')}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">
                    {t('rewards.rewardPanel.eachMembersVoucherCanBeUsed')}
                  </span>
                  <div
                    role="radiogroup"
                    aria-label={t('rewards.rewardPanel.eachMembersVoucherCanBeUsed')}
                    className="join"
                  >
                    {(
                      [
                        ['closes', t('rewards.rewardPanel.untilTheClosingDate')],
                        ['days', t('rewards.rewardPanel.forANumberOfDaysAfter')],
                      ] as const
                    ).map(([value, label]) => (
                      <Button
                        key={value}
                        role="radio"
                        aria-checked={draft.expiry === value}
                        onClick={() => set('expiry', value)}
                        className={cn(
                          'btn-sm join-item min-w-0 font-normal',
                          draft.expiry === value ? 'btn-primary' : 'btn-outline',
                        )}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                  {draft.expiry === 'days' ? (
                    <Input
                      label={t('rewards.rewardPanel.daysAfterTheyGetIt')}
                      inputMode="numeric"
                      hint={t('rewards.rewardPanel.oneTo', { max: fmtNumber(MAX_VALID_FOR_DAYS) })}
                      className="sm:max-w-xs"
                      {...input('validForDays')}
                    />
                  ) : (
                    <p className="text-xs opacity-60">
                      {t('rewards.rewardPanel.everyVoucherExpiresAtTheEnd')}
                    </p>
                  )}
                </div>
              </Section>

              {reward?.refundPolicy && isLocked(reward) && (
                <Section title={t('rewards.rewardPanel.refundTerms')} locked>
                  <dl className="flex flex-col gap-1 text-sm">
                    {describeRefundRules(reward.refundPolicy).map((row) => (
                      <div key={row.label} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3">
                        <dt className="opacity-60">{row.label}</dt>
                        <dd>{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="text-xs opacity-60">
                    {reward.refundPolicy.version === 0
                      ? t('rewards.rewardPanel.fromTheDefaultRefundPolicy')
                      : t('rewards.rewardPanel.fromRefundPolicyVersionVersion', {
                          version: reward.refundPolicy.version,
                        })}
                  </p>
                </Section>
              )}

              <Section title={t('rewards.rewardPanel.stockAndLimits')} locked={false}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label={t('rewards.rewardPanel.stockTotal')}
                    optional={draft.useCase !== 'giveaway'}
                    inputMode="numeric"
                    placeholder={t('rewards.rewardPanel.noLimit')}
                    {...input('totalSupply')}
                  />
                  <Input
                    label={t('rewards.rewardPanel.perMember')}
                    optional
                    inputMode="numeric"
                    placeholder={t('rewards.rewardPanel.noLimit')}
                    hint={t('rewards.rewardPanel.usedVouchersCountCancelledOnesDont')}
                    {...input('perMemberLimit')}
                  />
                </div>
                {useCase.free && !draft.totalSupply.trim() && (
                  <p className="flex items-start gap-2 text-sm text-warning-content">
                    <WarningCircle size={18} className="mt-0.5 shrink-0 text-warning" />
                    {t('rewards.rewardPanel.noStockLimitOnAFree')}
                  </p>
                )}
              </Section>

              {!readOnly && plan.data && <PlanBox plan={plan.data} />}
            </>
          )}
        </fieldset>
      </form>

      <ConfirmDialog
        open={!!pendingTemplate}
        onOpenChange={(open) => !open && setPendingTemplate(null)}
        title={t('rewards.rewardPanel.replaceWhatYouveEntered')}
        description={t('rewards.rewardPanel.theTemplateFillsTheOfferFrom')}
        confirmLabel={t('rewards.rewardPanel.useTemplate')}
        onConfirm={() => pendingTemplate && applyTemplate(pendingTemplate)}
      />
    </SidePanel>
  );
}

/** Whether the voucher's terms are frozen on the public ledger, opening the evidence. */
function TermsMarker({ reward }: { reward: Reward }) {
  const { open } = useEvidenceLink();
  const state = voucherTermsState(reward.publishStatus);
  return state ? (
    <EvidenceMarker state={state} onOpen={() => open({ kind: 'voucher', voucherId: reward.id })} />
  ) : null;
}

const USE_CASE_ICONS = { exchange: Ticket, gift: Gift, giveaway: Storefront } as const;

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** The fixed money an offer is worth, to compare with what a member spends: null when it varies. */
function offerVnd(draft: RewardDraft): number | null {
  const amount = (value: string) => (/^\d+$/.test(value.trim()) ? Number(value) : null);
  if (draft.kind === 'AMOUNT_OFF') return amount(draft.value);
  if (draft.kind === 'PERCENT_OFF' || draft.kind === 'FREE_SHIPPING')
    return amount(draft.maxDiscountVnd);
  return null;
}

/**
 * What the price means in money: "4.000 points = 4.000 ₫ off · a member spends ≈ 400.000 ₫ to
 * earn them · the offer returns ≈ 7,5% of that". Uses the program's point value and earn rate;
 * a part whose figure the program doesn't give yet is left out rather than guessed.
 */
function pointsHint(
  draft: RewardDraft,
  program: { earnBps?: number; pointValueVnd?: number } | null | undefined,
): string | undefined {
  if (!/^\d+$/.test(draft.pointsCost.trim())) return undefined;
  const points = Number(draft.pointsCost);
  const { worthVnd, spendVnd, returnRate } = pointsContext({
    points,
    earnBps: program?.earnBps,
    pointValueVnd: program?.pointValueVnd,
    offerVnd: offerVnd(draft),
  });
  const parts = [
    worthVnd !== null &&
      t('rewards.rewardPanel.pointsWorthOff', {
        points: fmtNumber(points),
        worth: fmtVnd(worthVnd),
      }),
    spendVnd !== null &&
      t('rewards.rewardPanel.aMemberSpendsSpendvndToEarn', {
        spendVnd: fmtVnd(spendVnd),
      }),
    returnRate !== null &&
      t('rewards.rewardPanel.theOfferReturnsValueReturnrateOf', {
        value: draft.kind === 'AMOUNT_OFF' ? '≈' : t('rewards.rewardPanel.upToApprox'),
        returnRate: fmtPercent(returnRate),
      }),
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : undefined;
}

type VoucherPlan = NonNullable<ReturnType<typeof useVoucherPlan>['data']>;

/** "Before you activate": who can afford it now, how past vouchers were used, the most it costs. */
function PlanBox({ plan }: { plan: VoucherPlan }) {
  const { audience, history, cost } = plan;
  const rows = [
    t('rewards.rewardPanel.canaffordpointscostOfMembersMembersHaveE', {
      canAffordPointsCost: fmtNumber(audience.canAffordPointsCost),
      members: fmtNumber(audience.members),
    }),
    history.redeemRate !== null &&
      t('rewards.rewardPanel.pastVouchersRedeemrateOfThoseTaken', {
        redeemRate: fmtPercent(history.redeemRate, 0),
        days: history.days,
      }),
    cost.maxCost !== null &&
      t('rewards.rewardPanel.theMostItCanCostValue', {
        value: fmtVnd(Number(cost.maxCost)),
      }),
  ].filter(Boolean) as string[];
  return (
    <section
      aria-label={t('rewards.rewardPanel.beforeYouActivate')}
      className="mt-2 flex flex-col gap-2 rounded-box bg-base-200 p-4 text-sm"
    >
      <h3 className="font-semibold">{t('rewards.rewardPanel.beforeYouActivate')}</h3>
      <ul className="flex flex-col gap-1">
        {rows.map((row) => (
          <li key={row}>{row}</li>
        ))}
        {plan.warnings.map((warning) => (
          <li key={warning.message} className="text-warning-content">
            {warning.message}
          </li>
        ))}
      </ul>
    </section>
  );
}
