/**
 * Loaded before the tests (`node --import`): starts translation in English with the platform portal's and
 * the shared strings, read from their JSON files, so code under test reads as it does in the app. A copy of the console's.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

// `@octap/shared` and the app are TypeScript source written for Vite, which finds `./language`
// and `../i18n` without their extensions and reads the `@/` alias. Node doesn't: try `.ts`, then
// `/index.ts`, for relative imports, and map `@/` to `src`.
registerHooks({
  resolve(specifier, context, nextResolve) {
    // The app's `@/` alias (Vite) points at its `src`.
    if (specifier.startsWith('@/')) {
      const base = new URL(`../src/${specifier.slice(2)}`, import.meta.url);
      for (const candidate of [`${base.href}.ts`, `${base.href}/index.ts`, base.href])
        if (existsSync(fileURLToPath(candidate))) return nextResolve(candidate, context);
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !/\.[cm]?[jt]sx?$|\.json$/.test(specifier) &&
      context.parentURL
    ) {
      for (const candidate of [`${specifier}.ts`, `${specifier}/index.ts`]) {
        const url = new URL(candidate, context.parentURL);
        if (existsSync(fileURLToPath(url))) return nextResolve(candidate, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const { startI18n } = await import('@octap/shared/i18n');

function load(dir: URL) {
  return Object.fromEntries(
    readdirSync(dir)
      .filter((file) => file.endsWith('.json'))
      .map((file) => [
        file.replace(/\.json$/, ''),
        JSON.parse(readFileSync(new URL(file, dir), 'utf8')),
      ]),
  );
}

const app = load(new URL('../src/locales/en/', import.meta.url));
const shared = load(new URL('../../../packages/shared/src/i18n/locales/en/', import.meta.url));

startI18n({ en: { app, shared } }, 'en');
