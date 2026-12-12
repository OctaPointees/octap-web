import { EvidenceMarker, useEvidenceLink, voucherTermsState } from '@octap/shared/evidence';
import { UsageBar } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import { describeBenefit, describePoints, describeValidity } from '../domain/describe';
import { fromReward, type Reward } from '../domain/draft';
import { KINDS } from '../domain/kinds';
import { STAGES, stageOf, type RewardPermissions } from '../domain/stage';
import { primaryIntent, type RewardIntent } from './intents';
import { RewardActions, RewardPrimaryAction } from './RewardActions';
import { t } from '@octap/shared/i18n';

/**
 * One reward in the card view: its kind, code and stage on top, what it gives, how much is left, then
 * its price beside what's next.
 */
export function RewardCard({
  reward,
  permissions,
  busy,
  highlighted,
  onIntent,
}: {
  reward: Reward;
  permissions: RewardPermissions;
  busy: boolean;
  /** It just changed, so it is tinted for a moment. */
  highlighted: boolean;
  onIntent: (intent: RewardIntent, reward: Reward) => void;
}) {
  const draft = fromReward(reward);
  const { icon: KindIcon, label: kindLabel } = KINDS[draft.kind];
  const stage = stageOf(reward);
  const open = () => onIntent(permissions.edit ? 'edit' : 'view', reward);
  const evidence = useEvidenceLink();
  const terms = voucherTermsState(reward.publishStatus);

  return (
    <article
      className={cn(
        'relative flex h-full flex-col gap-4 rounded-box border border-base-300 bg-base-100 p-5 transition-[border-color,box-shadow] hover:border-base-content/25 hover:shadow-sm has-[button[data-open]:focus-visible]:outline-2 has-[button[data-open]:focus-visible]:outline-primary',
        { 'animate-flash-row': highlighted },
      )}
    >
      {/* Behind the content: the whole card opens the reward. */}
      <button
        type="button"
        data-open
        aria-label={t('rewards.rewardCard.openTitle', {
          title: reward.title,
        })}
        onClick={open}
        className="absolute inset-0 cursor-pointer rounded-box outline-none"
      />

      <header className="pointer-events-none relative flex items-center gap-3">
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-box bg-primary/10 text-primary"
          title={kindLabel}
        >
          <KindIcon size={22} weight="bold" />
        </span>
        <span className="truncate rounded-field border border-base-300 bg-base-200 px-2 py-1 font-mono text-sm opacity-80">
          {reward.code}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1">
          <span className={cn('badge badge-soft', STAGES[stage].tone)}>
            {stage === 'publishing' && <span className="loading loading-spinner loading-xs" />}
            {STAGES[stage].label}
          </span>
          {terms && (
            <EvidenceMarker
              state={terms}
              compact
              className="pointer-events-auto"
              onOpen={() => evidence.open({ kind: 'voucher', voucherId: reward.id })}
            />
          )}
          <span className="pointer-events-auto -mr-2">
            <RewardActions reward={reward} permissions={permissions} onIntent={onIntent} />
          </span>
        </span>
      </header>

      <div className="pointer-events-none relative flex flex-1 flex-col gap-1">
        <h3 className="text-lg font-bold tracking-tight" title={reward.title}>
          {reward.title}
        </h3>
        <p className="text-sm opacity-70">
          {describeBenefit(draft)}. {describeValidity(draft)}
        </p>
        {stage === 'archived' && (
          <p className="text-xs opacity-70">
            {t('rewards.rewardCard.itsImportWasArchivedImportIts')}
          </p>
        )}
      </div>

      <div className="pointer-events-none relative flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="opacity-70">
            {reward.totalSupply != null
              ? t('rewards.rewardCard.claimedOf', {
                  claimed: fmtNumber(reward.claimedCount),
                  total: fmtNumber(reward.totalSupply),
                })
              : t('rewards.rewardCard.claimedCount', { claimed: fmtNumber(reward.claimedCount) })}
          </span>
          <span className="font-semibold tabular-nums">
            {reward.totalSupply == null
              ? t('rewards.rewardCard.unlimited')
              : t('rewards.rewardCard.left', {
                  left: fmtNumber(Math.max(reward.totalSupply - reward.claimedCount, 0)),
                })}
          </span>
        </div>
        {reward.totalSupply != null && (
          <UsageBar value={reward.claimedCount} max={reward.totalSupply} />
        )}
      </div>

      <footer className="pointer-events-none relative flex items-end justify-between gap-3 border-t border-base-300 pt-4">
        <div>
          <p className="text-xs font-medium tracking-wide uppercase opacity-60">
            {t('rewards.rewardCard.cost')}
          </p>
          <p className="text-lg font-bold tabular-nums">{describePoints(reward.pointsCost)}</p>
        </div>
        {primaryIntent(permissions) && (
          <span className="pointer-events-auto">
            <RewardPrimaryAction
              reward={reward}
              permissions={permissions}
              busy={busy}
              onIntent={onIntent}
            />
          </span>
        )}
      </footer>
    </article>
  );
}
