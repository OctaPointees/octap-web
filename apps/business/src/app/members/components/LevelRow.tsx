import { useState } from 'react';
import { ClockCounterClockwise, PencilSimple } from 'phosphor-react';
import { Button, Modal, Select } from '@octap/shared/components';
import { FormField, TextInput } from '@/components/shared/Controls';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtDateTime } from '@/utils/format';
import { usePeople } from '@/app/rewards/hooks/usePeople';
import { PlanLockedButton } from '@/app/billing/components/PlanLock';
import { useLicenseFeature } from '@/app/billing/hooks/useLicense';
import {
  BASE_MULTIPLIER_BPS,
  describeChange,
  describeMultiplier,
  describeNext,
  isCounting,
  MAX_REASON_LENGTH,
  PLAN_LACKS_LEVELS,
  planLacksLevels,
  type MembershipSettings,
} from '@/app/membership/domain/levels';
import {
  useChangeMemberLevel,
  useMemberLevel,
  useMemberLevelHistory,
} from '@/app/membership/hooks/useMembership';
import { t } from '@octap/shared/i18n';

/**
 * A customer's level in their panel: the level, the way to the next one, the Owner's change and the
 * history. Only shown while levels are on. With your own code it is read-only: the server decides.
 */
export function MemberLevel({
  memberId,
  settings,
  owner,
}: {
  memberId: string;
  settings: MembershipSettings;
  owner: boolean;
}) {
  const level = useMemberLevel(memberId, true);
  const [dialog, setDialog] = useState<'change' | 'history' | null>(null);
  const levelsIncluded = useLicenseFeature('membership.levels');

  if (level.isPending) return <Loader label={t('members.levelRow.loadingLevel')} />;
  if (level.isError)
    return (
      <span className="flex items-center gap-2">
        <span role="alert" className="text-xs text-error">
          {level.error.message}
        </span>
        <Button className="btn-ghost btn-xs" onClick={() => void level.refetch()}>
          {t('members.levelRow.retry')}
        </Button>
      </span>
    );

  const held = level.data.level;
  const progress = level.data.progress;
  const canChange = owner && settings.mode === 'OCTAP';

  return (
    <>
      <span className="min-w-0 text-right">
        <span className="block truncate">
          {held ? (
            <span className="font-medium">{held.name}</span>
          ) : (
            <span className="opacity-50">{t('members.levelRow.noLevel')}</span>
          )}
          {held?.source === 'MANUAL' && (
            <span className="badge badge-soft badge-sm ml-2">
              {t('members.levelRow.setByHand')}
            </span>
          )}
          {held && held.multiplierBps > BASE_MULTIPLIER_BPS && (
            <span className="badge badge-soft badge-success badge-sm ml-2">
              {describeMultiplier(held.multiplierBps)}
            </span>
          )}
        </span>
        {progress && (
          <span className="block truncate text-xs opacity-60">
            {describeNext(progress.rule, progress.next)}
          </span>
        )}
      </span>
      <Button
        className="btn-ghost btn-sm btn-square min-w-0 text-lg"
        aria-label={t('members.levelRow.levelHistory')}
        title={t('members.levelRow.levelHistory')}
        onClick={() => setDialog('history')}
      >
        <ClockCounterClockwise aria-hidden />
      </Button>
      {canChange &&
        (levelsIncluded ? (
          <Button
            className="btn-ghost btn-sm btn-square min-w-0 text-lg"
            aria-label={t('members.levelRow.changeLevel')}
            title={t('members.levelRow.changeLevel')}
            onClick={() => setDialog('change')}
          >
            <PencilSimple aria-hidden />
          </Button>
        ) : (
          <PlanLockedButton feature="membership.levels" className="btn-ghost btn-sm">
            <span className="sr-only">{t('members.levelRow.changeLevel')}</span>
          </PlanLockedButton>
        ))}
      <HistoryDialog
        memberId={memberId}
        open={dialog === 'history'}
        onClose={() => setDialog(null)}
      />
      {canChange && (
        <ChangeDialog
          memberId={memberId}
          settings={settings}
          current={held?.id ?? null}
          manual={held?.source === 'MANUAL'}
          open={dialog === 'change'}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

function ChangeDialog({
  memberId,
  settings,
  current,
  manual,
  open,
  onClose,
}: {
  memberId: string;
  settings: MembershipSettings;
  current: string | null;
  /** Whether the Owner set the current level by hand: only then can it go back to the rules. */
  manual: boolean;
  open: boolean;
  onClose: () => void;
}) {
  const { set, handBack } = useChangeMemberLevel(memberId);
  const [levelId, setLevelId] = useState(current);
  const [reason, setReason] = useState('');
  const [session, setSession] = useState(open);
  if (open !== session) {
    setSession(open);
    if (open) {
      setLevelId(current);
      setReason('');
    }
  }
  // A refusal belongs to this visit: the next opening starts clean.
  const close = () => {
    set.reset();
    handBack.reset();
    onClose();
  };
  const busy = set.isPending || handBack.isPending;
  const automatic = isCounting(settings.rule);
  // Setting a level by hand overrides the rules for this customer, so the history must say why.
  const why = reason.trim();
  const refusedByPlan = planLacksLevels(set.error) || planLacksLevels(handBack.error);

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && close()}
      title={t('members.levelRow.changeLevel')}
      description={
        automatic
          ? t('members.levelRow.aLevelYouSetStaysThe')
          : t('members.levelRow.youChooseWhoGetsWhichLevel')
      }
      footer={
        <>
          {automatic && manual && (
            <Button
              className="btn-ghost mr-auto"
              loading={handBack.isPending}
              disabled={set.isPending}
              onClick={() => handBack.mutate(undefined, { onSuccess: close })}
            >
              {t('members.levelRow.letTheRulesDecide')}
            </Button>
          )}
          <Button className="btn-ghost" disabled={busy} onClick={close}>
            {t('members.levelRow.cancel')}
          </Button>
          <Button
            className="btn-primary"
            loading={set.isPending}
            disabled={handBack.isPending || !why}
            onClick={() => set.mutate({ levelId, reason: why }, { onSuccess: close })}
          >
            {t('members.levelRow.save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {refusedByPlan && (
          <p role="alert" className="alert alert-warning alert-soft text-sm">
            {PLAN_LACKS_LEVELS()}
          </p>
        )}
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t('members.levelRow.level')}
          <Select
            className="w-full font-normal"
            label={t('members.levelRow.level')}
            value={levelId ?? ''}
            onValueChange={(next) => setLevelId(next || null)}
            options={[
              { value: '', label: t('members.levelRow.noLevel') },
              ...settings.levels.map((level) => ({ value: level.id, label: level.name })),
            ]}
          />
        </label>
        <FormField
          label={t('members.levelRow.reason')}
          hint={t('members.levelRow.requiredKeptInTheHistoryNo')}
        >
          <TextInput
            required
            value={reason}
            maxLength={MAX_REASON_LENGTH}
            onChange={(event) => setReason(event.target.value)}
          />
        </FormField>
      </div>
    </Modal>
  );
}

function HistoryDialog({
  memberId,
  open,
  onClose,
}: {
  memberId: string;
  open: boolean;
  onClose: () => void;
}) {
  const history = useMemberLevelHistory(memberId, open);
  const people = usePeople();
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];
  const who = (type: 'USER' | 'CREDENTIAL' | 'MEMBER' | 'SYSTEM', id: string | null) =>
    type === 'SYSTEM' || !id
      ? 'OctaP'
      : type === 'MEMBER'
        ? t('members.levelRow.theMember')
        : (people.actor({ type: type === 'CREDENTIAL' ? 'API_CREDENTIAL' : type, id })?.name ?? '');

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={t('members.levelRow.levelHistory')}
    >
      {history.isPending ? (
        <Loader label={t('members.levelRow.loadingLevelHistory')} block className="min-h-24" />
      ) : history.isError ? (
        <ErrorState error={history.error} onRetry={() => void history.refetch()} />
      ) : items.length === 0 ? (
        <p className="text-sm opacity-60">
          {t('members.levelRow.thisMembersLevelHasNeverChanged')}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-base-300">
            {items.map((change) => (
              <li key={change.id} className="py-2 text-sm">
                <p className="font-medium">
                  {change.from?.name ?? t('members.levelRow.noLevel')} →{' '}
                  {change.to?.name ?? t('members.levelRow.noLevel')}
                </p>
                <p>{describeChange(change)}</p>
                <p className="text-xs opacity-60">
                  {[who(change.actorType, change.actorId), fmtDateTime(change.createdAt)]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </li>
            ))}
          </ul>
          {history.hasNextPage && (
            <Button
              className="btn-sm mt-3"
              loading={history.isFetchingNextPage}
              onClick={() => void history.fetchNextPage()}
            >
              {t('members.levelRow.showMore')}
            </Button>
          )}
        </>
      )}
    </Modal>
  );
}
