/**
 * Where to go once signed in: the console page the user opened before the sign-in page, when it is one
 * of an organization's pages (`/organizations/<slug or id>/…`, with its query, e.g. `members?open=<id>`).
 * A link to a member from an AI app lands on that member, not on the dashboard. Anything else, such as
 * an outside address, is ignored. No runtime imports, so `node --test` can check it.
 */
export function returnPathOf(state: unknown): string | null {
  const from = (state as { from?: unknown } | null)?.from;
  if (typeof from !== 'string' || !/^\/organizations\/[^/?#]+\/./.test(from)) return null;
  if (from.includes('//') || from.includes('\\')) return null;
  return from;
}
