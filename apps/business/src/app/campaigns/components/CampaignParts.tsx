import { MetadataEditor } from '@/app/metadata/MetadataEditor';
import { metadataFrom, metadataProblem, rowsFrom } from '@/app/metadata/metadata';
import { useId, useState, type FormEvent } from 'react';
import { Field } from '@base-ui/react/field';
import {
  Button,
  ConfirmDialog,
  DateField,
  DateRangeField,
  Modal,
  Select,
} from '@octap/shared/components';
import { FormField, Segmented, TextInput } from '@/components/shared/Controls';
import { useNow } from '@/app/status/hooks/useSystemStatus';
import { cn } from '@/utils/cn';
import { localDay } from '@octap/shared/utils';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { fmtDateTime } from '@/utils/format';
import { useRewards } from '@/app/rewards/hooks/useRewards';
import {
  boostFromText,
  boostLabel,
  CAMPAIGN_LIMITS,
  addableVouchers,
  campaignChanges,
  editableFields,
  type CampaignField,
  CAMPAIGN_VIEWS,
  campaignMessage,
  campaignView,
  takesVouchers,
  TRANSITION_NOTES,
  TRANSITIONS,
  windowProblem,
  type Campaign,
  type CampaignTransition,
} from '../domain/campaigns';
import {
  useCampaignTransition,
  useCampaignVoucherLinks,
  useCampaigns,
  useCreateCampaign,
  useUpdateCampaign,
} from '../hooks/useCampaigns';
import { t } from '@octap/shared/i18n';

/** The campaign's status as it stands now, so one past its end reads Ended without a reload. */
export function CampaignBadge({
  campaign,
  className,
}: {
  campaign: Pick<Campaign, 'status' | 'endsAt'>;
  className?: string;
}) {
  const now = useNow(30_000);
  const view = CAMPAIGN_VIEWS[campaignView(campaign, now)];
  return (
    <span className={cn('badge badge-soft badge-sm', view.tone, className)}>{view.label}</span>
  );
}

/** The date fields take local time without a zone: this is now plus `days`. */
const localInput = (days: number) => {
  const at = new Date(Date.now() + days * 86_400_000);
  at.setSeconds(0, 0);
  return toLocalInput(at.toISOString());
};

