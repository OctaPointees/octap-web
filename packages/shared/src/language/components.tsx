import { cloneElement, isValidElement, useSyncExternalStore, type ReactNode } from 'react';
import { Globe } from 'phosphor-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../utils';
import { currentLanguage, onLanguageChange, setLanguage, type Language } from '../i18n/language';

/** The page's language, kept in step with the user's choice (here or in another tab). */
export function useLanguage() {
  const language = useSyncExternalStore(onLanguageChange, currentLanguage);
  return { language, setLanguage };
}

/**
 * Renders `children` again when the language changes, without remounting it: half-filled forms,
 * open dialogs, wizard steps, filters and scroll stay as they were. Most text comes from the plain
 * `t()` (in components, column definitions, label getters), which follows because everything below
 * renders again.
 *
 * React skips a child whose element and props haven't changed, so `Redraw` hands its child a copy
 * of its props. Two things still need help: an element made once at module scope (a route in
 * `createBrowserRouter`) needs its own `Redraw`, and a `useMemo` that builds text must list the `t`
 * from `useTranslation()` in its dependencies. In an app built with the React Compiler (landing), a
 * file whose text comes from the plain `t()` opts out with `'use no memo'`, or the compiler would
 * cache that text in the old language.
 */
export function Redraw({ children }: { children: ReactNode }) {
  // An app built with the React Compiler would cache the copy below and skip the redraw.
  'use no memo';
  useLanguage();
  return isValidElement(children) ? cloneElement(children) : children;
}

/** The whole app, drawn again in place when the language changes. See `Redraw`. */
export const LanguageBoundary = Redraw;

const CHOICES: Array<{ value: Exclude<Language, 'pseudo'>; short: string }> = [
  { value: 'en', short: 'EN' },
  { value: 'vi', short: 'VI' },
];

/**
 * EN | VI in the top bar: a small rounded switch with a globe, the chosen language filled in the
 * brand colour. Each name reads in its own language, so anyone can find theirs.
 */
export function LanguageToggle({ className }: { className?: string }) {
  const { language, setLanguage: pick } = useLanguage();
  const { t } = useTranslation('shared');
  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border border-base-content/15 bg-base-100 p-0.5 text-xs shadow-xs',
        className,
      )}
    >
      <Globe size={14} weight="bold" className="ml-1.5 opacity-50" aria-hidden />
      {CHOICES.map((choice) => {
        const active = language === choice.value;
        return (
          <button
            key={choice.value}
            type="button"
            lang={choice.value}
            aria-pressed={active}
            title={choice.value === 'vi' ? 'Tiếng Việt' : 'English'}
            onClick={() => pick(choice.value)}
            className={cn(
              'h-full min-w-8 cursor-pointer rounded-full px-2 py-0.5 font-semibold tracking-wide transition-colors duration-150',
              active
                ? 'bg-primary text-primary-content shadow-sm'
                : 'text-base-content/60 hover:bg-base-content/8 hover:text-base-content',
            )}
          >
            {choice.short}
          </button>
        );
      })}
    </div>
  );
}
