import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { OctapError } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { slugLooksValid, type SlugCheck } from '../slug';

const PAUSE_MS = 400;

function useSettled<T>(value: T, ms = PAUSE_MS) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/**
 * Asks Core whether a slug is free, and for slugs from the business name (OCT-367), once typing
 * pauses. A slug of the wrong shape isn't sent; the name still is, for suggestions.
 */
export function useSlugCheck(slug: string, name: string) {
  const { api } = useAuth();
  const settledSlug = useSettled(slug);
  const settledName = useSettled(name.trim());
  const sentSlug = slugLooksValid(settledSlug) ? settledSlug : '';
  const query = useQuery({
    queryKey: ['organization-slug-check', sentSlug, settledName],
    enabled: !!sentSlug || !!settledName,
    staleTime: 30_000,
    retry: false,
    placeholderData: keepPreviousData,
    queryFn: (): Promise<SlugCheck> =>
      unwrap(
        api.console.checkSlug({
          ...(sentSlug ? { slug: sentSlug } : {}),
          ...(settledName ? { name: settledName } : {}),
        }),
      ),
  });
  return {
    check: query.data,
    failed: query.isError,
    rateLimited: query.error instanceof OctapError && query.error.status === 429,
  };
}