/** A Core time as the date fields show it: local, to the minute, without a zone. */
const toLocalInput = (iso: string) => {
  const at = new Date(iso);
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

/**
 * Creates a campaign as a draft, or edits one (`campaign`): name, description, window, an optional
 * earn boost and whether it applies on its own. An edit offers what Core allows for the campaign's
 * status and the user (`editableFields`): an approved one keeps its start and boost. Stays mounted,
 * so it animates in and out; give it a `key` per campaign so it starts from that campaign.
 */
export function CampaignDialog({
  open,
  onClose,
  onCreated,
  campaign,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (campaign: Campaign) => void;
  campaign?: Campaign;
}) {
  const formId = useId();
  const { owner } = useOrganization();
  const create = useCreateCampaign();
  const update = useUpdateCampaign(campaign?.id ?? '');
  const save = campaign ? update : create;
  const now = useNow(30_000);
  const editable = campaign ? editableFields(campaign, owner, now) : null;
  const can = (field: CampaignField) => !editable || editable.includes(field);
  const initial = () => ({
    name: campaign?.name ?? '',
    description: campaign?.description ?? '',
    startsAt: campaign ? toLocalInput(campaign.startsAt) : localInput(1),
    endsAt: campaign ? toLocalInput(campaign.endsAt) : localInput(8),
    // What the campaign is for. A boosting one can hold vouchers too; a grouping one boosts nothing.
    kind: (campaign?.multiplierBps ? 'boost' : 'group') as 'group' | 'boost',
    boost: campaign?.multiplierBps ? String(campaign.multiplierBps / 10_000) : '2',
    autoApply: campaign?.autoApply ?? false,
    metadata: rowsFrom(campaign?.metadata),
  });
  const [form, setForm] = useState(initial);
  const set = <K extends keyof ReturnType<typeof initial>>(
    key: K,
    value: ReturnType<typeof initial>[K],
  ) => setForm((current) => ({ ...current, [key]: value }));
  const [error, setError] = useState('');

  const reset = () => {
    setForm(initial());
    setError('');
    save.reset();
  };
  const close = () => {
    if (save.isPending) return;
    onClose();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const bps = form.kind === 'boost' ? boostFromText(form.boost) : null;
    const start = new Date(form.startsAt);
    const end = new Date(form.endsAt);
    if (!form.name.trim()) return setError(t('campaigns.campaignParts.giveTheCampaignAName'));
    // The fields hold minutes: a time left as it was keeps the campaign's own, seconds and all. A
    // start that stays may be in the past; only the end must still be ahead.
    const startKept = !!campaign && toLocalInput(campaign.startsAt) === form.startsAt;
    const endKept = !!campaign && toLocalInput(campaign.endsAt) === form.endsAt;
    const problem = startKept
      ? end <= start
        ? t('campaigns.campaignParts.itMustEndAfterItStarts')
        : end.getTime() <= Date.now()
          ? t('campaigns.campaignParts.itMustEndInTheFuture')
          : null
      : windowProblem(start, end, Date.now());
    if (problem) return setError(problem);
    if (!bps && form.kind === 'boost')
      return setError(
        t('campaigns.campaignParts.enterABoostAbove1xAnd', {
          maxBoost: CAMPAIGN_LIMITS.maxBoost,
        }),
      );
    const metadataError = metadataProblem(form.metadata);
    if (metadataError) return setError(metadataError);
    setError('');
    const values = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      startsAt: startKept ? campaign.startsAt : start.toISOString(),
      endsAt: endKept ? campaign.endsAt : end.toISOString(),
      multiplierBps: bps ?? null,
      autoApply: bps ? form.autoApply : false,
      metadata: metadataFrom(form.metadata, campaign?.metadata) as Record<string, string>,
    };
    if (!campaign) return create.mutate(values, { onSuccess: (created) => onCreated?.(created) });
    const changes = campaignChanges(campaign, values);
    if (Object.keys(changes).length === 0) return onClose();
    update.mutate(changes, { onSuccess: () => onClose() });
  };
  const bps = boostFromText(form.boost);
  // An approved campaign keeps its start: only its end moves.
  const endOnly = campaign && !can('startsAt');

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && close()}
      onExited={reset}
      size="lg"
      title={
        campaign
          ? t('campaigns.campaignParts.editCampaign')
          : t('campaigns.campaignParts.newCampaign')
      }
      description={
        !campaign
          ? t('campaigns.campaignParts.savedAsADraftTheOwner')
          : endOnly
            ? t('campaigns.campaignParts.approvedKeepsItsStartAndBoost')
            : t('campaigns.campaignParts.aDraftCanChangeAnything')
      }
      footer={
        <>
          <Button className="btn-ghost" disabled={save.isPending} onClick={close}>
            {t('campaigns.campaignParts.cancel')}
          </Button>
          <Button type="submit" form={formId} className="btn-primary" loading={save.isPending}>
            {campaign
              ? t('campaigns.campaignParts.save')
              : t('campaigns.campaignParts.createDraft')}
          </Button>
        </>
      }
    >
      {/* Two columns on wider screens: name beside its dates, what it does beside its boost. */}
      <form
        id={formId}
        noValidate
        onSubmit={submit}
        className="grid items-start gap-x-6 gap-y-4 sm:grid-cols-2"
      >
        <FormField label={t('campaigns.campaignParts.name')}>
          <TextInput
            value={form.name}
            maxLength={CAMPAIGN_LIMITS.name}
            placeholder={t('campaigns.campaignParts.forExampleYearEndDoublePoints')}
            onChange={(event) => set('name', event.target.value)}
          />
        </FormField>
        {endOnly ? (
          <DateField
            label={t('campaigns.campaignParts.endsAt')}
            hint={t('campaigns.campaignParts.startedAt', {
              startsAt: fmtDateTime(campaign.startsAt),
            })}
            withTime
            min={localDay()}
            value={form.endsAt}
            onValueChange={(value) => set('endsAt', value)}
          />
        ) : (
          <DateRangeField
            label={t('campaigns.campaignParts.whenItRuns')}
            hint={t('campaigns.campaignParts.onceActivatedItRunsBetween')}
            withTime
            min={localDay()}
            value={{ from: form.startsAt, to: form.endsAt }}
            onValueChange={(range) => {
              set('startsAt', range.from);
              set('endsAt', range.to);
            }}
          />
        )}
        <Field.Root className="flex flex-col gap-1 sm:col-span-2">
          <Field.Label className="text-sm font-medium">
            {t('campaigns.campaignParts.description')}{' '}
            <span className="font-normal opacity-50">{t('campaigns.campaignParts.optional')}</span>
          </Field.Label>
          <textarea
            className="textarea w-full"
            rows={2}
            value={form.description}
            maxLength={CAMPAIGN_LIMITS.description}
            onChange={(event) => set('description', event.target.value)}
          />
        </Field.Root>
        <div className="sm:col-span-2">
          <MetadataEditor
            rows={form.metadata}
            disabled={!can('metadata')}
            onChange={(rows) => set('metadata', rows)}
          />
        </div>
        {/* Spaced like the form fields beside it, so the two line up. */}
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">{t('campaigns.campaignParts.whatItDoes')}</span>
          <Segmented
            size="md"
            fill
            value={form.kind}
            disabled={!can('multiplierBps')}
            onValueChange={(kind) => set('kind', kind)}
            options={[
              { value: 'group', label: t('campaigns.campaignParts.groupVouchers') },
              { value: 'boost', label: t('campaigns.campaignParts.boostPoints') },
            ]}
          />
          <p className="text-xs opacity-60">
            {form.kind === 'group'
              ? t('campaigns.campaignParts.putsVouchersTogetherForTheCampaign')
              : t('campaigns.campaignParts.membersEarnMorePointsDuringThe')}
          </p>
        </div>
        {form.kind === 'boost' && (
          <div className="flex flex-col gap-3">
            <FormField
              label={t('campaigns.campaignParts.pointsMultiplier')}
              hint={
                bps
                  ? t('campaigns.campaignParts.membersEarnBpsTheUsualPoints', {
                      bps: boostLabel(bps),
                      maxBoost: CAMPAIGN_LIMITS.maxBoost,
                    })
                  : t('campaigns.campaignParts.above1xUpToMaxboostX', {
                      maxBoost: CAMPAIGN_LIMITS.maxBoost,
                    })
              }
            >
              <TextInput
                inputMode="decimal"
                value={form.boost}
                placeholder="2"
                invalid={!bps}
                disabled={!can('multiplierBps')}
                onChange={(event) => set('boost', event.target.value)}
              />
            </FormField>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="checkbox checkbox-primary checkbox-sm mt-0.5"
                checked={form.autoApply}
                disabled={!can('autoApply')}
                onChange={(event) => set('autoApply', event.target.checked)}
              />
              <span>
                <span className="font-medium">{t('campaigns.campaignParts.applyOnItsOwn')}</span>
                <span className="block text-xs opacity-60">
                  {t('campaigns.campaignParts.applyOnItsOwnHint')}
                </span>
              </span>
            </label>
          </div>
        )}
        {(error || save.error) && (
          <p role="alert" className="alert alert-error alert-soft text-sm sm:col-span-2">
            {error || campaignMessage(save.error)}
          </p>
        )}
      </form>
    </Modal>
  );
}

