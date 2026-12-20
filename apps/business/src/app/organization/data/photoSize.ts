/** eKYC's limits for one photo, which Core applies too. */
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const MAX_PHOTO_PIXELS = 40_000_000;
/** The photo types Core and eKYC take. */
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * The longest side a CCCD photo is redrawn at, when it must be (see `photoNeedsRedraw`): eKYC reads it
 * at 1600 px, so more only costs upload.
 */
export const PHOTO_MAX_SIDE = 2000;

/** `width` x `height` scaled down so neither side passes `max` (never scaled up). */
export function scaledSize(width: number, height: number, max = PHOTO_MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Whether a CCCD photo must be redrawn before it is sent: only one eKYC would refuse (over 8 MB or
 * 40 MP, or a type it doesn't take, such as HEIC). Any other photo goes as it is: a browser redraws a
 * photo a little differently on each machine, enough to blur the card's small print (the lines of code
 * on the back), and eKYC scales it down itself, the same way every time.
 */
export function photoNeedsRedraw(photo: {
  width: number;
  height: number;
  bytes: number;
  type: string;
}) {
  return (
    !PHOTO_TYPES.includes(photo.type) ||
    photo.bytes > MAX_PHOTO_BYTES ||
    photo.width * photo.height > MAX_PHOTO_PIXELS
  );
}
