import type { ConsoleCredential } from '@octap/services';

/**
 * Whether the organization holds a key Core records sandbox writes under: an active SANDBOX key with
 * `write`. Without one, Core answers the console's sandbox earn and redeem with 409.
 */
export const hasSandboxWriteKey = (keys: readonly ConsoleCredential[]) =>
  keys.some(
    (key) =>
      key.environment === 'SANDBOX' && key.status === 'ACTIVE' && key.scopes.includes('write'),
  );

/**
 * What a store would take off for these points: points × the program's point value, as checkout does
 * (1 point = 1 ₫ when the program doesn't say). Null when it can't be worked out.
 */
export function defaultDiscountVnd(
  points: number | null,
  pointValueVnd?: number | null,
): number | null {
  if (!points || points < 1) return null;
  const value = pointValueVnd && pointValueVnd > 0 ? pointValueVnd : 1;
  const discount = points * value;
  return Number.isSafeInteger(discount) ? discount : null;
}
