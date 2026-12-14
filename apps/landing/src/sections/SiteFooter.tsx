// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { DOCS_URL, MEMBER_URL } from '../config';
import { CONTACT_EMAIL } from '../legal/content';
import { t } from '@octap/shared/i18n';
import LanguageSwitch from './LanguageSwitch';

const f = (key: string) => t(`sections.siteFooter.${key}`);

export default function SiteFooter() {
  const columns: [string, [string, string][]][] = [
    [
      f('product'),
      [
        [f('platform'), '/#platform'],
        [f('console'), '/#console'],
        [f('proof'), '/#proof'],
        [f('faq'), '/#faq'],
      ],
    ],
    [
      f('developers'),
      [
        [f('docs'), DOCS_URL],
        [f('quickstart'), `${DOCS_URL}/get-started/backend-quickstart/`],
        [f('webhooks'), `${DOCS_URL}/guides/receive-webhooks/`],
        [f('mcp'), `${DOCS_URL}/business/use-octap-with-claude/`],
      ],
    ],
    [f('members'), [[f('memberPortal'), MEMBER_URL]]],
  ];
  return (
    <footer className="border-t border-[var(--line)] bg-[#fafafb] pt-16 pb-10">
      <div className="mx-auto max-w-[76rem] px-6 lg:px-8">
        <div className="grid gap-10 border-b border-[var(--line)] pb-10 md:grid-cols-5">
          <div className="md:col-span-2">
            <div className="mb-3 flex items-center gap-2 font-head text-lg font-semibold">
              <div className="flex size-8 items-center justify-center rounded-lg bg-brand p-1.5">
                <img
                  src="/icons/logo_light.png"
                  alt={f('octapLogo')}
                  className="h-full w-full object-contain brightness-0 invert"
                  decoding="async"
                  loading="lazy"
                />
              </div>
              OctaP
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-muted">{f('tagline')}</p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-4 inline-flex items-center gap-2 text-sm text-muted hover:text-purple"
            >
              <i className="ri-mail-line text-purple" aria-hidden="true" />
              {CONTACT_EMAIL}
            </a>
          </div>
          {columns.map(([title, items]) => (
            <div key={title}>
              <h2 className="mb-3 text-sm font-medium">{title}</h2>
              <ul className="space-y-2 text-sm text-muted">
                {items.map(([label, href]) => (
                  <li key={href}>
                    <a href={href} className="hover:text-purple">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-6 text-xs text-muted">
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>{f('copyright')}</span>
            <a href="/privacy" className="hover:text-purple">
              {t('legal.page.privacyLink')}
            </a>
            <a href="/terms" className="hover:text-purple">
              {t('legal.page.termsLink')}
            </a>
          </span>
          <LanguageSwitch />
        </div>
      </div>
    </footer>
  );
}
