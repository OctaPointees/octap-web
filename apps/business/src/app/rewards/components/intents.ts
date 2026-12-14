import {
  ArrowCounterClockwise,
  ArrowUUpLeft,
  CheckCircle,
  Copy,
  Eye,
  Gift,
  Lightning,
  PaperPlaneTilt,
  Pause,
  PencilSimple,
  Play,
  SlidersHorizontal,
  StopCircle,
  XCircle,
  type Icon,
} from 'phosphor-react';
import type { MenuAction } from '@octap/shared/components';
import type { Reward } from '../domain/draft';
import type { RewardPermissions } from '../domain/stage';
import type { RewardAction } from '../hooks/useRewards';
import { t } from '@octap/shared/i18n';

/** Anything a user can ask for on a reward: open it, change its availability, or move it along. */
export type RewardIntent =
  'view' | 'edit' | 'duplicate' | 'availability' | 'give' | 'end' | 'refundRest' | RewardAction;

export const INTENTS: { intent: RewardIntent; label: string; icon: Icon; tone?: string }[] = [
  {
    intent: 'edit',
    get label() {
      return t('rewards.intents.editDraft');
    },

    icon: PencilSimple,
  },
  {
    intent: 'view',
    get label() {
      return t('rewards.intents.viewDetails');
    },

    icon: Eye,
  },
  {
    intent: 'activate',
    get label() {
      return t('rewards.intents.activate');
    },

    icon: Lightning,
  },
  {
    intent: 'submit',
    get label() {
      return t('rewards.intents.submit');
    },

    icon: PaperPlaneTilt,
  },
  {
    intent: 'approve',
    get label() {
      return t('rewards.intents.approve');
    },

    icon: CheckCircle,
  },
  {
    intent: 'reject',
    get label() {
      return t('rewards.intents.reject');
    },

    icon: XCircle,
    tone: 'text-error',
  },
  {
    intent: 'withdraw',
    get label() {
      return t('rewards.intents.takeBackToDraft');
    },

    icon: ArrowCounterClockwise,
  },
  {
    intent: 'resume',
    get label() {
      return t('rewards.intents.resume');
    },

    icon: Play,
  },
  {
    intent: 'pause',
    get label() {
      return t('rewards.intents.pause');
    },

    icon: Pause,
  },
  {
    intent: 'availability',
    get label() {
      return t('rewards.intents.editStockAndLimits');
    },

    icon: SlidersHorizontal,
  },
  {
    intent: 'end',
    get label() {
      return t('rewards.intents.endNow');
    },

    icon: StopCircle,
    tone: 'text-error',
  },
  {
    intent: 'refundRest',
    get label() {
      return t('rewards.intents.refundTheRest');
    },

    icon: ArrowUUpLeft,
  },
  {
    intent: 'give',
    get label() {
      return t('rewards.intents.giveToAMember');
    },

    icon: Gift,
  },
  {
    intent: 'duplicate',
    get label() {
      return t('rewards.intents.duplicate');
    },

    icon: Copy,
  },
];

/**
 * The intents a user has on a reward, in menu order. A reward they can't edit opens read-only.
 * Every intent but `view` reads its own permission, so one missing from `rewardPermissions` fails
 * the typecheck instead of quietly hiding the menu item.
 */
export function intentsFor(permissions: RewardPermissions): RewardIntent[] {
  return INTENTS.map((item) => item.intent).filter((intent) =>
    intent === 'view' ? !permissions.edit : permissions[intent],
  );
}

/** The one action worth a button of its own, if the reward has one. */
export function primaryIntent(permissions: RewardPermissions): RewardIntent | undefined {
  return (['activate', 'submit', 'approve', 'resume'] as const).find(
    (intent) => permissions[intent],
  );
}

export const intentOf = (intent: RewardIntent) => INTENTS.find((item) => item.intent === intent)!;

/** How a reward's menu is split: open it, move it along, change it, and turning it down last. */
const MENU_GROUPS = ['open', 'stage', 'give', 'change', 'refuse'] as const;
const MENU_GROUP: Record<RewardIntent, (typeof MENU_GROUPS)[number]> = {
  edit: 'open',
  view: 'open',
  activate: 'stage',
  submit: 'stage',
  approve: 'stage',
  withdraw: 'stage',
  resume: 'stage',
  pause: 'stage',
  availability: 'change',
  duplicate: 'change',
  give: 'give',
  // Can't be undone: last and red, next to Reject.
  end: 'refuse',
  refundRest: 'change',
  reject: 'refuse',
};

/**
 * What can be done to a reward, as menu items: the same in its "more" menu and its row's
 * right-click menu.
 */
export function rewardMenuActions(
  reward: Reward,
  permissions: RewardPermissions,
  onIntent: (intent: RewardIntent, reward: Reward) => void,
): MenuAction[] {
  const intents = intentsFor(permissions);
  return INTENTS.filter((item) => intents.includes(item.intent))
    .map(({ intent, label, icon, tone }) => ({
      id: intent,
      label,
      icon,
      tone,
      group: MENU_GROUP[intent],
      onSelect: () => onIntent(intent, reward),
    }))
    .sort((a, b) => MENU_GROUPS.indexOf(a.group) - MENU_GROUPS.indexOf(b.group));
}
