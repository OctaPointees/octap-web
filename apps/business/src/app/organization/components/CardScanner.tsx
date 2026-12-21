import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle } from 'phosphor-react';
import { t } from '@octap/shared/i18n';
import {
  SCAN_WIDTH,
  STEADY_FRAMES,
  frameIssue,
  guideArea,
  measureFrame,
  photoArea,
  type ScanIssue,
} from '../data/cardScan';

type Side = 'front' | 'back';
/** What the scanner tells the person, as `organization.cardScanner.status.<key>`. */
type Status = ScanIssue | 'placeCard' | 'noQr' | 'stillFront' | 'flip' | 'holdStill';

/** Milliseconds between two frames checked: about 5 a second. */
const TICK_MS = 200;
/**
 * Milliseconds after the front is taken before the back is looked for, time to turn the card over.
 * The back also waits until the card is seen moving (turned over): the front left in place is never
 * taken as the back.
 */
const FLIP_MS = 1500;

interface QrDetector {
  detect(source: CanvasImageSource): Promise<unknown[]>;
}

/** The browser's QR reader, where it has one (Chrome on Android and macOS, Safari); otherwise null. */
function qrDetector(): QrDetector | null {
  const Detector = (
    window as unknown as { BarcodeDetector?: new (options: { formats: string[] }) => QrDetector }
  ).BarcodeDetector;
  if (!Detector) return null;
  try {
    return new Detector({ formats: ['qr_code'] });
  } catch {
    return null;
  }
}

/** The canvas's picture as a JPEG file, or null if the browser can't encode it. */
const toFile = (canvas: HTMLCanvasElement, name: string) =>
  new Promise<File | null>((resolve) =>
    canvas.toBlob(
      (blob) => resolve(blob ? new File([blob], name, { type: 'image/jpeg' }) : null),
      'image/jpeg',
      0.92,
    ),
  );

