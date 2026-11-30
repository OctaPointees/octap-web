import { useId, useState, type FormEvent } from 'react';
import { Field } from '@base-ui/react/field';
import { Button, Modal } from '@octap/shared/components';
import { FormField, Segmented, TextInput } from '@/components/shared/Controls';
import { useNow } from '@/app/status/hooks/useSystemStatus';
import { cn } from '@/utils/cn';
import {
  boostFromText,
  boostLabel,
  CAMPAIGN_LIMITS,
  CAMPAIGN_VIEWS,
  campaignMessage,
  campaignView,
  takesVouchers,
  type Campaign,
} from '../domain/campaigns';
import { useCampaigns, useCreateCampaign } from '../hooks/useCampaigns';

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

/** `<input type="datetime-local">` takes local time without a zone: this is now plus `days`. */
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
    if (!name.trim()) return setError('Give the campaign a name.');
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
      return setError('Pick when it starts and ends.');
    if (end <= start) return setError('It must end after it starts.');
    if (end.getTime() <= Date.now()) return setError('It must end in the future.');
    if (!bps && kind === 'boost')
      return setError(`Enter a boost above 1x and up to ${CAMPAIGN_LIMITS.maxBoost}x.`);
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
      title="New campaign"
      description="Saved as a draft. The Owner activates it. A draft can't be edited: to change one, archive it and create another."
      footer={
        <>
          <Button className="btn-ghost" disabled={create.isPending} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form={formId} className="btn-primary" loading={create.isPending}>
            Create draft
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <FormField label="Name">
          <TextInput
            value={name}
            maxLength={CAMPAIGN_LIMITS.name}
            placeholder="For example: Year-end double points"
            onChange={(event) => setName(event.target.value)}
          />
        </FormField>
        <Field.Root className="flex flex-col gap-1">
          <Field.Label className="text-sm font-medium">
            Description <span className="font-normal opacity-50">optional</span>
          </Field.Label>
          <textarea
            className="textarea w-full"
            rows={2}
            value={description}
            maxLength={CAMPAIGN_LIMITS.description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field.Root>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Starts">
            <TextInput
              type="datetime-local"
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
            />
          </FormField>
          <FormField label="Ends" hint="It ends by itself at this time.">
            <TextInput
              type="datetime-local"
              value={endsAt}
              onChange={(event) => setEndsAt(event.target.value)}
            />
          </FormField>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">What it does</span>
          <Segmented
            size="md"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: 'group', label: 'Group vouchers' },
              { value: 'boost', label: 'Boost points' },
            ]}
          />
          <p className="text-xs opacity-60">
            {kind === 'group'
              ? 'Puts vouchers together for the campaign. Members earn the usual points.'
              : 'Members earn more points during the campaign, within your budget. It can hold vouchers too.'}
          </p>
        </div>
        {kind === 'boost' && (
          <FormField
            label="Points multiplier"
            hint={
              bps
                ? `Members earn ${boostLabel(bps)} the usual points. Above 1x, up to ${CAMPAIGN_LIMITS.maxBoost}x.`
                : `Above 1x, up to ${CAMPAIGN_LIMITS.maxBoost}x, such as 2 or 1.5.`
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
          <p role="alert" className="alert alert-error alert-soft text-sm">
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
        Campaign <span className="font-normal opacity-50">optional</span>
      </Field.Label>
      <select
        className="select w-full"
        value={value}
        disabled={disabled || campaigns.isPending}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">No campaign</option>
        {options.map((campaign) => (
          <option key={campaign.id} value={campaign.id}>
            {campaign.name}
            {campaign.multiplierBps ? ` (${boostLabel(campaign.multiplierBps)} points)` : ''}
          </option>
        ))}
      </select>
      <Field.Description className="text-xs opacity-60">
        {picked && !takesVouchers(picked, now)
          ? 'This campaign has closed, so it takes no new vouchers. Pick another or none.'
          : 'A voucher joins a campaign only when it is created, never later.'}
      </Field.Description>
    </Field.Root>
  );
}
