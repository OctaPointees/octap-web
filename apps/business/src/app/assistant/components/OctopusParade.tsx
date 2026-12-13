import { cn } from '@octap/shared/utils';

/** Octopuses in each half of the row: each half spans a wide screen (60 x 32px = 1920px). */
const PER_HALF = 60;

/**
 * One octopus: the OctaP logo used as a mask, so it takes the brand colour in both themes. The
 * negative margin overlaps each curled arm with the next one's, so they hold hands.
 */
function Octopus() {
  return (
    <span
      aria-hidden
      className="-ml-2 size-10 shrink-0 bg-primary mask-(--octopus) mask-contain mask-center mask-no-repeat"
    />
  );
}

/**
 * A row of OctaP octopuses arm in arm, walking slowly from left to right, shown while chats load.
 * The label is for screen readers; with reduced motion the row stands still.
 */
export function OctopusParade({ label, className }: { label: string; className?: string }) {
  return (
    <div
      role="status"
      className={cn(
        // `--octopus` is the logo's file, each octopus's mask. The row itself is solid in the middle
        // and fades evenly towards both ends, so octopuses grow clearer as they near the centre;
        // the mask utilities fade from one stop per side, so the gradient is written out.
        'w-full overflow-hidden mask-[linear-gradient(to_right,transparent,black_50%,transparent)] [--octopus:url(/icons/logo_light.png)]',
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <div className="flex w-max animate-octopus-march pl-2 motion-reduce:animate-none">
        {[0, 1].map((half) => (
          <div key={half} className="flex">
            {Array.from({ length: PER_HALF }, (_, i) => (
              <Octopus key={i} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