/**
 * Picks the campaign a new voucher joins, alone or in an import. Only campaigns still taking
 * vouchers are offered: not one that has ended or been archived.
 */
export function CampaignSelect({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (campaignId: string) => void;
  disabled?: boolean;
}) {
  const now = useNow(30_000);
  const campaigns = useCampaigns();
  const open = (campaigns.data ?? []).filter((campaign) => takesVouchers(campaign, now));
  const picked = campaigns.data?.find((campaign) => campaign.id === value);
  // A campaign picked before it closed stays listed, so the choice doesn't silently vanish.
  const options = picked && !open.includes(picked) ? [picked, ...open] : open;

  return (
    <Field.Root className="flex min-w-0 flex-col gap-1">
      <Field.Label className="text-sm font-medium">
        {t('campaigns.campaignParts.campaign')}{' '}
        <span className="font-normal opacity-50">{t('campaigns.campaignParts.optional')}</span>
      </Field.Label>
      <Select
        className="w-full"
        label={t('campaigns.campaignParts.campaign')}
        value={value}
        disabled={disabled || campaigns.isPending}
        onValueChange={onChange}
        options={[
          { value: '', label: t('campaigns.campaignParts.noCampaign') },
          ...options.map((campaign) => ({
            value: campaign.id,
            label:
              campaign.name +
              (campaign.multiplierBps
                ? t('campaigns.campaignParts.boostSuffix', {
                    boost: boostLabel(campaign.multiplierBps),
                  })
                : ''),
          })),
        ]}
      />
      <Field.Description className="text-xs opacity-60">
        {picked && !takesVouchers(picked, now)
          ? t('campaigns.campaignParts.thisCampaignHasClosedSoIt')
          : t('campaigns.campaignParts.aVoucherJoinsACampaignOnly')}
      </Field.Description>
    </Field.Root>
  );
}

/** The most vouchers one add takes: Core's `CAMPAIGN_VOUCHERS_MAX`. */
const ADD_AT_MOST = 100;

/**
 * Picks existing vouchers to add to the campaign: those in no campaign or in another open one
 * (which move here), never expired or archived ones, nor one a closed campaign keeps. Core adds them
 * all or none.
 */
