import { useState } from 'react';
import { Info } from 'phosphor-react';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import {
  orderedFields,
  profileFieldHint,
  profileFieldLabel,
  sameFields,
  SIGN_IN_PROFILE_FIELDS,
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
        save.mutate(orderedFields(chosen));
      }}
    >
      <p className="flex items-start gap-2 text-sm opacity-75">
        <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
        <span>{t('settings.signInProfileFields.intro')}</span>
      </p>
      {SIGN_IN_PROFILE_FIELDS.map((field) => (
        <label key={field} className="flex cursor-pointer items-start justify-between gap-4">
          <span className="flex flex-col gap-1">
            <span className="text-sm font-medium">{profileFieldLabel(field)}</span>
            <span className="text-xs opacity-60">{profileFieldHint(field)}</span>
          </span>
          <input
            type="checkbox"
            className="toggle toggle-primary mt-0.5 shrink-0"
            checked={chosen.includes(field)}
            disabled={save.isPending}
            onChange={(event) => toggle(field, event.target.checked)}
          />
        </label>
      ))}
    </SettingsForm>
  );
}
