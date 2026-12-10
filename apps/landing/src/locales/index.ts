import type { ResourceLanguage } from 'i18next';

/** Every `locales/<language>/<area>.json` as `<area>.<key>`: add an area by adding its two files. */
function collect(files: Record<string, { default: ResourceLanguage }>) {
  return Object.fromEntries(
    Object.entries(files).map(([path, module]) => [
      path.replace(/^.*\/([^/]+)\.json$/, '$1'),
      module.default,
    ]),
  );
}

export const en = collect(import.meta.glob('./en/*.json', { eager: true }));
export const vi = collect(import.meta.glob('./vi/*.json', { eager: true }));
