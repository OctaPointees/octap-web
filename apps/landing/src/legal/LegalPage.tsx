// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { fmt, t } from '@octap/shared/i18n';
import LanguageSwitch from '../sections/LanguageSwitch';
import SiteFooter from '../sections/SiteFooter';
import { CONTACT_EMAIL, LEGAL_SECTIONS, LEGAL_UPDATED, type LegalPageId } from './content';

const range = (count = 0) => Array.from({ length: count }, (_, index) => index + 1);

/** The privacy policy or the terms of service, with a small header: the landing's anchors don't apply here. */
export default function LegalPage({ page }: { page: LegalPageId }) {
  return (
    <div className="font-body antialiased bg-ground text-ink">
      <a href="#main-content" className="skip-link">
        {t('common.app.skipToContent')}
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur-xl">
        <div className="mx-auto flex min-h-18 max-w-320 items-center justify-between gap-4 px-4 sm:px-8">
          <a href="/" aria-label={t('legal.page.home')} className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-field bg-brand p-1.75">
              <img
                src="/icons/logo_light.png"
                alt=""
                className="size-full object-contain brightness-0 invert"
              />
            </span>
            <span className="font-head text-xl font-bold tracking-tight">OctaP</span>
          </a>
          <LanguageSwitch />
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-6 py-14 sm:px-8">
        <a href="/" className="text-sm font-medium text-muted hover:text-brand">
          <i className="ri-arrow-left-line mr-1" aria-hidden="true" />
          {t('legal.page.backToHome')}
        </a>
        <h1 className="mt-6 font-head text-4xl font-bold tracking-tight">
          {t(`legal.${page}.title`)}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {t('legal.page.updated', { date: fmt.date(LEGAL_UPDATED) })}
        </p>

        {LEGAL_SECTIONS[page].map((section) => {
          const key = `legal.${page}.${section.id}`;
          return (
            <section key={section.id} aria-labelledby={`${page}-${section.id}`} className="mt-10">
              <h2 id={`${page}-${section.id}`} className="font-head text-xl font-bold">
                {t(`${key}.title`)}
              </h2>
              {range(section.paragraphs).map((n) => (
                <p key={`p${n}`} className="mt-3 leading-relaxed text-ink/85">
                  {t(`${key}.p${n}`)}
                </p>
              ))}
              {section.items ? (
                <ul className="mt-3 list-disc space-y-2 pl-6 leading-relaxed text-ink/85">
                  {range(section.items).map((n) => (
                    <li key={`li${n}`}>{t(`${key}.li${n}`)}</li>
                  ))}
                </ul>
              ) : null}
              {range(section.after).map((n) => (
                <p key={`a${n}`} className="mt-3 leading-relaxed text-ink/85">
                  {t(`${key}.a${n}`)}
                </p>
              ))}
            </section>
          );
        })}

        <p className="mt-12 rounded-box border border-line bg-surface p-5 text-sm">
          {t('legal.page.contact')}{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-brand hover:underline">
            {CONTACT_EMAIL}
          </a>
        </p>
      </main>
      <SiteFooter legal />
    </div>
  );
}
