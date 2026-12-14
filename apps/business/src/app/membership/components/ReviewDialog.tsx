import { useState } from 'react';
import { Button, Modal, useExitValue, Select } from '@octap/shared/components';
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
import { t } from '@octap/shared/i18n';

const CONFIRM: Record<MembershipDraft['mode'], { title: string; description: string }> = {
  OFF: {
    get title() {
      return t('membership.reviewDialog.turnLevelsOff');
    },
    get description() {
      return t('membership.reviewDialog.membersStopSeeingLevelsAndNothing');
    },
  },
  OCTAP: {
    get title() {
      return t('membership.reviewDialog.reviewYourLevels');
    },
    get description() {
      return t('membership.reviewDialog.howManyMembersEachLevelWouldHave');
    },
  },
  OWN_CODE: {
    get title() {
      return t('membership.reviewDialog.useYourOwnCode');
    },
    get description() {
      return t('membership.reviewDialog.octapStopsMovingMembersYourServer');
    },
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
            {t('membership.reviewDialog.cancel')}
          </Button>
          <Button
            className="btn-primary"
            loading={saving}
            disabled={!ready || unanswered}
            onClick={() => input && onSave(input)}
          >
            {shown?.mode === 'OFF'
              ? t('membership.reviewDialog.turnOff')
              : settings.mode === 'OFF'
                ? t('membership.reviewDialog.saveAndTurnOn')
                : t('membership.reviewDialog.save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {held.map((level) => (
          <label key={level.id} className="flex flex-col gap-1 text-sm">
            <span className="font-medium">
              {t('membership.reviewDialog.heldLevelRemoved', {
                count: level.customers,
                n: fmtNumber(level.customers),
                name: level.name,
              })}
            </span>
            <Select
              label={t('membership.reviewDialog.newLevelForMembersWithName', {
                name: level.name,
              })}
              className="w-full font-normal"
              placeholder={t('membership.reviewDialog.choose')}
              value={moves[level.id] === undefined ? '' : (moves[level.id] ?? 'none')}
              onValueChange={(next) => setMoves({ ...moves, [level.id]: toMove(next) })}
              options={[
                // Kept levels all have an ID (the filter above).
                ...kept.map((other) => ({ value: other.id as string, label: other.name })),
                { value: 'none', label: t('membership.reviewDialog.noLevel') },
              ]}
            />
          </label>
        ))}

        {shown?.mode !== 'OFF' &&
          (preview.isError ? (
            <div role="alert" className="alert alert-error alert-soft text-sm">
              <span>{preview.error.message}</span>
              <Button className="btn-sm" onClick={() => void preview.refetch()}>
                {t('membership.reviewDialog.retry')}
              </Button>
            </div>
          ) : !counts ? (
            <Loader
              label={t('membership.reviewDialog.countingMembers')}
              block
              className="min-h-24"
            />
          ) : (
            <table className="table" aria-busy={preview.isFetching}>
              <thead>
                <tr>
                  <th>{t('membership.reviewDialog.level')}</th>
                  <th className="text-right">{t('membership.reviewDialog.membersAfterSaving')}</th>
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
                  <td className="opacity-60">{t('membership.reviewDialog.noLevel')}</td>
                  <td className="text-right tabular-nums">{fmtNumber(counts.withoutLevel)}</td>
                </tr>
              </tbody>
            </table>
          ))}

        {shown?.mode === 'OWN_CODE' && settings.rule !== null && (
          <p className="text-sm opacity-75">
            {t('membership.reviewDialog.yourRuleAndTargetsAreCleared')}
          </p>
        )}
        {shown?.mode === 'OCTAP' && shown.rule !== 'MANUAL' && (
          <p className="text-sm opacity-75">
            {t('membership.reviewDialog.movingEveryoneCanTakeAFew')}
          </p>
        )}
      </div>
    </Modal>
  );
}
