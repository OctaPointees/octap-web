// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { useState } from 'react';
import { BUSINESS_URL, DOCS_URL } from '../config';
import LanguageSwitch from './LanguageSwitch';
import { t } from '@octap/shared/i18n';

/** `/#…` rather than `#…`, so the same header works on the privacy and terms pages. */
const links = () => [
  [t('sections.siteHeader.howItWorks'), '/#how'],
  [t('sections.siteHeader.platform'), '/#platform'],
  [t('sections.siteHeader.developers'), '/#developers'],
  [t('sections.siteHeader.console'), '/#console'],
  [t('sections.siteHeader.proof'), '/#proof'],
  [t('sections.siteHeader.plans'), '/plans'],
  [t('sections.siteHeader.docs'), DOCS_URL],
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[76rem] items-center justify-between gap-4 px-6 lg:px-8">
        <a
          href="/"
          aria-label={t('sections.siteHeader.octapHome')}
          className="flex items-center gap-2.5"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand p-1.5">
            <img
              src="/icons/logo_light.png"
              alt=""
              className="size-full object-contain brightness-0 invert"
            />
          </span>
          <span className="font-head text-lg font-semibold tracking-tight">OctaP</span>
        </a>
        <nav
          aria-label={t('sections.siteHeader.mainNavigation')}
          className="hidden items-center gap-7 text-sm text-[var(--muted)] lg:flex"
        >
          {links().map(([label, href]) => (
            <a key={href} href={href} className="transition-colors hover:text-[var(--ink)]">
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-4">
          <span className="hidden sm:block">
            <LanguageSwitch />
          </span>
          <a
            href={BUSINESS_URL}
            className="hidden text-sm text-[var(--muted)] hover:text-[var(--ink)] sm:block"
          >
            {t('sections.siteHeader.signIn')}
          </a>
          <a href={BUSINESS_URL} className="btn btn-primary h-9 whitespace-nowrap px-4 text-sm">
            {t('sections.siteHeader.getStarted')}
          </a>
          <button
            type="button"
            aria-label={
              open
                ? t('sections.siteHeader.closeNavigation')
                : t('sections.siteHeader.openNavigation')
            }
            aria-expanded={open}
            aria-controls="mobile-navigation"
            onClick={() => setOpen(!open)}
            className="flex size-10 items-center justify-center rounded-field border border-line lg:hidden"
          >
            <i className={open ? 'ri-close-line' : 'ri-menu-line'} aria-hidden="true" />
          </button>
        </div>
      </div>
      {open && (
        <nav
          id="mobile-navigation"
          aria-label={t('sections.siteHeader.mobileNavigation')}
          className="grid gap-1 border-t border-line bg-surface p-4 lg:hidden"
        >
          {links().map(([label, href]) => (
            <a
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="rounded-field px-4 py-3 text-sm font-medium hover:bg-tint hover:text-brand"
            >
              {label}
            </a>
          ))}
          <a href={BUSINESS_URL} className="px-4 py-3 text-sm font-semibold text-brand">
            {t('sections.siteHeader.signIn')}
          </a>
        </nav>
      )}
    </header>
  );
}
