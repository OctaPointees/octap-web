import { useState } from 'react';
import { Button, Modal, useExitValue } from '@octap/shared/components';
import { Loader } from '@/components/shared/Loader';
import { fmtNumber } from '@/utils/format';
import {
  removedLevels,
  toInput,
  type MembershipDraft,
  type MembershipInput,
  type MembershipSettings,
  type Moves,
} from '../domain/levels';
import { useMembershipPreview } from '../hooks/useMembership';

const CONFIRM: Record<MembershipDraft['mode'], { title: string; description: string }> = {
  OFF: {
    title: 'Turn levels off?',
    description:
      'Customers stop seeing levels and nothing moves. Turn them on again and everyone gets the same level back.',
  },
  OCTAP: {
    title: 'Review your levels',
    description: 'Check how many customers each level would have. Nothing changes until you save.',
  },
  OWN_CODE: {
    title: 'Use your own code?',
    description:
      'OctaP stops moving customers. Your server sends each level, and you can no longer change one here.',
  },
};

/** "" is not answered yet, "none" is no level. */
const toMove = (choice: string) => (choice === '' ? undefined : choice === 'none' ? null : choice);

/**
 * What saving will do: how many customers each level gets, and where customers of removed levels
 * go. Stays mounted so it animates; `draft` opens it.
 */
export function ReviewDialog({
  draft,
  settings,
  saving,
  onSave,
  onClose,
}: {
  draft: MembershipDraft | null;
  settings: MembershipSettings;
  saving: boolean;
  onSave: (input: MembershipInput) => void;
  onClose: () => void;
}) {
  const shown = useExitValue(draft);
  const [moves, setMoves] = useState<Moves>({});
  const [session, setSession] = useState(draft);
  if (draft !== session) {
    setSession(draft);
    if (draft) setMoves({});
  }

  const input = draft ? toInput(draft, settings, moves) : null;
  const preview = useMembershipPreview(draft && draft.mode !== 'OFF' ? input : null);
  const held = shown ? removedLevels(shown, settings).filter((level) => level.customers > 0) : [];
  const unanswered = held.some((level) => moves[level.id] === undefined);
  const kept = shown?.levels.filter((level) => level.id) ?? [];
  const copy = CONFIRM[shown?.mode ?? 'OCTAP'];
  const counts = preview.data;
  const ready = draft?.mode === 'OFF' || (!!counts && !preview.isFetching && !preview.isError);

  return (
    <Modal
      open={!!draft}
      onOpenChange={(open) => !open && onClose()}
      title={copy.title}
      description={copy.description}
      footer={
        <>
          <Button className="btn-ghost" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="btn-primary"
            loading={saving}
            disabled={!ready || unanswered}
            onClick={() => input && onSave(input)}
          >
            {shown?.mode === 'OFF'
              ? 'Turn off'
              : settings.mode === 'OFF'
                ? 'Save and turn on'
                : 'Save'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {held.map((level) => (
          <label key={level.id} className="flex flex-col gap-1 text-sm">
            <span className="font-medium">
              {fmtNumber(level.customers)}{' '}
              {level.customers === 1 ? 'customer has' : 'customers have'} {level.name}, which you
              removed. Which level do they get?
            </span>
            <select
              aria-label={`New level for customers with ${level.name}`}
              className="select"
              value={moves[level.id] === undefined ? '' : (moves[level.id] ?? 'none')}
              onChange={(event) => setMoves({ ...moves, [level.id]: toMove(event.target.value) })}
            >
              <option value="" disabled>
                Choose
              </option>
              {kept.map((other) => (
                <option key={other.id} value={other.id}>
                  {other.name}
                </option>
              ))}
              <option value="none">No level</option>
            </select>
          </label>
        ))}

        {shown?.mode !== 'OFF' &&
          (preview.isError ? (
            <div role="alert" className="alert alert-error alert-soft text-sm">
              <span>{preview.error.message}</span>
              <Button className="btn-sm" onClick={() => void preview.refetch()}>
                Retry
              </Button>
            </div>
          ) : !counts ? (
            <Loader label="Counting customers" block className="min-h-24" />
          ) : (
            <table className="table" aria-busy={preview.isFetching}>
              <thead>
                <tr>
                  <th>Level</th>
                  <th className="text-right">Customers after saving</th>
                </tr>
              </thead>
              <tbody>
                {counts.levels.map((level) => (
                  <tr key={level.name}>
                    <td>{level.name}</td>
                    <td className="text-right tabular-nums">{fmtNumber(level.customers)}</td>
                  </tr>
                ))}
                <tr>
                  <td className="opacity-60">No level</td>
                  <td className="text-right tabular-nums">{fmtNumber(counts.withoutLevel)}</td>
                </tr>
              </tbody>
            </table>
          ))}

        {shown?.mode === 'OWN_CODE' && settings.rule !== null && (
          <p className="text-sm opacity-75">Your rule and targets are cleared. Level names stay.</p>
        )}
        {shown?.mode === 'OCTAP' && shown.rule !== 'MANUAL' && (
          <p className="text-sm opacity-75">
            Moving everyone can take a few minutes. Levels you set by hand stay as they are.
          </p>
        )}
      </div>
    </Modal>
  );
}
