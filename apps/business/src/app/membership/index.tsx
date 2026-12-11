import { useState, type ReactNode } from 'react';
import { Info, Warning } from 'phosphor-react';
import type { MembershipRule } from '@octap/internal-sdk';
import { notify } from '@octap/shared/components';
import { ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { SettingsForm } from '@/app/settings/components/SettingsForms';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { cn } from '@/utils/cn';
import {
  applyTemplate,
  DOWNGRADES,
  draftErrors,
  editsReplaced,
  hasErrors,
  isCounting,
  isDirty,
  MODES,
  PLAN_LACKS_LEVELS,
  PLAN_LACKS_LEVELS_NOTICE,
  planLacksLevels,
  RULES,
  sameSettings,
  toDraft,
  type MembershipDraft,
  type MembershipSettings,
} from './domain/levels';
import {
  useMembershipSettings,
  useMembershipTemplates,
  useSaveMembership,
} from './hooks/useMembership';
import { useLicenseFeature } from '@/app/billing/hooks/useLicense';
import { LevelsEditor } from './components/LevelsEditor';
import { ReviewDialog } from './components/ReviewDialog';
import { t } from '@octap/shared/i18n';

/** One choice of a radio group: a title, and a line on what it does. */
function Choice({
  name,
  label,
  description,
  checked,
  disabled,
  onSelect,
}: {
  name: string;
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={cn(
        'flex items-start gap-3 rounded-box border border-base-300 p-3',
        checked && 'border-primary bg-primary/5',
        disabled ? 'cursor-default' : 'cursor-pointer',
      )}
    >
      <input
        type="radio"
        name={name}
        className="radio radio-primary radio-sm mt-0.5"
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
      />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs opacity-60">{description}</span>
      </span>
    </label>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

/** The organization's membership levels. The Owner changes them; a Developer sees them. */
export default function MembershipPage() {
  const { organizationId, owner } = useOrganization();
  const settings = useMembershipSettings();

  return (
    <>
      <PageHeader
        title={t('membership.membership.membership')}
        description={t('membership.membership.levelsForYourMembersSuchAs')}
      />
      {!owner && (
        <p role="note" className="mb-6 flex items-start gap-2 text-sm opacity-75">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
          {t('membership.membership.onlyTheOrganizationsOwnerCanChange')}
        </p>
      )}
      <div className="max-w-3xl">
        {settings.isPending ? (
          <Loader
            label={t('membership.membership.loadingMembershipLevels')}
            block
            className="min-h-64"
          />
        ) : settings.isError ? (
          <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />
        ) : (
          <MembershipForm key={organizationId} settings={settings.data} readOnly={!owner} />
        )}
      </div>
    </>
  );
}

function MembershipForm({
  settings,
  readOnly,
}: {
  settings: MembershipSettings;
  readOnly: boolean;
}) {
  const save = useSaveMembership();
  const levelsIncluded = useLicenseFeature('membership.levels');
  const [base, setBase] = useState(settings);
  const [draft, setDraft] = useState(() => toDraft(settings));
  const [review, setReview] = useState<MembershipDraft | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  // Saved here or by someone else: start from it, and say so if it replaced other edits.
  if (settings !== base) {
    if (!sameSettings(settings, base)) {
      setNotice(
        editsReplaced(draft, base, settings)
          ? t('membership.membership.theseLevelsChangedSinceYouOpened')
          : '',
      );
      setDraft(toDraft(settings));
      setReview(null);
      setShowErrors(false);
    }
    setBase(settings);
  }

  const templates = useMembershipTemplates(!readOnly && draft.mode === 'OCTAP');
  const errors = draftErrors(draft);
  const dirty = isDirty(draft, settings);
  const visible = showErrors ? errors : { levels: {} };
  const octap = draft.mode === 'OCTAP';
  const counting = octap && isCounting(draft.rule);
  const set = (next: Partial<MembershipDraft>) => {
    setDraft((current) => ({ ...current, ...next }));
    setNotice('');
  };

  return (
    <>
      <SettingsForm
        dirty={dirty}
        busy={save.isPending}
        savedAt={savedAt}
        readOnly={readOnly}
        locked={levelsIncluded ? undefined : 'membership.levels'}
        submitLabel={t('membership.membership.reviewAndSave')}
        error={visible.form}
        onCancel={() => {
          setDraft(toDraft(settings));
          setShowErrors(false);
          setNotice('');
        }}
        onSubmit={(event) => {
          event.preventDefault();
          setShowErrors(true);
          if (!hasErrors(errors)) setReview(draft);
        }}
      >
        {!levelsIncluded && (
          <p role="note" className="alert alert-warning alert-soft text-sm">
            <Warning size={16} aria-hidden />
            {PLAN_LACKS_LEVELS_NOTICE()}
          </p>
        )}
        {levelsIncluded && planLacksLevels(save.error) && (
          <p role="alert" className="alert alert-warning alert-soft text-sm">
            <Warning size={16} aria-hidden />
            {PLAN_LACKS_LEVELS()}
          </p>
        )}
        {notice && (
          <p role="status" className="alert alert-warning alert-soft text-sm">
            <Warning size={16} aria-hidden />
            {notice}
          </p>
        )}

        <Group title={t('membership.membership.whoRunsTheLevels')}>
          {MODES.map((mode) => (
            <Choice
              key={mode.value}
              name="membership-mode"
              label={mode.label}
              description={mode.description}
              checked={draft.mode === mode.value}
              disabled={readOnly}
              onSelect={() => set({ mode: mode.value })}
            />
          ))}
        </Group>

        {draft.mode === 'OFF' && settings.levels.length > 0 && (
          <p className="text-sm opacity-75">
            {t('membership.membership.yourLengthLevelsAreKeptValue', {
              length: settings.levels.length,
              value: settings.levels.map((level) => level.name).join(', '),
            })}
          </p>
        )}

        {octap && !readOnly && (
          <Group title={t('membership.membership.startFromATemplate')}>
            {templates.isPending ? (
              <Loader
                label={t('membership.membership.loadingTemplates')}
                block
                className="min-h-16"
              />
            ) : templates.isError ? (
              <ErrorState error={templates.error} onRetry={() => void templates.refetch()} />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {templates.data.map((template) => (
                  <button
                    type="button"
                    key={template.rule}
                    className="flex cursor-pointer flex-col gap-1 rounded-box border border-base-300 p-3 text-left hover:border-primary focus-visible:outline-primary"
                    onClick={() => {
                      set(applyTemplate(draft, template, settings));
                      setShowErrors(false);
                    }}
                  >
                    <span className="text-sm font-medium">{RULES[template.rule].label}</span>
                    <span className="text-xs opacity-60">
                      {template.levels.map((level) => level.name).join(', ')}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <p className="text-xs opacity-60">
              {t('membership.membership.fillsInTheFormBelowYou')}
            </p>
          </Group>
        )}

        {octap && (
          <Group title={t('membership.membership.howMembersMoveUp')}>
            {(Object.keys(RULES) as MembershipRule[]).map((rule) => (
              <Choice
                key={rule}
                name="membership-rule"
                label={RULES[rule].label}
                description={RULES[rule].description}
                checked={draft.rule === rule}
                disabled={readOnly}
                onSelect={() => set({ rule })}
              />
            ))}
          </Group>
        )}

        {draft.mode !== 'OFF' && (
          <Group title={t('membership.membership.levelsLowestFirst')}>
            <LevelsEditor
              levels={draft.levels}
              settings={settings}
              unit={counting ? RULES[draft.rule!].unit : undefined}
              errors={visible.levels}
              readOnly={readOnly}
              onChange={(levels) => set({ levels })}
            />
            <p className="text-xs opacity-70">{t('membership.membership.extraPoints15GivesA')}</p>
          </Group>
        )}

        {counting && (
          <Group title={t('membership.membership.howMembersMoveDown')}>
            {DOWNGRADES.map((downgrade) => (
              <Choice
                key={downgrade.value}
                name="membership-downgrade"
                label={downgrade.label}
                description={downgrade.description}
                checked={draft.downgrade === downgrade.value}
                disabled={readOnly}
                onSelect={() => set({ downgrade: downgrade.value })}
              />
            ))}
          </Group>
        )}
      </SettingsForm>

      <ReviewDialog
        draft={review}
        settings={settings}
        saving={save.isPending}
        onClose={() => setReview(null)}
        onSave={(input) =>
          save.mutate(input, {
            onSuccess: () => {
              setSavedAt(Date.now());
              setReview(null);
              setNotice('');
              notify.success(
                input.mode === 'OFF'
                  ? t('membership.membership.levelsAreOff')
                  : t('membership.membership.levelsSaved'),
              );
            },
            onError: () => setReview(null),
          })
        }
      />
    </>
  );
}
