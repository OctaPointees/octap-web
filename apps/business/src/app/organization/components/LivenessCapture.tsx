import { useEffect, useRef, useState } from 'react';
import { Camera } from 'phosphor-react';
import { actionText, captureFrame } from '../data/verification';

/** Seconds the person has to do each action before its photo is taken. */
const COUNTDOWN = 3;

/**
 * The camera part of eKYC: opens the front camera, then for each action of the challenge shows the
 * instruction, counts down and takes one photo. The preview is mirrored like a mirror; the photos
 * are not. Calls `onDone` with one photo per action, in order.
 */
export function LivenessCapture({
  actions,
  onDone,
  onCancel,
}: {
  actions: string[];
  onDone: (frames: Blob[]) => void;
  onCancel: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  // Browsers offer the camera only on https or localhost.
  const [error, setError] = useState<string | null>(() =>
    navigator.mediaDevices ? null : 'This browser cannot use a camera here.',
  );
  const [index, setIndex] = useState(-1);
  const [count, setCount] = useState(COUNTDOWN);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let stopped = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: false })
      .then((media) => {
        if (stopped) return media.getTracks().forEach((track) => track.stop());
        stream = media;
        if (video.current) {
          video.current.srcObject = media;
          void video.current.play().then(() => setReady(true));
        }
      })
      .catch(() =>
        setError('The camera could not be opened. Allow camera access for this site and retry.'),
      );
    return () => {
      stopped = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  // One action at a time: count down, take the photo, go on to the next.
  const frames = useRef<Blob[]>([]);
  useEffect(() => {
    if (index < 0 || index >= actions.length) return;
    if (count > 0) {
      const timer = window.setTimeout(() => setCount((value) => value - 1), 1000);
      return () => window.clearTimeout(timer);
    }
    const element = video.current;
    if (!element) return;
    let cancelled = false;
    captureFrame(element)
      .then((frame) => {
        if (cancelled) return;
        frames.current.push(frame);
        if (index + 1 === actions.length) onDone(frames.current);
        else {
          setIndex(index + 1);
          setCount(COUNTDOWN);
        }
      })
      .catch(() => setError('The photo could not be taken. Try again.'));
    return () => {
      cancelled = true;
    };
  }, [index, count, actions.length, onDone]);

  const action = actions[index];
  return (
    <div className="grid gap-4">
      <div className="relative mx-auto aspect-4/3 w-full max-w-lg overflow-hidden rounded-box bg-neutral">
        <video
          ref={video}
          playsInline
          muted
          aria-label="Camera preview"
          className="size-full -scale-x-100 object-cover"
        />
        {/* The oval shows where to put the face: percentages keep it in proportion to the
            preview at any width, and a 50% radius makes an ellipse rather than a pill. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-[22%] inset-y-[10%] rounded-[50%] border-4 border-white/70"
        />
        {action && (
          <div
            role="status"
            aria-live="assertive"
            className="absolute inset-x-0 bottom-0 bg-black/60 p-3 text-center text-white"
          >
            <p className="text-lg font-semibold">{actionText(action)}</p>
            <p className="text-sm opacity-80">
              Step {index + 1} of {actions.length} · {count > 0 ? count : 'Hold still'}
            </p>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      <ul className="text-sm opacity-70">
        <li>Be alone, in good light, with your whole face in the oval.</li>
        <li>Take off glasses, hats and masks. Do not use a photo or a screen.</li>
      </ul>
      <div className="flex justify-end gap-3">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        {index < 0 && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={!ready}
            onClick={() => {
              frames.current = [];
              setCount(COUNTDOWN);
              setIndex(0);
            }}
          >
            <Camera size={16} /> Start
          </button>
        )}
      </div>
    </div>
  );
}
