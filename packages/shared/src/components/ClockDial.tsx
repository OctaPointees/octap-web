import { useRef, useState, type PointerEvent } from 'react';
import { cn } from '../utils';
import { t } from '../i18n';

type Mode = 'hour' | 'minute';

/** Where a number sits on the dial: `turn` of a full circle from the top, `ring` across. */
const spot = (turn: number, ring: number) => {
  const angle = turn * 2 * Math.PI;
  return { left: `${50 + ring * Math.sin(angle)}%`, top: `${50 - ring * Math.cos(angle)}%` };
};

/** How far from the centre the numbers sit, as a share of the dial's width. */
const OUTER = 40;
const INNER = 26;

const pad = (n: number) => String(n).padStart(2, '0');

/** Hours as the dial lays them out: 1 to 12 round the outside, 13 to 23 and 00 inside. */
const hourSpot = (hour: number) => {
  const inner = hour === 0 || hour > 12;
  return { turn: (hour % 12) / 12, ring: inner ? INNER : OUTER };
};

/**
 * A Material-style clock for an `HH:mm` time: the hour on one face, then the minute on the next.
 * Press or drag on the face to set it; picking the hour moves on to the minutes. From the keyboard,
 * the arrow keys move it a step, and a time can also be typed into the range's text box.
 */
export function ClockDial({
  label,
  value,
  onChange,
}: {
  /** What the time is for, such as "Start time". */
  label: string;
  value: string;
  onChange: (time: string) => void;
}) {
  const [mode, setMode] = useState<Mode>('hour');
  const face = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [hour, minute] = value.split(':').map(Number);

  /** The hour or minute under the pointer. */
  const read = (event: PointerEvent) => {
    const box = face.current!.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    // A full turn from the top, going clockwise.
    const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
    if (mode === 'minute') return Math.round(turn * 60) % 60;
    const step = Math.round(turn * 12) % 12;
    // Nearer the centre than halfway between the rings is the inner ring: 13 to 23, and 00.
    const inner = Math.hypot(x, y) / box.width < (OUTER + INNER) / 200;
    return inner ? (step === 0 ? 0 : step + 12) : step === 0 ? 12 : step;
  };
  const set = (event: PointerEvent) => {
    const picked = read(event);
    onChange(mode === 'hour' ? `${pad(picked)}:${pad(minute)}` : `${pad(hour)}:${pad(picked)}`);
  };

  const hand = mode === 'hour' ? hourSpot(hour) : { turn: minute / 60, ring: OUTER };
  const numbers =
    mode === 'hour'
      ? Array.from({ length: 24 }, (_, h) => ({ value: h, text: pad(h), ...hourSpot(h) }))
      : Array.from({ length: 12 }, (_, i) => ({
          value: i * 5,
          text: pad(i * 5),
          turn: i / 12,
          ring: OUTER,
        }));

  return (
    <div className="flex flex-col items-center gap-3 p-4">
      <p className="self-start text-xs font-medium opacity-60">{label}</p>
      <div className="flex items-baseline gap-1 text-3xl font-semibold tabular-nums">
        {(['hour', 'minute'] as const).map((part, index) => (
          <span key={part} className="flex items-baseline gap-1">
            {index > 0 && <span className="opacity-40">:</span>}
            <button
              type="button"
              aria-pressed={mode === part}
              aria-label={t(`components.clockDial.${part}`)}
              className={cn('rounded-field px-2 py-1 transition-colors hover:bg-base-200', {
                'bg-primary/15 text-primary hover:bg-primary/20': mode === part,
              })}
              onClick={() => setMode(part)}
              // Up and down step the hour or minute, so the clock works without a pointer too.
              onKeyDown={(event) => {
                const step = { ArrowUp: 1, ArrowDown: -1 }[event.key];
                if (!step) return;
                event.preventDefault();
                setMode(part);
                onChange(
                  part === 'hour'
                    ? `${pad((hour + step + 24) % 24)}:${pad(minute)}`
                    : `${pad(hour)}:${pad((minute + step + 60) % 60)}`,
                );
              }}
            >
              {pad(part === 'hour' ? hour : minute)}
            </button>
          </span>
        ))}
      </div>
      {/* The face: pressing or dragging anywhere on it picks the nearest hour or minute. */}
      <div
        ref={face}
        aria-hidden
        className="relative size-56 shrink-0 cursor-pointer touch-none rounded-full bg-base-200 select-none"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          dragging.current = true;
          set(event);
        }}
        onPointerMove={(event) => dragging.current && set(event)}
        onPointerUp={() => {
          dragging.current = false;
          if (mode === 'hour') setMode('minute');
        }}
        onPointerCancel={() => (dragging.current = false)}
      >
        {/* The hand, from the centre out to the picked number. */}
        <span
          className="absolute bottom-1/2 left-1/2 w-0.5 origin-bottom -translate-x-1/2 bg-primary"
          style={{ height: `${hand.ring}%`, rotate: `${hand.turn}turn` }}
        />
        <span className="absolute top-1/2 left-1/2 size-2 -translate-1/2 rounded-full bg-primary" />
        <span
          className="absolute size-9 -translate-1/2 rounded-full bg-primary"
          style={spot(hand.turn, hand.ring)}
        />
        {numbers.map((number) => {
          const picked = mode === 'hour' ? number.value === hour : number.value === minute;
          return (
            <span
              key={number.value}
              className={cn(
                'absolute flex size-9 -translate-1/2 items-center justify-center text-sm tabular-nums',
                {
                  'text-xs opacity-70': number.ring === INNER,
                  'font-semibold text-primary-content opacity-100': picked,
                },
              )}
              style={spot(number.turn, number.ring)}
            >
              {number.text}
            </span>
          );
        })}
      </div>
    </div>
  );
}
