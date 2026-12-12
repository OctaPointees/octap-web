import i18next, { type Resource, type ResourceLanguage } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { sharedEn, sharedVi } from './locales';
import { pseudo } from './pseudo';

/**
 * The languages the web apps speak. `pseudo` is for checking only: English with every translated
 * string marked (`⟦Śéttîñĝś⟧`), so text that never went through `t()` stands out as plain English.
 */
export type Language = 'en' | 'vi' | 'pseudo';

/** Where the choice is kept, shared by every app and every tab of the same origin. */
const STORAGE_KEY = 'octap.language';

const isLanguage = (value: unknown): value is Language =>
  value === 'en' || value === 'vi' || value === 'pseudo';

function stored(): Language | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

/** The language to start in: the one the user picked, else Vietnamese when the browser asks for it. */
export function initialLanguage(): Language {
  const fromUrl = new URLSearchParams(window.location.search).get('lang');
  if (isLanguage(fromUrl)) return fromUrl;
  const picked = stored();
  if (picked) return picked;
  const wanted = navigator.languages?.length ? navigator.languages : [navigator.language];
  return wanted.some((tag) => tag?.toLowerCase().startsWith('vi')) ? 'vi' : 'en';
}

/** The `<html lang>` for a language (pseudo is English underneath). */
const htmlLang = (language: Language) => (language === 'vi' ? 'vi' : 'en');

/** The shared i18next instance. Every app and `@octap/shared` translate through it. */
export const i18n = i18next.createInstance();

/**
 * Starts translation with the app's strings (namespace `app`) and the shared ones (namespace
 * `shared`). Call it once in the app's `main.tsx`, before the first render: resources are bundled,
 * so it is ready at once.
 */
export function initI18n(app: { en: ResourceLanguage; vi: ResourceLanguage }) {
  const language = initialLanguage();
  startI18n(
    {
      en: { app: app.en, shared: sharedEn },
      vi: { app: app.vi, shared: sharedVi },
    },
    language,
  );
  document.documentElement.lang = htmlLang(language);
  return i18n;
}

/** Starts the instance with these resources, without the page: for `initI18n`, and for tests. */
export function startI18n(resources: Resource, language: Language = 'en') {
  i18n
    .use(initReactI18next)
    .use(pseudo)
    .init({
      resources,
      lng: language,
      fallbackLng: { pseudo: ['en'], vi: ['en'], default: ['en'] },
      supportedLngs: ['en', 'vi', 'pseudo'],
      ns: ['app', 'shared'],
      defaultNS: 'app',
      fallbackNS: 'shared',
      interpolation: { escapeValue: false },
      postProcess: ['pseudo'],
      returnNull: false,
      initAsync: false,
    });
  return i18n;
}

/** The language the page is in now. */
export const currentLanguage = (): Language => {
  const language = i18n.language;
  return isLanguage(language) ? language : 'en';
};

/** Switches the language, saves the choice and tells the page. */
export function setLanguage(language: Language) {
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Storage blocked: the choice lasts until the page is closed.
  }
  document.documentElement.lang = htmlLang(language);
  void i18n.changeLanguage(language);
}

/** Calls `listener` when the language changes, here or in another tab. */
export function onLanguageChange(listener: () => void) {
  i18n.on('languageChanged', listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY && isLanguage(event.newValue) && event.newValue !== i18n.language)
      setLanguage(event.newValue);
  };
  window.addEventListener('storage', onStorage);
  return () => {
    i18n.off('languageChanged', listener);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Translates a key, anywhere: in a component, a column definition, a toast or a plain function. Call
 * it while rendering or handling an event, never at module scope (that would freeze the language the
 * module loaded in). `LanguageBoundary` renders the page again, in place, when the language changes.
 */
export const t: typeof i18n.t = ((...args: Parameters<typeof i18n.t>) =>
  i18n.t(...args)) as typeof i18n.t;
