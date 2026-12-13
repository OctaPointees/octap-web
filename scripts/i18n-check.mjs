#!/usr/bin/env node
/**
 * Checks the translations of every app and of `@octap/shared`:
 *
 * 1. English and Vietnamese have the same keys, and no value is empty.
 * 2. A translation keeps the English string's placeholders (`{{count}}`) and tags (`<1>…</1>`).
 * 3. Every key the code asks for (`t('vouchers.title')`, `i18nKey="…"`) exists in English, and every
 *    English key is used by the code (or sits under a prefix the code builds at run time).
 *
 * Exit code 1 lists every problem. `--untranslated` also lists Vietnamese values left identical to
 * English (often fine for names such as "OctaP" or "API key", worth a look otherwise).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath, not .pathname: on Windows .pathname is `/E:/…` and keeps spaces as %20.
const root = fileURLToPath(new URL('..', import.meta.url));
const problems = [];
// i18next plural keys: `items_one`, `items_other` answer `t('items', { count })`.
const PLURAL = /_(zero|one|two|few|many|other)$/;
const showUntranslated = process.argv.includes('--untranslated');

/** Each place with `locales/en` and `locales/vi`, with its namespace and the code that uses it. */
const targets = [
  {
    name: 'shared',
    locales: 'packages/shared/src/i18n/locales',
    code: ['packages/shared/src'],
    ns: 'shared',
  },
  ...readdirSync(join(root, 'apps'))
    .filter((app) => {
      try {
        return statSync(join(root, 'apps', app, 'src/locales/en')).isDirectory();
      } catch {
        return false;
      }
    })
    .map((app) => ({
      name: app,
      locales: `apps/${app}/src/locales`,
      code: [`apps/${app}/src`],
      ns: 'app',
    })),
];

function load(dir) {
  const out = {};
  for (const file of readdirSync(join(root, dir)).filter((f) => f.endsWith('.json'))) {
    const area = file.replace(/\.json$/, '');
    try {
      out[area] = JSON.parse(readFileSync(join(root, dir, file), 'utf8'));
    } catch (error) {
      problems.push(`${dir}/${file}: not valid JSON (${error.message})`);
    }
  }
  return out;
}

function flatten(value, prefix = '', out = new Map()) {
  if (value && typeof value === 'object' && !Array.isArray(value))
    for (const [key, child] of Object.entries(value))
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
  else out.set(prefix, value);
  return out;
}

const tokens = (text) =>
  [...String(text).matchAll(/\{\{\s*[\w.-]+\s*(?:,[^}]*)?\}\}|<\/?\d+\/?>|<\/?[a-z]+\/?>/g)]
    .map((m) => m[0].replace(/\s+/g, ''))
    .sort()
    .join(' ');

function files(dir, out = []) {
  for (const entry of readdirSync(join(root, dir))) {
    const path = join(dir, entry);
    if (entry === 'node_modules' || entry === 'locales') continue;
    if (statSync(join(root, path)).isDirectory()) files(path, out);
    else if (/\.(ts|tsx)$/.test(entry) && !/\.d\.ts$/.test(entry)) out.push(path);
  }
  return out;
}

const untranslated = [];
let totalKeys = 0;
const sharedKeys = new Set(
  [...flatten(load('packages/shared/src/i18n/locales/en')).keys()].map((key) =>
    key.replace(PLURAL, ''),
  ),
);

for (const target of targets) {
  const en = flatten(load(`${target.locales}/en`));
  const vi = flatten(load(`${target.locales}/vi`));
  totalKeys += en.size;
  for (const [key, value] of en) {
    if (!vi.has(key)) problems.push(`${target.name}: "${key}" has no Vietnamese`);
    else {
      const translated = vi.get(key);
      if (typeof translated !== 'string' || translated.trim() === '')
        problems.push(`${target.name}: "${key}" is empty in Vietnamese`);
      else if (tokens(value) !== tokens(translated))
        problems.push(
          `${target.name}: "${key}" placeholders differ: en [${tokens(value)}] vi [${tokens(translated)}]`,
        );
      else if (translated === value && /[a-z]{3}/.test(value))
        untranslated.push(`${target.name}: ${key} = ${value}`);
    }
    if (typeof value !== 'string' || value.trim() === '')
      problems.push(`${target.name}: "${key}" is empty in English`);
    // i18next reads `{{x}}` only: `{{{{x}}}}` (an escape gone twice) shows on screen as it is.
    for (const [language, text] of [
      ['en', value],
      ['vi', vi.get(key)],
    ])
      if (typeof text === 'string' && /\{{3,}|\}{3,}/.test(text))
        problems.push(`${target.name}: "${key}" has a broken placeholder in ${language}: ${text}`);
  }
  for (const key of vi.keys())
    if (!en.has(key)) problems.push(`${target.name}: "${key}" is only in Vietnamese`);

  // Keys the code asks for, written as plain strings. App code may also use the shared strings.
  const known = new Set([...en.keys()].map((key) => key.replace(PLURAL, '')));
  const used = new Set();
  const prefixes = [];
  const sources = (
    target.ns === 'shared' ? target.code : [...target.code, 'packages/shared/src']
  ).flatMap((dir) => files(dir));
  for (const file of sources) {
    const source = readFileSync(join(root, file), 'utf8');
    for (const match of source.matchAll(
      /'([a-zA-Z][\w-]*(?:\.[\w-]+)+)'|"([a-zA-Z][\w-]*(?:\.[\w-]+)+)"/g,
    ))
      used.add(match[1] ?? match[2]);
    // A key built at run time keeps every key that starts like it: t(`area.file.${kind}`), and also
    // t(`area.file.sentence${platform ? 'Platform' : ''}`) for a variant of one sentence.
    for (const match of source.matchAll(/`([a-zA-Z][\w-]*\.[\w.-]*)\$\{/g)) prefixes.push(match[1]);
  }
  for (const key of en.keys()) {
    const bare = key.replace(PLURAL, '');
    if (!used.has(bare) && !prefixes.some((prefix) => bare.startsWith(prefix)))
      problems.push(`${target.name}: "${key}" is not used by the code`);
  }
  for (const file of target.code.flatMap((dir) => files(dir))) {
    const source = readFileSync(join(root, file), 'utf8');
    for (const match of source.matchAll(
      /\bt\(\s*'([a-zA-Z][\w.-]*)'|i18nKey="([a-zA-Z][\w.-]*)"/g,
    )) {
      const key = match[1] ?? match[2];
      if (known.has(key) || (target.ns === 'app' && sharedKeys.has(key))) continue;
      problems.push(`${relative(root, join(root, file))}: t('${key}') has no English string`);
    }
  }
}

console.log(`i18n: ${targets.length} places, ${totalKeys} English strings`);
if (showUntranslated && untranslated.length) {
  console.log(`\n${untranslated.length} Vietnamese values identical to English:`);
  for (const line of untranslated) console.log(`  ${line}`);
}
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(
  'i18n: every key has both languages, the same placeholders, and every key in the code exists.',
);
