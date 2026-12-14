/** What the ranking reads of a member. */
export interface SearchableMember {
  displayName: string | null;
  email: string | null;
}

/** Lower case, without accents: "Đặng" reads "dang". */
const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

function rank(member: SearchableMember, query: string): number {
  const name = fold(member.displayName ?? '');
  if (name.split(/\s+/).some((word) => word.startsWith(query))) return 0;
  if (name.includes(query)) return 1;
  if (fold(member.email ?? '').startsWith(query)) return 2;
  return 3;
}

/**
 * Core's member search matches a substring of the name, email or phone, in member
 * order. The top bar shows only a few, so it ranks them first:
 * 0. a word of the name starts with the query,
 * 1. the name contains it,
 * 2. the email starts with it,
 * 3. anything else Core matched (the rest of the email, the phone).
 * Case and Vietnamese accents are ignored. Ties keep Core's order.
 */
export function rankMemberHits<T extends SearchableMember>(members: T[], q: string): T[] {
  const query = fold(q.trim());
  return members
    .map((member, index) => ({ member, index, rank: rank(member, query) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ member }) => member);
}
