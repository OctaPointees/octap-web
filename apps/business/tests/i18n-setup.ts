/**
 * Loaded before the tests (`node --import`): starts translation in English with the console's and
 * the shared strings, read from their JSON files, so code under test reads as it does in the app.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

// `@octap/shared` is TypeScript source written for Vite, which finds `./language` and `../i18n`
// without their extensions. Node doesn't: try `.ts`, then `/index.ts`, for relative imports.
registerHooks({
  resolve(specifier, context, nextResolve) {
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
