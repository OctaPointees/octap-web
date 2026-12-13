// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { DOCS_URL } from '../config';
import { CONTACT_EMAIL } from '../legal/content';
import { t } from '@octap/shared/i18n';
import LanguageSwitch from './LanguageSwitch';

/** `legal`: on the privacy and terms pages, which mustn't read as sample text, the demo note is left out. */
export default function SiteFooter({ legal = false }: { legal?: boolean }) {
  return (
    <footer
      className="pt-16 pb-10"
      style={{ background: 'linear-gradient(180deg,#fff,var(--tint) 100%)' }}
    >
      <div className="max-w-320 mx-auto px-8">
        <div className="grid md:grid-cols-5 gap-10 pb-10 border-b border-purple/10">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 font-head font-extrabold text-lg mb-3">
              <div className="size-8 rounded-xl grad-brand flex items-center justify-center p-1.5">
                <img
                  src="/icons/logo_light.png"
                  alt={t('sections.siteFooter.octapLogo')}
                  className="w-full h-full object-contain brightness-0 invert"
                  decoding="async"
                  loading="lazy"
                />
              </div>
              OctaP
            </div>
            <p className="text-sm leading-relaxed text-muted max-w-xs">
              {t('sections.siteFooter.creditAsAServiceLoyaltyInfrastructure')}
            </p>
            <div className="flex items-center gap-2 mt-4 text-sm text-muted">
              <i className="ri-mail-line text-purple"></i>
              <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-purple">
                {CONTACT_EMAIL}
              </a>
            </div>
          </div>
          <div>
            <h4 className="font-head font-bold text-sm mb-3">{t('sections.siteFooter.product')}</h4>
            <ul className="space-y-2 text-sm text-muted">
              <li>
                <a href="/#features" className="hover:text-purple">
                  {t('sections.siteFooter.features')}
                </a>
              </li>
              <li>
                <a href="/#who" className="hover:text-purple">
                  {t('sections.siteFooter.whoItsFor')}
                </a>
              </li>
              <li>
                <a href="/#how" className="hover:text-purple">
                  {t('sections.siteFooter.howItWorks')}
                </a>
              </li>
              <li>
                <a href="/#compare" className="hover:text-purple">
                  {t('sections.siteFooter.compare')}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-head font-bold text-sm mb-3">
              {t('sections.siteFooter.developers')}
            </h4>
            <ul className="space-y-2 text-sm text-muted">
              <li>
                <a href={DOCS_URL} className="hover:text-purple">
                  {t('sections.siteFooter.sdkDocs')}
                </a>
              </li>
              <li>
                <a href={`${DOCS_URL}/mcp/connect-an-mcp-host/`} className="hover:text-purple">
                  {t('sections.siteFooter.mcpServer')}
                </a>
              </li>
              <li>
                <a href="/#developers" className="hover:text-purple">
                  {t('sections.siteFooter.sandbox')}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-head font-bold text-sm mb-3">{t('sections.siteFooter.company')}</h4>
            <ul className="space-y-2 text-sm text-muted">
              <li>
                <a href="/#partners" className="hover:text-purple">
                  {t('sections.siteFooter.partners')}
                </a>
              </li>
              <li>
                <a href="/#faq" className="hover:text-purple">
                  {t('sections.siteHeader.faq')}
                </a>
              </li>
              <li className="flex items-center gap-1.5">
                <LanguageSwitch />
              </li>
            </ul>
          </div>
        </div>
        <div className="pt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>{t('sections.siteFooter.s2026Octap')}</span>
            <a href="/privacy" className="hover:text-purple">
              {t('legal.page.privacyLink')}
            </a>
            <a href="/terms" className="hover:text-purple">
              {t('legal.page.termsLink')}
            </a>
          </span>
          {!legal && <span>{t('sections.siteFooter.capstoneProjectAllDataOnThis')}</span>}
        </div>
      </div>
    </footer>
  );
}
