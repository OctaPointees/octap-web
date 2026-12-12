import { t } from '@octap/shared/i18n';
/**
 * Organization slugs on the setup form (OCT-404). Core owns the rules and checks a slug again when
 * the application is sent (OCT-367); these helpers only shape what the person types and what the
 * check answered. The format rule mirrors Core's so an obviously bad slug isn't sent to be checked.
 */

export const SLUG_MIN_LENGTH = 3;
export const SLUG_MAX_LENGTH = 48;
/** How often an Owner may change the slug, as Core allows (OCT-367). */
export const SLUG_CHANGES_PER_WINDOW = 3;
export const SLUG_CHANGE_WINDOW_DAYS = 30;
/** How long an old slug keeps redirecting to the new one. */
export const SLUG_REDIRECT_DAYS = 90;

const FORMAT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const INVALID_SLUG_MESSAGE = () =>
  t('organization.slug.useSlugMinLengthSlugMax', {
    SLUG_MIN_LENGTH: SLUG_MIN_LENGTH,
    SLUG_MAX_LENGTH: SLUG_MAX_LENGTH,
  });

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
  get TAKEN() {
    return t('organization.slug.anotherOrganizationAlreadyUsesThisSlug');
  },
  get RESERVED() {
    return t('organization.slug.thisSlugIsReservedByOctap');
  },

  INVALID: INVALID_SLUG_MESSAGE(),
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
  if (!slugLooksValid(slug)) return { tone: 'error', message: INVALID_SLUG_MESSAGE() };
  if (slug === current)
    return { tone: 'error', message: t('organization.slug.thisIsAlreadyTheSlug') };
  if (failed)
    return {
      tone: 'unknown',
      message: rateLimited
        ? t('organization.slug.tooManyChecksInAMinute')
        : t('organization.slug.couldntCheckThisSlugRightNow'),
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
