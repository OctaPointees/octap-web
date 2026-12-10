import { Fragment, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../utils';
import { currentLanguage, onLanguageChange, setLanguage, type Language } from '../i18n/language';

/** The page's language, kept in step with the user's choice (here or in another tab). */
export function useLanguage() {
  const language = useSyncExternalStore(onLanguageChange, currentLanguage);
  return { language, setLanguage };
}

/**
 * Draws its children again when the language changes, so text made outside `t()` (dates, numbers,
 * labels built from data) follows too. Without a reload: a console session kept in memory survives.
 */
export function LanguageBoundary({ children }: { children: ReactNode }) {
  const { language } = useLanguage();
  return <Fragment key={language}>{children}</Fragment>;
}

const CHOICES: Array<{ value: Exclude<Language, 'pseudo'>; short: string }> = [
  { value: 'en', short: 'EN' },
  { value: 'vi', short: 'VI' },
];

/** EN | VI in the top bar. The language each one reads in is its own, so anyone can find theirs. */
export function LanguageToggle({ className }: { className?: string }) {
  const { language, setLanguage: pick } = useLanguage();
  const { t } = useTranslation('shared');
  return (
    <div role="group" aria-label={t('language.label')} className={cn('join', className)}>
      {CHOICES.map((choice) => (
        <button
          key={choice.value}
          type="button"
          lang={choice.value}
          aria-pressed={language === choice.value}
          title={choice.value === 'vi' ? 'Tiếng Việt' : 'English'}
          onClick={() => pick(choice.value)}
          className={cn(
            'btn btn-ghost btn-xs join-item px-2 font-semibold',
            language === choice.value ? 'btn-active' : 'opacity-60',
          )}
        >
          {choice.short}
        </button>
      ))}
    </div>
  );
}
