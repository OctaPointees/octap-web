/** The longest side a CCCD photo is sent at: eKYC reads it at 1600 px, so more only costs upload. */
export const PHOTO_MAX_SIDE = 2000;

/** `width` x `height` scaled down so neither side passes `max` (never scaled up). */
export function scaledSize(width: number, height: number, max = PHOTO_MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
