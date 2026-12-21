import type { ApiCredentialEnvironment, ConsoleCredential } from '@octap/services';
import type { ConsoleCredential as CoreCredential } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

/** OctaP blocked the key: it is refused until a System Admin unblocks it. */
export type KeyBlock = NonNullable<CoreCredential['blocked']>;

/** A key as the API keys page lists it: with OctaP's block, when there is one. */
export type ApiKey = ConsoleCredential & { blocked: KeyBlock | null };

/** Core's key as the page lists it; an older Core with no block field reads as not blocked. */
export const readApiKey = (key: CoreCredential): ApiKey => ({
  ...key,
  blocked: key.blocked ?? null,
});

/**
 * What to do about a blocked key: an exposed one is replaced (create a new key, then revoke this
 * one); for any other reason only OctaP support can say more.
 */
export const blockedHint = (block: KeyBlock) =>
  block.reasonCode === 'KEY_EXPOSED'
    ? t('api-keys.keys.blockedExposed')
    : t('api-keys.keys.blockedContactSupport');

const DAY_MS = 86_400_000;
/** A key unused for this long is worth a second look. */
export const STALE_KEY_DAYS = 30;

export const isActiveKey = (key: ConsoleCredential) => key.status.toLowerCase() === 'active';

/** Never used, or not used for a while. */
export const isStaleKey = (key: ConsoleCredential, now = Date.now()) =>
  !key.lastUsedAt || now - Date.parse(key.lastUsedAt) > STALE_KEY_DAYS * DAY_MS;

export const hasWriteAccess = (key: ConsoleCredential) => key.scopes.includes('write');

/** A sandbox key works against a separate test ledger and can't change anything real. */
export const isSandboxKey = (key: ConsoleCredential) => key.environment === 'SANDBOX';

export const accessLabel = (key: ConsoleCredential) =>
  hasWriteAccess(key) ? t('api-keys.keys.readAndWrite') : t('api-keys.keys.readOnly');

/**
 * Core lets the Owner manage every key, and a Developer sandbox keys and live keys limited to read
 * access.
 */
export const canManageKey = (key: ConsoleCredential, owner: boolean) =>
  owner || isSandboxKey(key) || key.scopes.every((scope) => scope === 'read');

export type KeyScope = 'read' | 'write';

/** Where the merchant's server sends earns and balance checks. */
export const API_BASE_URL = 'https://api.octap.biz';

/**
 * The key a new key form starts at: one that can earn points. The Owner gets a live write key; anyone
 * else gets a sandbox write key when the plan has sandbox, since Core keeps live write keys for the
 * Owner, and a live read key otherwise.
 */
export function defaultKeyChoice(
  owner: boolean,
  sandboxIncluded: boolean,
): { environment: ApiCredentialEnvironment; scope: KeyScope } {
  if (owner) return { environment: 'LIVE', scope: 'write' };
  if (sandboxIncluded) return { environment: 'SANDBOX', scope: 'write' };
  return { environment: 'LIVE', scope: 'read' };
}
