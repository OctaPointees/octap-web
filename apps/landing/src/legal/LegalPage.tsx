// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { fmt, t } from '@octap/shared/i18n';
import SiteFooter from '../sections/SiteFooter';
import SiteHeader from '../sections/SiteHeader';
import { CONTACT_EMAIL, LEGAL_SECTIONS, LEGAL_UPDATED, type LegalPageId } from './content';

const range = (count = 0) => Array.from({ length: count }, (_, index) => index + 1);

/** The privacy policy or the terms of service: the site's header and footer, with a contents list beside the text. */
export default function LegalPage({ page }: { page: LegalPageId }) {
  const other: LegalPageId = page === 'privacy' ? 'terms' : 'privacy';
  return (
    <div className="font-body antialiased bg-ground text-ink">
      <a href="#main-content" className="skip-link">
        {t('common.app.skipToContent')}
      </a>
      <SiteHeader />

      <div
        className="border-b border-line"
        style={{ background: 'linear-gradient(180deg, #FDF1F8 0%, #FAFAFA 100%)' }}
      >
        <div className="max-w-320 mx-auto px-8 py-14">
          <h1 className="font-head text-4xl font-extrabold tracking-tight sm:text-5xl">
            {t(`legal.${page}.title`)}
          </h1>
          <p className="mt-3 text-sm text-muted">
            {t('legal.page.updated', { date: fmt.date(LEGAL_UPDATED) })}
          </p>
        </div>
      </div>

      <div className="max-w-320 mx-auto grid gap-12 px-8 py-14 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <nav aria-label={t(`legal.${page}.title`)} className="sticky top-28 text-sm">
            <ol className="space-y-2.5 border-l border-line">
              {LEGAL_SECTIONS[page].map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${page}-${section.id}`}
                    className="-ml-px block border-l-2 border-transparent pl-4 text-muted hover:border-purple hover:text-purple"
                  >
                    {t(`legal.${page}.${section.id}.title`)}
                  </a>
                </li>
              ))}
            </ol>
            <a
              href={`/${other}`}
              className="mt-8 inline-flex items-center gap-1.5 font-semibold text-purple hover:underline"
            >
              {t(`legal.${other}.title`)}
              <i className="ri-arrow-right-line" aria-hidden="true" />
            </a>
          </nav>
        </aside>

        <main id="main-content" tabIndex={-1} className="max-w-3xl">
          {LEGAL_SECTIONS[page].map((section, index) => {
            const key = `legal.${page}.${section.id}`;
            return (
              <section
                key={section.id}
                id={`${page}-${section.id}`}
                aria-labelledby={`${page}-${section.id}-title`}
                className={index === 0 ? '' : 'mt-12'}
              >
                <h2 id={`${page}-${section.id}-title`} className="font-head text-xl font-bold">
                  {t(`${key}.title`)}
                </h2>
                {range(section.paragraphs).map((n) => (
                  <p key={`p${n}`} className="mt-3 leading-relaxed text-ink/85">
                    {t(`${key}.p${n}`)}
                  </p>
                ))}
                {section.items ? (
                  <ul className="mt-3 list-disc space-y-2 pl-6 leading-relaxed text-ink/85 marker:text-purple">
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

          <p className="mt-14 rounded-box border border-line bg-surface p-5 text-sm">
            {t('legal.page.contact')}{' '}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="font-semibold text-brand hover:underline"
            >
              {CONTACT_EMAIL}
            </a>
          </p>
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
