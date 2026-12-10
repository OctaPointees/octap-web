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

export const sharedEn = collect(import.meta.glob('./en/*.json', { eager: true }));
export const sharedVi = collect(import.meta.glob('./vi/*.json', { eager: true }));
