import { useState } from 'react';
import { Info } from 'phosphor-react';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import {
  DETAIL_FIELDS,
  fieldsToSave,
  MARKETING_FIELDS,
  orderedFields,
  profileFieldHint,
  profileFieldLabel,
  sameFields,
  type SignInProfileField,
} from '../domain/signInProfileFields';
import {
  useSaveSignInProfileFields,
  useSignInProfileFields,
} from '../hooks/useSignInProfileFields';
import { SettingsForm } from './SettingsForms';
import { t } from '@octap/shared/i18n';

/**
 * What the sign-in page asks a new customer for besides name and phone. Core lets the Owner and a
 * Business Developer change it; the customer may leave each one empty.
 */
export function SignInProfileFieldsSection() {
  const fields = useSignInProfileFields();
  if (fields.isPending)
    return <Loader label={t('settings.signInProfileFields.loading')} block className="min-h-32" />;
  if (fields.isError) return <ErrorState error={fields.error} onRetry={() => fields.refetch()} />;
  return <SignInProfileFieldsForm saved={fields.data.fields} />;
}

function SignInProfileFieldsForm({ saved }: { saved: SignInProfileField[] }) {
  const save = useSaveSignInProfileFields();
  const [chosen, setChosen] = useState<SignInProfileField[]>(saved);
  const dirty = !sameFields(chosen, saved);
  const toggle = (field: SignInProfileField, on: boolean) =>
    setChosen((current) =>
      orderedFields(on ? [...current, field] : current.filter((entry) => entry !== field)),
    );

  return (
    <SettingsForm
      dirty={dirty}
      busy={save.isPending}
      savedAt={save.isSuccess ? save.submittedAt : null}
      submitLabel={t('settings.signInProfileFields.save')}
      error={save.error?.message}
      onCancel={() => {
        setChosen(saved);
        save.reset();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(fieldsToSave(chosen, saved));
      }}
    >
      <p className="flex items-start gap-2 text-sm opacity-75">
        <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
        <span>{t('settings.signInProfileFields.intro')}</span>
      </p>
      <FieldGroup
        title={t('settings.signInProfileFields.detailsHeading')}
        fields={DETAIL_FIELDS}
        chosen={chosen}
        disabled={save.isPending}
        onToggle={toggle}
      />
      <FieldGroup
        title={t('settings.signInProfileFields.marketingHeading')}
        note={t('settings.signInProfileFields.marketingNote')}
        fields={MARKETING_FIELDS}
        chosen={chosen}
        disabled={save.isPending}
        onToggle={toggle}
      />
    </SettingsForm>
  );
}

/** One group of switches under a heading: the details, or the marketing channels. */
function FieldGroup({
  title,
  note,
  fields,
  chosen,
  disabled,
  onToggle,
}: {
  title: string;
  note?: string;
  fields: readonly SignInProfileField[];
  chosen: readonly SignInProfileField[];
  disabled: boolean;
  onToggle: (field: SignInProfileField, on: boolean) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-4 border-t border-base-300 pt-4">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden>
        <p className="text-sm font-semibold">{title}</p>
        {note && <p className="mt-0.5 text-xs opacity-60">{note}</p>}
      </div>
      {fields.map((field) => (
        <label key={field} className="flex cursor-pointer items-start justify-between gap-4">
          <span className="flex flex-col gap-1">
            <span className="text-sm font-medium">{profileFieldLabel(field)}</span>
            <span className="text-xs opacity-60">{profileFieldHint(field)}</span>
          </span>
          <input
            type="checkbox"
            className="toggle toggle-primary mt-0.5 shrink-0"
            checked={chosen.includes(field)}
            disabled={disabled}
            onChange={(event) => onToggle(field, event.target.checked)}
          />
        </label>
      ))}
    </fieldset>
  );
}
