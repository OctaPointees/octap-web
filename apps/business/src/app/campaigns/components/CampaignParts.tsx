import { useId, useState, type FormEvent } from 'react';
import { Field } from '@base-ui/react/field';
import { Button, ConfirmDialog, DateRangeField, Modal, Select } from '@octap/shared/components';
import { FormField, Segmented, TextInput } from '@/components/shared/Controls';
import { useNow } from '@/app/status/hooks/useSystemStatus';
import { cn } from '@/utils/cn';
import { localDay } from '@octap/shared/utils';
import {
  boostFromText,
  boostLabel,
  CAMPAIGN_LIMITS,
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
import { useCampaignTransition, useCampaigns, useCreateCampaign } from '../hooks/useCampaigns';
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
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

/**
 * Creates a campaign as a draft: name, description, window and an optional earn boost. A draft
 * can't be edited afterwards, so the form says so. Stays mounted, so it animates in and out.
 */
export function CreateCampaignDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (campaign: Campaign) => void;
}) {
  const formId = useId();
  const create = useCreateCampaign();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState(() => localInput(1));
  const [endsAt, setEndsAt] = useState(() => localInput(8));
  // What the campaign is for. A boosting one can hold vouchers too; a grouping one boosts nothing.
  const [kind, setKind] = useState<'group' | 'boost'>('group');
  const [boost, setBoost] = useState('2');
  const [error, setError] = useState('');

  const reset = () => {
    setName('');
    setDescription('');
    setStartsAt(localInput(1));
    setEndsAt(localInput(8));
    setKind('group');
    setBoost('2');
    setError('');
    create.reset();
  };
  const close = () => {
    if (create.isPending) return;
    onClose();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const bps = kind === 'boost' ? boostFromText(boost) : null;
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (!name.trim()) return setError(t('campaigns.campaignParts.giveTheCampaignAName'));
    const problem = windowProblem(start, end, Date.now());
    if (problem) return setError(problem);
    if (!bps && kind === 'boost')
      return setError(
        t('campaigns.campaignParts.enterABoostAbove1xAnd', {
          maxBoost: CAMPAIGN_LIMITS.maxBoost,
        }),
      );
    setError('');
    create.mutate(
      {
        name: name.trim(),
        description: description.trim() || null,
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        multiplierBps: bps,
      },
      { onSuccess: (campaign) => onCreated(campaign) },
    );
  };
  const bps = boostFromText(boost);

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && close()}
      onExited={reset}
      size="lg"
      title={t('campaigns.campaignParts.newCampaign')}
      description={t('campaigns.campaignParts.savedAsADraftTheOwner')}
      footer={
        <>
          <Button className="btn-ghost" disabled={create.isPending} onClick={close}>
            {t('campaigns.campaignParts.cancel')}
          </Button>
          <Button type="submit" form={formId} className="btn-primary" loading={create.isPending}>
            {t('campaigns.campaignParts.createDraft')}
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
            value={name}
            maxLength={CAMPAIGN_LIMITS.name}
            placeholder={t('campaigns.campaignParts.forExampleYearEndDoublePoints')}
            onChange={(event) => setName(event.target.value)}
          />
        </FormField>
        <DateRangeField
          label={t('campaigns.campaignParts.whenItRuns')}
          hint={t('campaigns.campaignParts.onceActivatedItRunsBetween')}
          withTime
          min={localDay()}
          value={{ from: startsAt, to: endsAt }}
          onValueChange={(range) => {
            setStartsAt(range.from);
            setEndsAt(range.to);
          }}
        />
        <Field.Root className="flex flex-col gap-1 sm:col-span-2">
          <Field.Label className="text-sm font-medium">
            {t('campaigns.campaignParts.description')}{' '}
            <span className="font-normal opacity-50">{t('campaigns.campaignParts.optional')}</span>
          </Field.Label>
          <textarea
            className="textarea w-full"
            rows={2}
            value={description}
            maxLength={CAMPAIGN_LIMITS.description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field.Root>
        {/* Spaced like the form fields beside it, so the two line up. */}
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">{t('campaigns.campaignParts.whatItDoes')}</span>
          <Segmented
            size="md"
            fill
            value={kind}
            onValueChange={setKind}
            options={[
              { value: 'group', label: t('campaigns.campaignParts.groupVouchers') },
              { value: 'boost', label: t('campaigns.campaignParts.boostPoints') },
            ]}
          />
          <p className="text-xs opacity-60">
            {kind === 'group'
              ? t('campaigns.campaignParts.putsVouchersTogetherForTheCampaign')
              : t('campaigns.campaignParts.membersEarnMorePointsDuringThe')}
          </p>
        </div>
        {kind === 'boost' && (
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
              value={boost}
              placeholder="2"
              invalid={!bps}
              onChange={(event) => setBoost(event.target.value)}
            />
          </FormField>
        )}
        {(error || create.error) && (
          <p role="alert" className="alert alert-error alert-soft text-sm sm:col-span-2">
            {error || campaignMessage(create.error)}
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
