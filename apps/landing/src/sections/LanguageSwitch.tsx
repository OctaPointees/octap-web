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
      className="inline-flex items-center rounded-full border border-purple/15 bg-white p-0.5 text-xs font-bold"
    >
      {CHOICES.map((choice) => (
        <button
          key={choice.value}
          type="button"
          lang={choice.value}
          aria-pressed={language === choice.value}
          onClick={() => setLanguage(choice.value)}
          className={
            language === choice.value
              ? 'rounded-full bg-purple px-2.5 py-1 text-white'
              : 'rounded-full px-2.5 py-1 text-muted hover:text-purple'
          }
        >
          {choice.short}
        </button>
      ))}
    </div>
  );
}
