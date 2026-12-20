/**
 * The checks the CCCD scanner runs on each camera frame, in the browser, before a photo is taken:
 * whether the card in the guide is lit, still, sharp and free of glare. They only estimate what eKYC
 * needs (it reads the card when the photos are sent); the thresholds follow eKYC's own hints.
 */

/** A CCCD's width over its height (ISO/IEC 7810 ID-1: 85.6 x 54 mm). */
export const CARD_ASPECT = 85.6 / 54;

/** The width the guide's part of a frame is analysed at: enough for the QR code, cheap 5 times a second. */
export const SCAN_WIDTH = 800;

/**
 * The least sharpness (variance of the Laplacian, at `SCAN_WIDTH`) a frame needs. eKYC calls a photo
 * blurred under 50 at 1600 px; photos it called blurred (about 30) measure 130-170 here, so 200.
 */
export const MIN_SCAN_SHARPNESS = 200;

/** The most of the card a reflection may cover: eKYC's `MAX_CARD_GLARE`. */
export const MAX_SCAN_GLARE = 0.004;

/** The least mean brightness (0-255): darker, the camera's noise hides the small print. */
export const MIN_SCAN_BRIGHTNESS = 60;

/** The most a frame may differ from the one before (mean of 0-255): more, the hand moved. */
export const MAX_SCAN_MOTION = 6;

/** Frames in a row that must pass before the photo is taken: about a second, at 5 a second. */
export const STEADY_FRAMES = 5;

/** What keeps a frame from being taken, the first the person should fix. */
export type ScanIssue = 'dark' | 'glare' | 'moving' | 'blurry';

export interface FrameQuality {
  sharpness: number;
  glare: number;
  brightness: number;
  /** Difference from the frame before; null for the first. */
  motion: number | null;
}

/** A part of a frame, in pixels. */
export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The guide the card goes in, centred in a `width` x `height` frame: card-shaped and as large as fits
 * in 80% of the frame either way, so the card fills most of the photo however the phone is held.
 */
export function guideArea(width: number, height: number): Area {
  let guideWidth = width * 0.8;
  let guideHeight = guideWidth / CARD_ASPECT;
  if (guideHeight > height * 0.8) {
    guideHeight = height * 0.8;
    guideWidth = guideHeight * CARD_ASPECT;
  }
  return {
    x: Math.round((width - guideWidth) / 2),
    y: Math.round((height - guideHeight) / 2),
    width: Math.round(guideWidth),
    height: Math.round(guideHeight),
  };
}

/** The part of the frame a photo keeps: the guide and a margin around it, so no corner is cut off. */
export function photoArea(width: number, height: number, margin = 0.06): Area {
  const guide = guideArea(width, height);
  const dx = guide.width * margin;
  const dy = guide.height * margin;
  const x = Math.max(0, Math.round(guide.x - dx));
  const y = Math.max(0, Math.round(guide.y - dy));
  return {
    x,
    y,
    width: Math.min(width, Math.round(guide.x + guide.width + dx)) - x,
    height: Math.min(height, Math.round(guide.y + guide.height + dy)) - y,
  };
}

/** The brightness (luma, 0-255) of each pixel of RGBA data. */
export function luma(rgba: Uint8ClampedArray): Float32Array {
  const gray = new Float32Array(rgba.length / 4);
  for (let i = 0, p = 0; p < gray.length; i += 4, p += 1)
    gray[p] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
  return gray;
}

/** Variance of the Laplacian (4 neighbours), eKYC's measure of sharpness: low means blurred. */
export function laplacianVariance(gray: Float32Array, width: number, height: number): number {
  let sum = 0;
  let squares = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1, i = y * width + 1; x < width - 1; x += 1, i += 1) {
      const value = gray[i - width] + gray[i + width] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      sum += value;
      squares += value * value;
      count += 1;
    }
  }
  if (count === 0) return 0;
  const mean = sum / count;
  return squares / count - mean * mean;
}

/** The share of pixels blown out to white by a reflection, as eKYC counts it (HSV V >= 245, S <= 40). */
export function glareShare(rgba: Uint8ClampedArray): number {
  const pixels = rgba.length / 4;
  if (pixels === 0) return 0;
  let blown = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const max = Math.max(rgba[i], rgba[i + 1], rgba[i + 2]);
    if (max < 245) continue;
    const min = Math.min(rgba[i], rgba[i + 1], rgba[i + 2]);
    if (((max - min) * 255) / max <= 40) blown += 1;
  }
  return blown / pixels;
}

/** The mean of `values`. */
export function mean(values: Float32Array): number {
  let sum = 0;
  for (const value of values) sum += value;
  return values.length ? sum / values.length : 0;
}

/** How much two frames of the same size differ: the mean difference of every 7th pixel's brightness. */
export function motionBetween(previous: Float32Array, current: Float32Array): number {
  if (previous.length !== current.length || current.length === 0) return Infinity;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < current.length; i += 7) {
    sum += Math.abs(current[i] - previous[i]);
    count += 1;
  }
  return sum / count;
}

/** The quality of one frame's guide part (RGBA at `width` x `height`), and its brightness for the next. */
export function measureFrame(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  previous: Float32Array | null,
): { quality: FrameQuality; gray: Float32Array } {
  const gray = luma(rgba);
  return {
    gray,
    quality: {
      sharpness: laplacianVariance(gray, width, height),
      glare: glareShare(rgba),
      brightness: mean(gray),
      motion: previous ? motionBetween(previous, gray) : null,
    },
  };
}

/** What keeps the frame from being taken, or null when it will do. */
export function frameIssue(quality: FrameQuality): ScanIssue | null {
  if (quality.brightness < MIN_SCAN_BRIGHTNESS) return 'dark';
  if (quality.glare > MAX_SCAN_GLARE) return 'glare';
  if (quality.motion === null || quality.motion > MAX_SCAN_MOTION) return 'moving';
  if (quality.sharpness < MIN_SCAN_SHARPNESS) return 'blurry';
  return null;
}
