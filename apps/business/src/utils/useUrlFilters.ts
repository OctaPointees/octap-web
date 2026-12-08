import { useSearchParams } from 'react-router';

/**
 * A list's filters, kept in the URL under the given keys, so a filtered list survives a reload and
 * other pages can link straight to it (`?member=…&status=failed`). Each value is the raw string,
 * empty when unset: the page reads and checks it. Other parameters, such as `?open=`, stay as they
 * are. Changing a filter replaces the history entry, so Back leaves the page instead of stepping
 * through every change.
 */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(keys.map((key) => [key, params.get(key) ?? ''])) as Record<
    K,
    string
  >;
  const set = (next: Partial<Record<K, string>>) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        for (const key of keys) {
          if (!(key in next)) continue;
          const value = next[key]?.trim();
          if (value) updated.set(key, value);
          else updated.delete(key);
        }
        return updated;
      },
      { replace: true },
    );
  const clear = () => set(Object.fromEntries(keys.map((key) => [key, ''])) as Record<K, string>);
  return { values, set, clear };
}