export function AddVouchersDialog({
  campaign,
  open,
  onClose,
}: {
  campaign: Pick<Campaign, 'id' | 'name'>;
  open: boolean;
  onClose: () => void;
}) {
  const formId = useId();
  const rewards = useRewards();
  const campaigns = useCampaigns(true);
  const links = useCampaignVoucherLinks(campaign.id);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const now = useNow(30_000);
  const nameOf = (id: string) => campaigns.data?.find((c) => c.id === id)?.name ?? '';
  const closed = new Set(
    (campaigns.data ?? []).filter((other) => !takesVouchers(other, now)).map((other) => other.id),
  );
  const needle = query.trim().toLowerCase();
  const candidates = addableVouchers(rewards.data ?? [], campaign.id, closed).filter(
    (voucher) =>
      !needle ||
      voucher.code.toLowerCase().includes(needle) ||
      voucher.title.toLowerCase().includes(needle),
  );
  const moving = (rewards.data ?? []).filter(
    (voucher) => picked.includes(voucher.id) && voucher.campaignId,
  ).length;
  const toggle = (id: string, on: boolean) =>
    setPicked((current) => (on ? [...current, id] : current.filter((other) => other !== id)));
  const close = () => {
    if (links.isPending) return;
    onClose();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && close()}
      onExited={() => {
        setQuery('');
        setPicked([]);
        links.reset();
      }}
      size="lg"
      title={t('campaigns.campaignParts.addVouchersTo', { name: campaign.name })}
      description={t('campaigns.campaignParts.addVouchersHint')}
      footer={
        <>
          <Button className="btn-ghost" disabled={links.isPending} onClick={close}>
            {t('campaigns.campaignParts.cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            className="btn-primary"
            disabled={picked.length === 0}
            loading={links.isPending}
          >
            {t('campaigns.campaignParts.addPicked', { count: picked.length, n: picked.length })}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (picked.length === 0) return;
          links.mutate({ action: 'add', voucherIds: picked }, { onSuccess: () => onClose() });
        }}
      >
        <TextInput
          value={query}
          aria-label={t('campaigns.campaignParts.searchVouchers')}
          placeholder={t('campaigns.campaignParts.searchVouchers')}
          onChange={(event) => setQuery(event.target.value)}
        />
        {rewards.isPending ? (
          <span className="loading loading-spinner loading-sm" />
        ) : candidates.length === 0 ? (
          <p className="text-sm opacity-70">{t('campaigns.campaignParts.noVouchersToAdd')}</p>
        ) : (
          <ul className="flex max-h-80 flex-col divide-y divide-base-300 overflow-y-auto rounded-box border border-base-300">
            {candidates.map((voucher) => {
              const checked = picked.includes(voucher.id);
              return (
                <li key={voucher.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-primary checkbox-sm"
                      checked={checked}
                      disabled={!checked && picked.length >= ADD_AT_MOST}
                      onChange={(event) => toggle(voucher.id, event.target.checked)}
                    />
                    <span className="w-28 shrink-0 truncate font-mono text-xs">{voucher.code}</span>
                    <span className="min-w-0 flex-1 truncate">{voucher.title}</span>
                    {voucher.campaignId && (
                      <span className="badge badge-soft badge-warning badge-sm max-w-48 truncate">
                        {t('campaigns.campaignParts.movesFrom', {
                          name: nameOf(voucher.campaignId),
                        })}
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        {moving > 0 && (
          <p role="note" className="text-xs opacity-70">
            {t('campaigns.campaignParts.someMove', { count: moving, n: moving })}
          </p>
        )}
        {links.error && (
          <p role="alert" className="alert alert-error alert-soft text-sm">
            {campaignMessage(links.error)}
          </p>
        )}
      </form>
    </Modal>
  );
}

/** Confirms an Owner transition of one campaign, from a list's menu, and runs it. */
export function TransitionConfirm({
  campaign,
  transition,
  onDone,
}: {
  campaign: Pick<Campaign, 'id' | 'name'>;
  transition: CampaignTransition;
  onDone: () => void;
}) {
  const run = useCampaignTransition(campaign.id);
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && onDone()}
      title={`${TRANSITIONS[transition].label} “${campaign.name}”?`}
      description={TRANSITION_NOTES[transition]}
      confirmLabel={TRANSITIONS[transition].label}
      tone={transition === 'archive' || transition === 'end' ? 'error' : undefined}
      loading={run.isPending}
      onConfirm={() => run.mutate(transition, { onSettled: onDone })}
    />
  );
}