/** Draws the part of the video a photo keeps (the guide and a margin) on `canvas`, at full size. */
function drawPhoto(video: HTMLVideoElement, canvas: HTMLCanvasElement) {
  const area = photoArea(video.videoWidth, video.videoHeight);
  canvas.width = area.width;
  canvas.height = area.height;
  canvas
    .getContext('2d')
    ?.drawImage(video, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
}

/**
 * Scans both sides of a CCCD with the camera (the back one on a phone). Each frame is checked in the
 * browser (light, glare, a still hand, sharpness, and on the front the QR code where the browser can
 * read one), and the side is taken by itself once the card stays good for about a second: the
 * sharpest of those frames, cropped to the guide at the camera's full size. The front first, then
 * the back. Calls `onDone` with both photos; `Take now` takes the current frame at once.
 */
export function CardScanner({
  onDone,
  onCancel,
}: {
  onDone: (front: File, back: File) => void;
  onCancel: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  // Browsers offer the camera only on https or localhost.
  const [error, setError] = useState<string | null>(() =>
    navigator.mediaDevices ? null : t('organization.livenessCapture.thisBrowserCannotUseACamera'),
  );
  const [lowResolution, setLowResolution] = useState(false);
  const [side, setSide] = useState<Side>('front');
  const [status, setStatus] = useState<Status>('placeCard');
  const [front, setFront] = useState<File | null>(null);
  const [frontPreview, setFrontPreview] = useState<string | null>(null);
  const taking = useRef(false);

  useEffect(() => () => void (frontPreview && URL.revokeObjectURL(frontPreview)), [frontPreview]);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let stopped = false;
    navigator.mediaDevices
      ?.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      })
      .then(async (media) => {
        if (stopped) return media.getTracks().forEach((track) => track.stop());
        stream = media;
        const [track] = media.getVideoTracks();
        // Keeps focusing as the card moves, where the camera can; not every browser knows it.
        await track
          ?.applyConstraints({
            advanced: [{ focusMode: 'continuous' } as unknown as MediaTrackConstraintSet],
          })
          .catch(() => undefined);
        const element = video.current;
        if (!element) return;
        element.srcObject = media;
        await element.play();
        setSize({ width: element.videoWidth, height: element.videoHeight });
        // A laptop's 720p webcam rarely shows the card's small print sharply.
        setLowResolution(Math.min(element.videoWidth, element.videoHeight) < 1000);
      })
      .catch(() => setError(t('organization.livenessCapture.theCameraCouldNotBeOpened')));
    return () => {
      stopped = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const finish = async (photo: HTMLCanvasElement) => {
    if (taking.current) return;
    taking.current = true;
    try {
      const file = await toFile(photo, `cccd-${side}.jpg`);
      if (!file) return setError(t('organization.livenessCapture.thePhotoCouldNotBeTakenTryAgain'));
      if (side === 'front') {
        setFront(file);
        setFrontPreview(URL.createObjectURL(file));
        setSide('back');
        setStatus('flip');
      } else if (front) onDone(front, file);
    } finally {
      taking.current = false;
    }
  };

  // Checks a frame every TICK_MS, and takes the side once STEADY_FRAMES in a row pass.
  useEffect(() => {
    const element = video.current;
    if (!size || !element) return;
    const detector = qrDetector();
    const analysis = document.createElement('canvas');
    const context = analysis.getContext('2d', { willReadFrequently: true });
    const best = document.createElement('canvas');
    if (!context) return;
    let previous: Float32Array | null = null;
    let streak = 0;
    let bestSharpness = 0;
    let qrSeen = false;
    let timer = 0;
    let stopped = false;
    const startAt = Date.now() + (side === 'back' ? FLIP_MS : 0);
    let turned = side === 'front';

    const tick = async () => {
      if (stopped) return;
      if (taking.current) {
        timer = window.setTimeout(() => void tick(), TICK_MS);
        return;
      }
      const guide = guideArea(element.videoWidth, element.videoHeight);
      const height = Math.round((SCAN_WIDTH * guide.height) / guide.width);
      analysis.width = SCAN_WIDTH;
      analysis.height = height;
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(
        element,
        guide.x,
        guide.y,
        guide.width,
        guide.height,
        0,
        0,
        SCAN_WIDTH,
        height,
      );
      const { quality, gray } = measureFrame(
        context.getImageData(0, 0, SCAN_WIDTH, height).data,
        SCAN_WIDTH,
        height,
        previous,
      );
      // Movement means something only against an earlier frame: the first one has none to compare.
      const compared = previous !== null;
      previous = gray;
      const issue = frameIssue(quality);
      const hasQr =
        detector && (issue === null || issue === 'blurry')
          ? (await detector.detect(analysis).catch(() => [])).length > 0
          : false;
      if (stopped) return;

      // Turning the card over moves it; a frame that only falls short of sharp says nothing.
      if (issue === 'moving' && compared) turned = true;
      if (Date.now() < startAt || !turned) {
        setStatus('flip');
      } else if (issue || (side === 'back' && hasQr)) {
        streak = 0;
        bestSharpness = 0;
        qrSeen = false;
        setStatus(issue ?? 'stillFront');
      } else {
        streak += 1;
        qrSeen ||= hasQr;
        if (quality.sharpness > bestSharpness) {
          bestSharpness = quality.sharpness;
          drawPhoto(element, best);
        }
        // The front waits for its QR code where the browser reads QR codes, but not for ever: a
        // webcam may not show it sharply enough, and eKYC also reads the back's lines of code.
        const waitingForQr = side === 'front' && detector !== null && !qrSeen;
        if (streak >= STEADY_FRAMES && (!waitingForQr || streak >= STEADY_FRAMES * 3)) {
          stopped = true;
          await finish(best);
          return;
        }
        setStatus(waitingForQr ? 'noQr' : 'holdStill');
      }
      timer = window.setTimeout(() => void tick(), TICK_MS);
    };
    timer = window.setTimeout(() => void tick(), TICK_MS);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
    // finish reads side and front, which this effect restarts on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, side]);

  const guide = size && guideArea(size.width, size.height);
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold">
          {t(side === 'front' ? 'organization.cardScanner.front' : 'organization.cardScanner.back')}
        </span>
        {frontPreview && (
          <span className="flex items-center gap-2 opacity-70">
            <CheckCircle size={16} className="text-success" />
            <img
              src={frontPreview}
              alt={t('organization.cardScanner.frontTaken')}
              className="h-8 rounded-sm"
            />
          </span>
        )}
      </div>
      <div
        className="relative mx-auto aspect-video w-full max-w-lg overflow-hidden rounded-box bg-neutral"
        // The preview takes the camera's own shape, so the guide drawn on it is where the photo is cut.
        style={size ? { aspectRatio: `${size.width} / ${size.height}` } : undefined}
      >
        <video
          ref={video}
          playsInline
          muted
          aria-label={t('organization.cardScanner.cameraPreview')}
          className="size-full object-contain"
        />
        {size && guide && (
          <span
            aria-hidden
            className={`pointer-events-none absolute rounded-lg border-4 ${
              status === 'holdStill' ? 'border-success' : 'border-white/80'
            }`}
            // The guide's place, in percent of the preview, from the camera's frame size.
            style={{
              left: `${(guide.x / size.width) * 100}%`,
              top: `${(guide.y / size.height) * 100}%`,
              width: `${(guide.width / size.width) * 100}%`,
              height: `${(guide.height / size.height) * 100}%`,
            }}
          />
        )}
        {size && (
          <p
            role="status"
            aria-live="polite"
            className="absolute inset-x-0 bottom-0 bg-black/60 p-2 text-center text-sm text-white"
          >
            {t(`organization.cardScanner.status.${status}`)}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      <p className="text-xs opacity-70">{t('organization.cardScanner.takenByItself')}</p>
      {lowResolution && (
        <p className="text-xs text-warning">{t('organization.cardScanner.lowResolution')}</p>
      )}
      <div className="flex justify-end gap-3">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          {t('organization.livenessCapture.cancel')}
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!size}
          onClick={() => {
            if (!video.current) return;
            const canvas = document.createElement('canvas');
            drawPhoto(video.current, canvas);
            void finish(canvas);
          }}
        >
          <Camera size={16} /> {t('organization.cardScanner.takeNow')}
        </button>
      </div>
    </div>
  );
}
