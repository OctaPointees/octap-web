import { Button, MoreMenu } from '@octap/shared/components';
import type { Reward } from '../domain/draft';
import type { RewardPermissions } from '../domain/stage';
import { intentOf, primaryIntent, rewardMenuActions, type RewardIntent } from './intents';
import { t } from '@octap/shared/i18n';

/** The "more" menu of a reward card or row. */
export function RewardActions({
  reward,
  permissions,
  onIntent,
}: {
  reward: Reward;
  permissions: RewardPermissions;
  onIntent: (intent: RewardIntent, reward: Reward) => void;
}) {
  return (
    <MoreMenu
      actions={rewardMenuActions(reward, permissions, onIntent)}
      label={t('rewards.rewardActions.actionsForTitle', { title: reward.title })}
    />
  );
}

/** The reward's main next step as a button (Activate, Approve, Resume...), if it has one. */
export function RewardPrimaryAction({
  reward,
  permissions,
  busy,
  onIntent,
}: {
  reward: Reward;
  permissions: RewardPermissions;
  busy: boolean;
  onIntent: (intent: RewardIntent, reward: Reward) => void;
}) {
  const intent = primaryIntent(permissions);
  if (!intent) return null;
  const { label, icon: ActionIcon } = intentOf(intent);
  return (
    <Button
      className="btn-primary btn-soft btn-sm"
      loading={busy}
      onClick={(event) => {
        event.stopPropagation();
        onIntent(intent, reward);
      }}
      icon={ActionIcon}
    >
      {label}
    </Button>
  );
}
