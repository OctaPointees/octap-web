/**
 * Organization slugs on the setup form (OCT-404). Core owns the rules and checks a slug again when
 * the application is sent (OCT-367); these helpers only shape what the person types and what the
 * check answered. The format rule mirrors Core's so an obviously bad slug isn't sent to be checked.
 */

export const SLUG_MIN_LENGTH = 3;
export const SLUG_MAX_LENGTH = 48;

const FORMAT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const INVALID_SLUG_MESSAGE = `Use ${SLUG_MIN_LENGTH}–${SLUG_MAX_LENGTH} lowercase letters, numbers or single hyphens, not starting or ending with a hyphen`;

/** Trimmed and lowercased, as Core stores it: `' My-Shop '` is `my-shop`. */
export const normalizeSlug = (value: string) => value.trim().toLowerCase();

/** Whether a normalized slug has the right shape. Reserved slugs are Core's to say. */
export const slugLooksValid = (slug: string) =>
  slug.length >= SLUG_MIN_LENGTH && slug.length <= SLUG_MAX_LENGTH && FORMAT.test(slug);

/**
 * The slug a business name suggests, as Core makes it: diacritics stripped (`đ` becomes `d`),
 * anything else that isn't a letter or digit turned into single hyphens, cut to fit.
 * `Cà Phê Sữa Đá` gives `ca-phe-sua-da`. Empty when nothing usable is left.
 */
export function slugFromName(name: string): string {
  const plain = name
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const cut = plain.slice(0, SLUG_MAX_LENGTH).replace(/-+$/, '');
  return cut.length >= SLUG_MIN_LENGTH ? cut : '';
}

/** What Core's check answered (`GET /v1/console/organization-slugs/check`). */
export interface SlugCheck {
  slug: string | null;
  available: boolean;
  reason: 'TAKEN' | 'RESERVED' | 'INVALID' | null;
  suggestions: string[];
}

export type SlugHint =
  | { tone: 'idle' }
  | { tone: 'checking' }
  | { tone: 'ok'; slug: string }
  | { tone: 'error'; message: string }
  /** The check couldn't run; the person may go on, and Core decides when the form is sent. */
  | { tone: 'unknown'; message: string };

const REASONS: Record<NonNullable<SlugCheck['reason']>, string> = {
  TAKEN: 'Another organization already uses this slug',
  RESERVED: 'This slug is reserved by OctaP; choose another',
  INVALID: INVALID_SLUG_MESSAGE,
};

/**
 * The line under the slug field. `check` is the answer for `slug` (already normalized), or
 * `undefined` while it is on its way; `failed` is true when the check itself failed, and
 * `rateLimited` when Core turned it away for checking too often.
 */
export function slugHint(
  slug: string,
  check: SlugCheck | undefined,
  {
    failed = false,
    rateLimited = false,
    current,
  }: {
    failed?: boolean;
    rateLimited?: boolean;
    /** The organization's slug, when renaming. */ current?: string;
  } = {},
): SlugHint {
  if (!slug) return { tone: 'idle' };
  if (!slugLooksValid(slug)) return { tone: 'error', message: INVALID_SLUG_MESSAGE };
  if (slug === current) return { tone: 'error', message: 'This is already the slug' };
  if (failed)
    return {
      tone: 'unknown',
      message: rateLimited
        ? 'Too many checks in a minute. Wait a moment, or go on: the slug is checked again when you submit.'
        : "Couldn't check this slug right now. You can go on: it is checked again when you submit.",
    };
  if (!check || check.slug !== slug) return { tone: 'checking' };
  if (check.available) return { tone: 'ok', slug };
  return { tone: 'error', message: REASONS[check.reason ?? 'INVALID'] };
}

/** Suggestions worth offering: the check's, without the slug already in the field. */
export const slugSuggestions = (slug: string, check: SlugCheck | undefined) =>
  (check?.suggestions ?? []).filter((s) => s !== slug).slice(0, 3);

/** Whether the form may go on to the review with this hint. */
export const slugBlocksContinue = (hint: SlugHint) => hint.tone === 'error';

/**
 * The slug a pending `UPDATE_SLUG` change request asks for, from its payload, or `null` when the
 * request isn't one or carries no slug.
 */
export function requestedSlugOf(request: {
  requestType: string;
  status: string;
  payload: unknown;
}) {
  if (request.requestType !== 'UPDATE_SLUG' || request.status !== 'PENDING') return null;
  const slug = (request.payload as { slug?: unknown } | null)?.slug;
  return typeof slug === 'string' ? slug : null;
}
