import { useState } from 'react';
import { duplicateOf, type Reward } from '../domain/draft';
import type { RewardIntent } from '../components/intents';
import {
  AvailabilityDialog,
  RewardConfirm,
  type RewardConfirmRequest,
} from '../components/RewardDialogs';
import { RewardPanel, type RewardPanelMode } from '../components/RewardPanel';
import { EndDialog } from '../components/EndDialog';
import { GiveDialog } from '../detail/GiveDialog';
import { useRewardAction, type RewardReport } from './useRewards';

/**
 * What a reward's buttons and menu do, shared by the Vouchers page and a voucher's own page: the
 * side panel for creating and editing drafts, the confirm for the steps that need a second look,
 * the stock dialog, End now and giving a copy to a member. `onView` opens a reward that can't be edited (its page); `onPanelClose`
 * runs when the panel closes. Render `dialogs` once on the page.
 */
export function useRewardIntents({
  report,
  onView,
  onPanelClose,
}: {
  report: RewardReport;
  onView: (reward: Reward) => void;
  onPanelClose?: () => void;
}) {
  const run = useRewardAction(report);
  // The panel keeps its last mode while it slides away, so it closes with `panelOpen` only.
  const [panel, setPanelMode] = useState<RewardPanelMode | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [confirming, setConfirming] = useState<RewardConfirmRequest | null>(null);
  const [editingAvailability, setEditingAvailability] = useState<Reward | null>(null);
  const [ending, setEnding] = useState<Reward | null>(null);
  const [giving, setGiving] = useState<Reward | null>(null);

  const openPanel = (mode: RewardPanelMode) => {
    setPanelMode(mode);
    setPanelOpen(true);
  };

  const onIntent = (intent: RewardIntent, reward: Reward) => {
    if (intent === 'view') onView(reward);
    else if (intent === 'edit') openPanel({ type: 'edit', reward });
    else if (intent === 'duplicate') openPanel({ type: 'create', from: duplicateOf(reward) });
    else if (intent === 'availability') setEditingAvailability(reward);
    else if (intent === 'end' || intent === 'refundRest') setEnding(reward);
    else if (intent === 'give') setGiving(reward);
    else if (
      intent === 'activate' ||
      intent === 'submit' ||
      intent === 'approve' ||
      intent === 'pause' ||
      intent === 'reject'
    )
      setConfirming({ action: intent, reward });
    else run.mutate({ reward, action: intent });
  };

  const dialogs = (
    <>
      <RewardPanel
        open={panelOpen}
        mode={panel}
        onSaved={report}
        onClose={() => {
          setPanelOpen(false);
          onPanelClose?.();
        }}
      />
      <RewardConfirm request={confirming} onDone={report} onClose={() => setConfirming(null)} />
      <AvailabilityDialog
        reward={editingAvailability}
        onDone={report}
        onClose={() => setEditingAvailability(null)}
      />
      <EndDialog reward={ending} onDone={report} onClose={() => setEnding(null)} />
      {giving && <GiveDialog reward={giving} open onClose={() => setGiving(null)} />}
    </>
  );

  return {
    onIntent,
    openPanel,
    busyWith: run.isPending ? run.variables.reward.id : null,
    dialogs,
  };
}
