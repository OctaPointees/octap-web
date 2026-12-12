import type { ResourceLanguage } from 'i18next';

/**
 * Every `locales/<language>/<area>.json`, as one resource per language: `<area>.<key>`. Vite reads
 * the folder at build time, so adding an area is adding its two files.
 */
function collect(files: Record<string, { default: ResourceLanguage }>) {
  return Object.fromEntries(
    Object.entries(files).map(([path, module]) => [
      path.replace(/^.*\/([^/]+)\.json$/, '$1'),
      module.default,
    ]),
  );
}

export const sharedEn = collect(
  (() => {
    // Vite inlines the files; elsewhere (node --test) there is no glob, and the tests load English.
    try {
      return import.meta.glob('./en/*.json', { eager: true });
    } catch {
      return {};
    }
  })() as Record<string, { default: ResourceLanguage }>,
);
export const sharedVi = collect(
  (() => {
    // Vite inlines the files; elsewhere (node --test) there is no glob, and the tests load English.
    try {
      return import.meta.glob('./vi/*.json', { eager: true });
    } catch {
      return {};
    }
  })() as Record<string, { default: ResourceLanguage }>,
);
