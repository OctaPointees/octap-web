import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  CARD_ASPECT,
  MAX_SCAN_GLARE,
  MIN_SCAN_BRIGHTNESS,
  MIN_SCAN_SHARPNESS,
  frameIssue,
  glareShare,
  guideArea,
  laplacianVariance,
  luma,
  measureFrame,
  motionBetween,
  photoArea,
} from '../src/app/organization/data/cardScan.ts';

/** RGBA data of a `width` x `height` frame, each pixel from `paint(x, y)` as [r, g, b]. */
function frame(width: number, height: number, paint: (x: number, y: number) => number[]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = paint(x, y);
      data.set([r, g, b, 255], (y * width + x) * 4);
    }
  return data;
}

const gray = (value: number) => [value, value, value];
// Fine black-and-white print, like the lines of code: sharp edges everywhere.
const print = (x: number, y: number) => gray((x >> 1) % 2 === (y >> 2) % 2 ? 40 : 200);
const ok = { sharpness: 900, glare: 0, brightness: 150, motion: 1 };

describe('guideArea and photoArea', () => {
  it('fits a card-shaped guide in 80% of a landscape frame, centred', () => {
    const guide = guideArea(1920, 1080);
    assert.equal(guide.height, 864);
    assert.ok(Math.abs(guide.width / guide.height - CARD_ASPECT) < 0.01);
    assert.equal(guide.x, Math.round((1920 - guide.width) / 2));
  });

  it('uses the width of a phone held upright', () => {
    const guide = guideArea(1080, 1920);
    assert.equal(guide.width, 864);
    assert.ok(Math.abs(guide.width / guide.height - CARD_ASPECT) < 0.01);
  });

  it('keeps a margin around the guide in the photo, inside the frame', () => {
    const guide = guideArea(1920, 1080);
    const photo = photoArea(1920, 1080);
    assert.ok(photo.x < guide.x && photo.y < guide.y);
    assert.ok(photo.x + photo.width > guide.x + guide.width);
    assert.ok(photo.y >= 0 && photo.y + photo.height <= 1080);
  });
});

describe('frame measures', () => {
  it('finds a flat frame blurred and fine print sharp', () => {
    const flat = luma(frame(64, 40, () => gray(128)));
    const sharp = luma(frame(64, 40, print));
    assert.equal(laplacianVariance(flat, 64, 40), 0);
    assert.ok(laplacianVariance(sharp, 64, 40) > MIN_SCAN_SHARPNESS);
  });

  it('measures glare as the largest clipped white patch, as eKYC does', () => {
    const half = frame(10, 10, (x) => (x < 5 ? [255, 255, 255] : [250, 120, 120]));
    assert.equal(glareShare(half, 10, 10), 0.5);
    assert.equal(
      glareShare(
        frame(10, 10, () => gray(200)),
        10,
        10,
      ),
      0,
    );
  });

  it('counts neither a light card in a bright frame nor scattered clipped pixels as glare', () => {
    // A CCCD's pale background: near white and colourless, but not clipped.
    assert.equal(
      glareShare(
        frame(20, 20, () => [246, 249, 244]),
        20,
        20,
      ),
      0,
    );
    const speckled = frame(20, 20, (x, y) => (x % 4 === 0 && y % 4 === 0 ? gray(255) : gray(240)));
    assert.equal(glareShare(speckled, 20, 20), 1 / 400);
    // Two patches: the larger counts, not their sum.
    const two = frame(20, 20, (x, y) =>
      (x < 4 && y < 4) || (x > 15 && y > 17) ? gray(255) : gray(120),
    );
    assert.equal(glareShare(two, 20, 20), 16 / 400);
  });

  it('sees no motion between two equal frames, and a lot after a move', () => {
    const a = luma(frame(32, 20, print));
    const b = luma(frame(32, 20, (x, y) => print(x + 3, y)));
    assert.equal(motionBetween(a, a), 0);
    assert.ok(motionBetween(a, b) > 20);
    assert.equal(motionBetween(a, new Float32Array(3)), Infinity);
  });

  it('measures a frame and hands back its brightness for the next', () => {
    const data = frame(64, 40, print);
    const first = measureFrame(data, 64, 40, null);
    assert.equal(first.quality.motion, null);
    const second = measureFrame(data, 64, 40, first.gray);
    assert.equal(second.quality.motion, 0);
    assert.equal(frameIssue(second.quality), null);
  });
});

describe('frameIssue', () => {
  it('takes a lit, still, sharp frame with no glare', () => {
    assert.equal(frameIssue(ok), null);
  });

  it('names the first thing to fix: light, glare, a moving hand, then focus', () => {
    assert.equal(frameIssue({ ...ok, brightness: MIN_SCAN_BRIGHTNESS - 1, glare: 1 }), 'dark');
    assert.equal(frameIssue({ ...ok, glare: MAX_SCAN_GLARE * 2, motion: 50 }), 'glare');
    assert.equal(frameIssue({ ...ok, motion: 50, sharpness: 1 }), 'moving');
    assert.equal(frameIssue({ ...ok, motion: null }), 'moving');
    assert.equal(frameIssue({ ...ok, sharpness: MIN_SCAN_SHARPNESS - 1 }), 'blurry');
  });
});
