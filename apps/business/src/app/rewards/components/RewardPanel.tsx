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
  describePoints,
  describeValidity,
  suggestTitle,
} from '../domain/describe';
import {
  emptyDraft,
  fromReward,
  OFFER_FIELDS,
  suggestCode,
  TEMPLATES,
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
            {locked ? 'Locked once activated' : 'Can change after activation'}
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
        {label} {optional && <span className="font-normal opacity-50">optional</span>}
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
    ? 'Voucher details'
    : mode.type === 'edit'
      ? 'Edit draft'
      : mode.type === 'create' && mode.from
        ? 'Duplicate voucher'
        : 'New voucher';
  const description =
    reward && isLocked(reward)
      ? 'Its terms are frozen on the public ledger, so they never change. To offer something different, duplicate it.'
      : readOnly
        ? 'You can view this voucher. Only its draft can be edited.'
        : submits
          ? 'Saved as a draft until you submit it for approval. Once the Owner approves it, the locked parts are published on-chain for good, so leave out personal information.'
          : 'Saved as a draft until it is activated. Activation publishes the locked parts on-chain for good, so leave out personal information.';

  const useCase = draft.useCase ? USE_CASES[draft.useCase] : undefined;
  const checked = toRewardInput(draft, { metadata: reward?.metadata });
  const plan = useVoucherPlan(readOnly ? undefined : checked.input, campaignId || undefined);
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
            Close
          </Button>
        ) : (
          <>
            <Button className="btn-ghost" onClick={close}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="reward-form"
              className="btn-primary"
              loading={save.isPending}
            >
              {mode.type === 'edit' ? 'Save draft' : 'Save as draft'}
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
            <section aria-label="Summary" className="flex flex-col gap-2">
              <VoucherTicket
                voucher={{
                  title: draft.title || 'Voucher title',
                  benefit: describeBenefit(draft),
                  validity: describeValidity(draft),
                  code: draft.code || undefined,
                  price: ticketPrice(draft),
                  serial: `${draft.code || 'CODE'}-3F9A…`,
                }}
              />
              <p className="text-xs opacity-60">
                {useCase ? `${useCase.window}: ${lowerFirst(describeClaimDates(draft))}` : null}
                {useCase && ' · '}
                {describeMemberLimit(draft)} ·{' '}
                {draft.totalSupply.trim()
                  ? `${fmtNumber(Number(draft.totalSupply))} in stock`
                  : 'no stock limit'}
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

          <Section title="How will members get it?">
            <div
              role="radiogroup"
              aria-label="How will members get it?"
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
                  For developers
                </summary>
                <div className="collapse-content flex flex-col gap-2 text-xs">
                  <p className="opacity-70">
                    Your developer connects this to your app. Your server gives it to a member:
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
                A giveaway usually runs with a campaign: pick one to group it with the
                campaign&apos;s other offers.
              </p>
            )}
          </Section>

          {useCase && (
            <>
              <Section title="Offer" locked>
                {mode.type === 'create' && !mode.from && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm opacity-60">Start from</span>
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

                <div role="radiogroup" aria-label="Voucher type" className="flex flex-col gap-2">
                  <span className="text-sm font-medium">Voucher type</span>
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
                            locked
                              ? 'Saved as a money-off voucher: duplicate it to make another kind'
                              : undefined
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
                      label={draft.kind === 'PERCENT_OFF' ? 'Percent off' : 'Amount off (VND)'}
                      inputMode="decimal"
                      hint={draft.kind === 'AMOUNT_OFF' ? vndEcho(draft.value) : undefined}
                      {...input('value')}
                    />
                  )}
                  {showMaxDiscount && (
                    <Input
                      label="Up to (VND)"
                      optional
                      inputMode="numeric"
                      hint={vndEcho(draft.maxDiscountVnd)}
                      {...input('maxDiscountVnd')}
                    />
                  )}
                  {draft.kind === 'BUY_X_GET_Y' && (
                    <>
                      <Input label="Buy" inputMode="numeric" {...input('buyQuantity')} />
                      <Input label="Get free" inputMode="numeric" {...input('getQuantity')} />
                    </>
                  )}
                  {showItem && (
                    <Input
                      label={draft.kind === 'FIXED_PRICE' ? 'What it is for' : 'Item'}
                      placeholder={
                        draft.kind === 'FIXED_PRICE'
                          ? 'e.g. Breakfast combo'
                          : 'e.g. Any drink, size M'
                      }
                      {...input('item')}
                    />
                  )}
                  {draft.kind === 'FIXED_PRICE' && (
                    <Input
                      label="Special price (VND)"
                      inputMode="numeric"
                      hint={vndEcho(draft.priceVnd)}
                      {...input('priceVnd')}
                    />
                  )}
                  {draft.kind === 'CUSTOM' && (
                    <Input
                      label="What the member gets"
                      className="sm:col-span-2"
                      placeholder="e.g. A private tasting for two"
                      {...input('benefit')}
                    />
                  )}
                  <Input
                    label="Minimum order (VND)"
                    optional
                    inputMode="numeric"
                    hint={vndEcho(draft.minOrderVnd)}
                    {...input('minOrderVnd')}
                  />
                  <Input
                    label="Applies to"
                    optional
                    placeholder="e.g. Drinks only"
                    hint="Shown to members as written. Your checkout applies it."
                    {...input('appliesTo')}
                  />
                </div>

                <Input
                  label="Title"
                  placeholder="e.g. Free signature drink"
                  hint={titleTouched ? undefined : 'Filled in from the offer until you change it.'}
                  {...input('title')}
                  onChange={(event) => {
                    setTitleTouched(true);
                    set('title', event.target.value);
                  }}
                />
                <Field.Root className="flex flex-col gap-1" invalid={!!errors.description}>
                  <Field.Label className="text-sm font-medium">
                    Description <span className="font-normal opacity-50">optional</span>
                  </Field.Label>
                  <Field.Control
                    render={<textarea rows={3} />}
                    className={cn('textarea w-full', errors.description && 'textarea-error')}
                    placeholder="Conditions, or how to use it"
                    value={draft.description}
                    onChange={(event) => set('description', event.target.value)}
                  />
                  {errors.description && <p className="text-xs text-error">{errors.description}</p>}
                </Field.Root>
                <Input
                  label="Code"
                  className="sm:max-w-sm"
                  hint={`Unique in your catalog and printed on every member's serial, e.g. ${draft.code || 'CODE'}-3F9A…`}
                  {...input('code')}
                  onChange={(event) => {
                    setCodeTouched(true);
                    set('code', event.target.value);
                  }}
                />
              </Section>

              <Section title={useCase.free ? 'Dates' : 'Price and dates'} locked>
                {!useCase.free && (
                  <Input
                    label="Points to exchange"
                    inputMode="numeric"
                    placeholder="e.g. 4000"
                    hint={pointsHint(draft, organization.program)}
                    className="sm:max-w-md"
                    {...input('pointsCost')}
                  />
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <DateField
                    label={`${useCase.window} from`}
                    optional
                    clearable
                    {...date('startsOn')}
                  />
                  <DateField
                    label={`${useCase.window} until`}
                    optional
                    clearable
                    {...date('closesOn')}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">
                    Each member&apos;s voucher can be used
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Each member's voucher can be used"
                    className="join"
                  >
                    {(
                      [
                        ['closes', 'Until the closing date'],
                        ['days', 'For a number of days after they get it'],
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
                      label="Days after they get it"
                      inputMode="numeric"
                      hint={`1 to ${fmtNumber(MAX_VALID_FOR_DAYS)}.`}
                      className="sm:max-w-xs"
                      {...input('validForDays')}
                    />
                  ) : (
                    <p className="text-xs opacity-60">
                      Every voucher expires at the end of the closing day, or never if there is
                      none.
                    </p>
                  )}
                </div>
              </Section>

              {reward?.refundPolicy && isLocked(reward) && (
                <Section title="Refund terms" locked>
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
                      ? 'From the default refund policy.'
                      : `From refund policy version ${reward.refundPolicy.version}.`}
                  </p>
                </Section>
              )}

              <Section title="Stock and limits" locked={false}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Stock (total)"
                    optional={draft.useCase !== 'giveaway'}
                    inputMode="numeric"
                    placeholder="No limit"
                    {...input('totalSupply')}
                  />
                  <Input
                    label="Per member"
                    optional
                    inputMode="numeric"
                    placeholder="No limit"
                    hint="Used vouchers count, cancelled ones don't."
                    {...input('perMemberLimit')}
                  />
                </div>
                {useCase.free && !draft.totalSupply.trim() && (
                  <p className="flex items-start gap-2 text-sm text-warning-content">
                    <WarningCircle size={18} className="mt-0.5 shrink-0 text-warning" />
                    No stock limit on a free voucher: its cost has no cap.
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
        title="Replace what you've entered?"
        description="The template fills the offer from scratch. Points stay as they are."
        confirmLabel="Use template"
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

/** The ticket stub's price: points for an exchange, otherwise how the member gets it for free. */
function ticketPrice(draft: RewardDraft): string {
  if (draft.useCase === 'gift') return 'Gift';
  if (draft.useCase === 'giveaway') return 'Free';
  return draft.pointsCost.trim() ? describePoints(Number(draft.pointsCost)) : '… points';
}

/** How the merchant's server gives this voucher to a member, with the Node SDK. */
const grantSnippet = (
  voucherId?: string,
) => `await octap.grantVoucher('${voucherId ?? '<voucher id, once saved>'}', {
  organizationEndUserId: memberId,
  idempotencyKey: \`welcome-\${memberId}\`,
});`;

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
    worthVnd !== null && `${fmtNumber(points)} points = ${fmtVnd(worthVnd)} off`,
    spendVnd !== null && `a member spends ≈ ${fmtVnd(spendVnd)} to earn them`,
    returnRate !== null &&
      `the offer returns ${draft.kind === 'AMOUNT_OFF' ? '≈' : 'up to ≈'} ${fmtPercent(returnRate)} of that`,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : undefined;
}

type VoucherPlan = NonNullable<ReturnType<typeof useVoucherPlan>['data']>;

/** "Before you activate": who can afford it now, how past vouchers were used, the most it costs. */
function PlanBox({ plan }: { plan: VoucherPlan }) {
  const { audience, history, cost } = plan;
  const rows = [
    `${fmtNumber(audience.canAffordPointsCost)} of ${fmtNumber(audience.members)} members have enough points now`,
    history.redeemRate !== null &&
      `Past vouchers: ${fmtPercent(history.redeemRate, 0)} of those taken were used (last ${history.days} days)`,
    cost.maxCost !== null && `The most it can cost: ${fmtVnd(Number(cost.maxCost))}`,
  ].filter(Boolean) as string[];
  return (
    <section
      aria-label="Before you activate"
      className="mt-2 flex flex-col gap-2 rounded-box bg-base-200 p-4 text-sm"
    >
      <h3 className="font-semibold">Before you activate</h3>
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
