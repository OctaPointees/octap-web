import { t } from '@octap/shared/i18n';

/**
 * A voucher's or campaign's metadata: the store's own labels for its own systems, such as which
 * customers or orders it is meant for. OctaP never reads it, members never see it, and it never goes
 * on-chain. The limits are Core's for a campaign (`CAMPAIGN_METADATA_*`); a voucher takes the same here.
 */
export const METADATA_LIMITS = { keys: 20, keyLength: 40, valueLength: 500 };
const KEY = /^[A-Za-z0-9_.-]{1,40}$/;
/** Core refuses these: a client spreading the labels into an object would set its prototype. */
const RESERVED = ['__proto__', 'constructor', 'prototype'];

/** A voucher's metadata keys the console keeps for itself: how members get it (`useCase`). */
export const VOUCHER_HIDDEN_METADATA = ['useCase'] as const;

/** One row of the editor. `id` keeps React's row identity while its key is being typed. */
export interface MetadataRow {
  id: number;
  key: string;
  value: string;
}

let nextId = 0;
export const newRow = (key = '', value = ''): MetadataRow => ({ id: nextId++, key, value });

/**
 * The editable rows of saved metadata: its string values, less the keys the console keeps for itself
 * (`hidden`, such as a voucher's `useCase`). Anything else is kept by `metadataFrom` as it was.
 */
export function rowsFrom(
  metadata: Record<string, unknown> | null | undefined,
  hidden: readonly string[] = [],
): MetadataRow[] {
  return Object.entries(metadata ?? {})
    .filter(([key, value]) => typeof value === 'string' && !hidden.includes(key))
    .map(([key, value]) => newRow(key, value as string));
}

/**
 * The metadata to save: the rows, over what the editor didn't show (hidden keys and non-string values
 * an API client set), since Core replaces metadata whole. Blank rows are left out.
 */
export function metadataFrom(
  rows: readonly MetadataRow[],
  saved: Record<string, unknown> | null | undefined,
  hidden: readonly string[] = [],
): Record<string, unknown> {
  const kept = Object.fromEntries(
    Object.entries(saved ?? {}).filter(
      ([key, value]) => typeof value !== 'string' || hidden.includes(key),
    ),
  );
  const typed = rows.filter((row) => row.key.trim() || row.value.trim());
  return { ...kept, ...Object.fromEntries(typed.map((row) => [row.key.trim(), row.value])) };
}

/** What is wrong with the rows, or null. */
export function metadataProblem(rows: readonly MetadataRow[]): string | null {
  const typed = rows.filter((row) => row.key.trim() || row.value.trim());
  if (typed.length > METADATA_LIMITS.keys)
    return t('components.metadata.tooManyKeys', { max: METADATA_LIMITS.keys });
  const seen = new Set<string>();
  for (const row of typed) {
    const key = row.key.trim();
    if (RESERVED.includes(key)) return t('components.metadata.reservedKey', { key });
    if (!KEY.test(key))
      return t('components.metadata.badKey', { key: key || '…', max: METADATA_LIMITS.keyLength });
    if (seen.has(key)) return t('components.metadata.sameKeyTwice', { key });
    seen.add(key);
    if (row.value.length > METADATA_LIMITS.valueLength)
      return t('components.metadata.valueTooLong', { key, max: METADATA_LIMITS.valueLength });
  }
  return null;
}

/** Whether two metadata objects hold the same labels, whatever their key order. */
export function sameMetadata(
  a: Record<string, unknown> | null | undefined,
  b: Record<string, unknown> | null | undefined,
): boolean {
  const sorted = (value: Record<string, unknown> | null | undefined) =>
    JSON.stringify(Object.entries(value ?? {}).sort(([x], [y]) => x.localeCompare(y)));
  return sorted(a) === sorted(b);
}
