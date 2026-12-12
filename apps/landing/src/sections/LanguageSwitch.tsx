// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { useLanguage } from '@octap/shared/language';
import { t } from '@octap/shared/i18n';

const CHOICES = [
  { value: 'en', short: 'EN' },
  { value: 'vi', short: 'VI' },
] as const;

/** EN | VI for the landing page, drawn with its own colours (it has no daisyUI, unlike the apps). */
export default function LanguageSwitch() {
  const { language, setLanguage } = useLanguage();
  return (
    <div
      role="group"
      aria-label={t('shared:language.label')}
      className="inline-flex items-center gap-1 rounded-full border border-purple/15 bg-white p-0.5 text-xs font-bold shadow-xs"
    >
      <i className="ri-global-line ml-1.5 text-sm text-muted" aria-hidden></i>
      {CHOICES.map((choice) => (
        <button
          key={choice.value}
          type="button"
          lang={choice.value}
          aria-pressed={language === choice.value}
          title={choice.value === 'vi' ? 'Tiếng Việt' : 'English'}
          onClick={() => setLanguage(choice.value)}
          className={
            language === choice.value
              ? 'min-w-8 cursor-pointer rounded-full bg-purple px-2 py-1 tracking-wide text-white shadow-sm transition-colors'
              : 'min-w-8 cursor-pointer rounded-full px-2 py-1 tracking-wide text-muted transition-colors hover:bg-purple/8 hover:text-purple'
          }
        >
          {choice.short}
        </button>
      ))}
    </div>
  );
}
