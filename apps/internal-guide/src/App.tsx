import { useEffect, useSyncExternalStore } from 'react';
import { List, Moon, Sun } from 'phosphor-react';
import { useTheme } from '@octap/shared/components';
import { CATEGORIES, hrefOf, locate } from './content';
import { headingsOf } from './headings';
import { Markdown } from './Markdown';
import { LanguageToggle } from '@octap/shared/language';
import { t } from '@octap/shared/i18n';

/** The guide's address lives in the hash (`#/developers/<slug>`), so any static host serves it. */
const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};
const currentPath = () => window.location.hash.replace(/^#\/?/, '');

function Sidebar({ activeHref }: { activeHref: string }) {
  return (
    <nav aria-label={t('common.app.guides')} className="flex flex-col gap-6">
      {CATEGORIES.map((category) => (
        <div key={category.id}>
          <p className="text-xs font-semibold tracking-wide uppercase opacity-60">
            {category.title}
          </p>
          <p className="mb-2 text-xs opacity-50">{category.audience}</p>
          <ul className="menu menu-sm w-full p-0">
            {category.pages.map((page) => {
              const href = hrefOf(category, page);
              return (
                <li key={page.slug}>
                  <a href={href} className={href === activeHref ? 'menu-active' : undefined}>
                    {page.title}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default function App() {
  const path = useSyncExternalStore(subscribe, currentPath);
  const { category, page, found } = locate(path.split('#')[0]);
  const activeHref = hrefOf(category, page);
  const headings = headingsOf(page.body);
  const { dark, toggle } = useTheme();

  const title = t('common.app.titleOctapInternalGuide', { title: page.title });
  useEffect(() => {
    document.title = title;
    window.scrollTo({ top: 0 });
  }, [title]);

  return (
    <div className="drawer lg:drawer-open">
      <input id="guide-nav" type="checkbox" className="drawer-toggle" />
      <div className="drawer-content flex min-h-screen flex-col">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-base-300 bg-base-100/90 px-4 py-3 backdrop-blur">
          <label htmlFor="guide-nav" className="btn btn-ghost btn-sm btn-square lg:hidden">
            <List size={20} aria-label={t('common.app.openTheGuideList')} />
          </label>
          <a href="#/" className="flex items-center gap-2">
            <img src="/favicon.svg" className="size-7" alt="" />
            <span className="font-bold">{t('common.app.octapInternalGuide')}</span>
          </a>
          <span className="badge badge-soft badge-primary badge-sm">{category.title}</span>
          <LanguageToggle className="ml-auto" />
          <button
            type="button"
            onClick={toggle}
            className="btn btn-ghost btn-sm btn-square"
            aria-label={dark ? t('common.app.useTheLightTheme') : t('common.app.useTheDarkTheme')}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </header>

        <div className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 py-8 md:px-8 xl:grid-cols-[minmax(0,1fr)_14rem]">
          {/* min-w-0: a grid item is as wide as its widest code block otherwise, wider than a phone. */}
          <main className="min-w-0">
            {!found && (
              <div role="alert" className="alert alert-warning alert-soft mb-6">
                {t('common.app.thatPageDoesntExistHereIs')}
              </div>
            )}
            <p className="text-sm font-medium text-primary">{category.audience}</p>
            <h1 className="mt-1 mb-2 text-3xl font-bold tracking-tight">{page.title}</h1>
            <p className="mb-6 text-lg opacity-70">{page.summary}</p>
            <article>
              <Markdown>{page.body}</Markdown>
            </article>
          </main>

          {headings.length > 0 && (
            <aside className="hidden xl:block">
              <nav aria-label={t('common.app.onThisPage')} className="sticky top-20 text-sm">
                <p className="mb-2 font-semibold">{t('common.app.onThisPage')}</p>
                <ul className="space-y-1.5 border-l border-base-300 pl-3">
                  {headings.map((heading) => (
                    <li key={heading.id}>
                      <a
                        href={`${activeHref}#${heading.id}`}
                        onClick={(event) => {
                          event.preventDefault();
                          document
                            .getElementById(heading.id)
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="opacity-70 hover:text-primary hover:opacity-100"
                      >
                        {heading.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </aside>
          )}
        </div>
      </div>

      <div className="drawer-side z-20">
        <label
          htmlFor="guide-nav"
          aria-label={t('common.app.closeTheGuideList')}
          className="drawer-overlay"
        />
        <div className="min-h-full w-72 border-r border-base-300 bg-base-100 p-5 pt-6">
          <Sidebar activeHref={activeHref} />
        </div>
      </div>
    </div>
  );
}
