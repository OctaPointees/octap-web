/** The live tail keeps this many calls on screen, newest first. */
export const TAIL_KEEP = 200;

/**
 * The rows on screen after a poll: Core answers the new calls oldest first, and the tail shows the
 * newest on top, keeping at most `keep`.
 */
export function mergeTail<Row>(
  shown: readonly Row[],
  fresh: readonly Row[],
  keep = TAIL_KEEP,
): Row[] {
  return [...[...fresh].reverse(), ...shown].slice(0, keep);
}
