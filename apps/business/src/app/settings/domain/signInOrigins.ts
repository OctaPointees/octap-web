/** Core's limits (`domain/identity/sign-in-origins.ts`). */
export const MAX_SIGN_IN_ORIGINS = 20;
const MAX_ORIGIN_LENGTH = 255;

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const tooMany = `You can list at most ${MAX_SIGN_IN_ORIGINS} sites. Remove one first.`;

type ParsedOrigin = { origin: string; error: null } | { origin: null; error: string };

const refused = (error: string): ParsedOrigin => ({ origin: null, error });

/**
 * A typed site as the origin a browser reports for it (scheme, host and port), or why it isn't one.
 * Core's rules: https, or http on this computer, and nothing after the host and port.
 */
export function parseOrigin(text: string): ParsedOrigin {
  const typed = text.trim();
  if (!typed) return refused('Enter a site, such as https://shop.example.');
  if (!/^https?:\/\//i.test(typed))
    return refused('Start with https://, or http:// for localhost.');
  let url: URL;
  try {
    url = new URL(typed);
  } catch {
    return refused('This isn’t a valid site address.');
  }
  if (url.protocol === 'http:' && !LOCAL_HOSTS.has(url.hostname))
    return refused('Use https://. http:// only works for localhost and 127.0.0.1.');
  if (url.hostname.includes('*'))
    return refused('Wildcards don’t work. Add each site on its own, subdomains included.');
  if (url.username || url.password) return refused('Leave out the user name and password.');
  if (url.pathname !== '/' || url.search || url.hash)
    return refused(`Leave out everything after the site: use ${url.origin}.`);
  if (url.origin.length > MAX_ORIGIN_LENGTH)
    return refused(`Use at most ${MAX_ORIGIN_LENGTH} characters.`);
  return { origin: url.origin, error: null };
}

/** A typed site checked against the list it would join. */
export function originToAdd(text: string, origins: readonly string[]): ParsedOrigin {
  const parsed = parseOrigin(text);
  if (parsed.error !== null) return parsed;
  if (origins.includes(parsed.origin)) return refused(`${parsed.origin} is already on the list.`);
  if (origins.length >= MAX_SIGN_IN_ORIGINS) return refused(tooMany);
  return parsed;
}

/** What someone changed, kept apart from the list itself so it applies to whatever is saved now. */
export interface OriginChanges {
  added: readonly string[];
  removed: readonly string[];
}

export const NO_CHANGES: OriginChanges = { added: [], removed: [] };

/** The list with the changes applied. */
export function applyChanges(origins: readonly string[], { added, removed }: OriginChanges) {
  const kept = origins.filter((origin) => !removed.includes(origin));
  return [...kept, ...added.filter((origin) => !kept.includes(origin))];
}

/** Adding a removed origin back, or removing one just added, leaves no change. */
export function withAdded({ added, removed }: OriginChanges, origin: string): OriginChanges {
  return removed.includes(origin)
    ? { added, removed: removed.filter((item) => item !== origin) }
    : { added: [...added, origin], removed };
}

export function withRemoved({ added, removed }: OriginChanges, origin: string): OriginChanges {
  return added.includes(origin)
    ? { added: added.filter((item) => item !== origin), removed }
    : { added, removed: [...removed, origin] };
}

/** The whole list to save, or an error when a teammate's changes leave no room for these. */
export function originsToSave(origins: readonly string[], changes: OriginChanges): string[] {
  const next = applyChanges(origins, changes);
  if (next.length > MAX_SIGN_IN_ORIGINS) throw new Error(tooMany);
  return next;
}
