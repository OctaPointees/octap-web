import { useState } from 'react';
import { Info, X } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { CopyButton, FormField, TextInput } from '@/components/shared/Controls';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import {
  applyChanges,
  MAX_SIGN_IN_ORIGINS,
  NO_CHANGES,
  originToAdd,
  withAdded,
  withRemoved,
} from '../domain/signInOrigins';
import { useSaveSignInOrigins, useSignInOrigins } from '../hooks/useSignInOrigins';
import { SettingsForm } from './SettingsForms';
import { t } from '@octap/shared/i18n';

/** The sites customers can sign in from. Core lets the Owner and a Business Developer change them. */
export function SignInOriginsSection() {
  const origins = useSignInOrigins();
  if (origins.isPending)
    return (
      <Loader
        label={t('settings.signInOriginsForm.loadingSignInOrigins')}
        block
        className="min-h-48"
      />
    );
  if (origins.isError)
    return <ErrorState error={origins.error} onRetry={() => origins.refetch()} />;
  return <SignInOriginsForm saved={origins.data.origins} />;
}

function SignInOriginsForm({ saved }: { saved: string[] }) {
  const save = useSaveSignInOrigins();
  const [changes, setChanges] = useState(NO_CHANGES);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const origins = applyChanges(saved, changes);
  const dirty = changes.added.length > 0 || changes.removed.length > 0 || text.trim() !== '';

  /** The changes with the typed site added, or null, with its error shown, when it can't be. */
  const addTyped = () => {
    const parsed = originToAdd(text, origins);
    if (parsed.error !== null) {
      setError(parsed.error);
      return null;
    }
    const next = withAdded(changes, parsed.origin);
    setChanges(next);
    setText('');
    setError('');
    return next;
  };
  const reset = () => {
    setChanges(NO_CHANGES);
    setText('');
    setError('');
  };

  return (
    <SettingsForm
      dirty={dirty}
      busy={save.isPending}
      savedAt={save.isSuccess ? save.submittedAt : null}
      submitLabel={t('settings.signInOriginsForm.save')}
      error={save.error?.message}
      onCancel={() => {
        reset();
        save.reset();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        // A site typed but not added yet is part of what is saved. If it can't be, nothing is sent.
        const next = text.trim() ? addTyped() : changes;
        if (next) save.mutate(next, { onSuccess: reset });
      }}
    >
      <p className="flex items-start gap-2 text-sm opacity-75">
        <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
        <span>{t('settings.signInOriginsForm.customersCanOnlySignInFrom')}</span>
      </p>
      {/* Core shows the first website (never a local one) as the store's link in the member portal. */}
      <p className="text-sm opacity-65">{t('settings.signInOriginsForm.firstSiteInPortal')}</p>
      {origins.length === 0 ? (
        <p className="rounded-field border border-dashed border-base-300 px-4 py-6 text-center text-sm opacity-70">
          {t('settings.signInOriginsForm.noSitesYetSoCustomersCant')}
        </p>
      ) : (
        <ul
          aria-label={t('settings.signInOriginsForm.signInOrigins')}
          className="divide-y divide-base-300 rounded-field border border-base-300"
        >
          {origins.map((origin) => (
            <li key={origin} className="flex items-center gap-2 py-1.5 pr-2 pl-4">
              <code className="min-w-0 truncate font-mono text-sm">{origin}</code>
              {!saved.includes(origin) && (
                <span className="badge badge-soft badge-info badge-sm shrink-0">
                  {t('settings.signInOriginsForm.notSaved')}
                </span>
              )}
              <span className="ml-auto flex shrink-0 items-center">
                <CopyButton value={origin} />
                <Button
                  className="btn-square btn-ghost btn-xs min-w-0"
                  aria-label={t('settings.signInOriginsForm.removeOrigin', {
                    origin: origin,
                  })}
                  disabled={save.isPending}
                  onClick={() => {
                    setChanges(withRemoved(changes, origin));
                    setError('');
                  }}
                >
                  <X size={14} aria-hidden />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <FormField
        label={t('settings.signInOriginsForm.addASite')}
        error={error}
        hint={t('settings.signInOriginsForm.hint', {
          used: origins.length,
          max: MAX_SIGN_IN_ORIGINS,
        })}
      >
        <div className="flex gap-2">
          <TextInput
            value={text}
            invalid={!!error}
            disabled={save.isPending}
            placeholder="https://shop.example"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              setText(event.target.value);
              setError('');
            }}
            onKeyDown={(event) => {
              // Enter adds the site. With nothing typed, it saves the form as usual.
              if (event.key !== 'Enter' || !text.trim()) return;
              event.preventDefault();
              addTyped();
            }}
          />
          <Button className="shrink-0" disabled={save.isPending} onClick={addTyped}>
            {t('settings.signInOriginsForm.add')}
          </Button>
        </div>
      </FormField>
      {changes.removed.length > 0 && (
        <p role="status" className="text-sm text-warning">
          {t('settings.signInOriginsForm.onceYouSaveCustomersCanNo', {
            value: changes.removed.join(', '),
          })}
        </p>
      )}
    </SettingsForm>
  );
}
