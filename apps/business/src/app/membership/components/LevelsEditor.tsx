import { Link } from 'react-router';
import { ArrowDown, ArrowUp, Plus, Trash } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { fmtNumber } from '@/utils/format';
import { cn } from '@/utils/cn';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { membersPath } from '@/app/organization/utils';
import {
  MAX_LEVEL_NAME_LENGTH,
  MAX_LEVELS,
  movedLevel,
  newLevel,
  type DraftErrors,
  type LevelDraft,
  type MembershipSettings,
} from '../domain/levels';
import { t } from '@octap/shared/i18n';

/** The levels, lowest first: name, target (with a rule that counts), extra points, order, remove and add. */
export function LevelsEditor({
  levels,
  settings,
  unit,
  errors,
  readOnly,
  onChange,
}: {
  levels: LevelDraft[];
  settings: MembershipSettings;
  /** What a target counts, such as "points". Leave out for levels without targets. */
  unit?: string;
  errors: DraftErrors['levels'];
  readOnly: boolean;
  onChange: (levels: LevelDraft[]) => void;
}) {
  const { slug } = useOrganization();
  const edit = (key: string, change: Partial<LevelDraft>) =>
    onChange(levels.map((level) => (level.key === key ? { ...level, ...change } : level)));

  return (
    <div className="flex flex-col gap-3">
      {levels.length === 0 && (
        <p className="text-sm opacity-60">{t('membership.levelsEditor.noLevelsYet')}</p>
      )}
      {levels.length > 0 && (
        <ol
          className="flex flex-col gap-2"
          aria-label={t('membership.levelsEditor.levelsLowestFirst')}
        >
          {levels.map((level, index) => {
            const problems = errors[level.key];
            const label = level.name.trim() || `level ${index + 1}`;
            const customers =
              settings.levels.find((saved) => saved.id === level.id)?.customers ?? 0;
            return (
              <li key={level.key} className="rounded-box border border-base-300 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-6 text-center text-sm opacity-60" aria-hidden>
                    {index + 1}
                  </span>
                  <input
                    aria-label={t('membership.levelsEditor.nameOfLevelValue', {
                      value: index + 1,
                    })}
                    aria-invalid={!!problems?.name || undefined}
                    className={cn(
                      'input input-sm min-w-36 flex-1',
                      problems?.name && 'input-error',
                    )}
                    value={level.name}
                    maxLength={MAX_LEVEL_NAME_LENGTH}
                    placeholder={t('membership.levelsEditor.levelName')}
                    readOnly={readOnly}
                    onChange={(event) => edit(level.key, { name: event.target.value })}
                  />
                  {unit && (
                    <label
                      className={cn(
                        'input input-sm min-w-40 flex-1',
                        problems?.target && 'input-error',
                      )}
                    >
                      <input
                        aria-label={t('membership.levelsEditor.targetOfLabel', {
                          label: label,
                        })}
                        aria-invalid={!!problems?.target || undefined}
                        inputMode="numeric"
                        value={level.target}
                        placeholder={t('membership.levelsEditor.target')}
                        readOnly={readOnly}
                        onChange={(event) => edit(level.key, { target: event.target.value })}
                      />
                      <span className="text-xs opacity-60">{unit}</span>
                    </label>
                  )}
                  <label
                    className={cn('input input-sm w-32', problems?.multiplier && 'input-error')}
                    title={t('membership.levelsEditor.extraPointsOnEveryPurchaseOf')}
                  >
                    <input
                      aria-label={t('membership.levelsEditor.extraPointsOfLabel', {
                        label: label,
                      })}
                      aria-invalid={!!problems?.multiplier || undefined}
                      inputMode="decimal"
                      value={level.multiplier}
                      placeholder="1"
                      readOnly={readOnly}
                      onChange={(event) => edit(level.key, { multiplier: event.target.value })}
                    />
                    <span className="text-xs opacity-60">
                      {t('membership.levelsEditor.xPoints')}
                    </span>
                  </label>
                  {/* A saved level with members opens them on the Members page. */}
                  {customers > 0 && level.id ? (
                    <Link
                      className="link min-w-24 text-right text-xs opacity-60 hover:opacity-100"
                      to={membersPath(slug, { level: level.id })}
                    >
                      {fmtNumber(customers)}{' '}
                      {customers === 1
                        ? t('membership.levelsEditor.member')
                        : t('membership.levelsEditor.members')}
                    </Link>
                  ) : (
                    <span className="min-w-24 text-right text-xs opacity-60">
                      {fmtNumber(customers)}{' '}
                      {customers === 1
                        ? t('membership.levelsEditor.member')
                        : t('membership.levelsEditor.members')}
                    </span>
                  )}
                  {!readOnly && (
                    <span className="flex">
                      <Button
                        className="btn-ghost btn-sm btn-square min-w-0"
                        aria-label={t('membership.levelsEditor.moveLabelLower', {
                          label: label,
                        })}
                        disabled={index === 0}
                        onClick={() => onChange(movedLevel(levels, index, -1))}
                      >
                        <ArrowUp aria-hidden />
                      </Button>
                      <Button
                        className="btn-ghost btn-sm btn-square min-w-0"
                        aria-label={t('membership.levelsEditor.moveLabelHigher', {
                          label: label,
                        })}
                        disabled={index === levels.length - 1}
                        onClick={() => onChange(movedLevel(levels, index, 1))}
                      >
                        <ArrowDown aria-hidden />
                      </Button>
                      <Button
                        className="btn-ghost btn-sm btn-square min-w-0"
                        aria-label={t('membership.levelsEditor.removeLabel', {
                          label: label,
                        })}
                        onClick={() => onChange(levels.filter((other) => other.key !== level.key))}
                      >
                        <Trash aria-hidden />
                      </Button>
                    </span>
                  )}
                </div>
                {problems && (
                  <p role="alert" className="mt-1 pl-8 text-xs text-error">
                    {[problems.name, problems.target, problems.multiplier]
                      .filter(Boolean)
                      .join(' ')}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {!readOnly && (
        <Button
          className="btn-sm self-start"
          disabled={levels.length >= MAX_LEVELS}
          onClick={() => onChange([...levels, newLevel()])}
        >
          <Plus className="mr-1" aria-hidden /> {t('membership.levelsEditor.addLevel')}
        </Button>
      )}
    </div>
  );
}
