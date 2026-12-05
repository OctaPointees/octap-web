import { useEffect, useState } from 'react';
import { CaretDown, Info } from 'phosphor-react';

const SEEN_KEY = 'octap.ledger-explainer.seen';

/** Whether this browser has seen the explainer. Storage may be off: then it shows every time. */
function seenBefore(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Nothing to remember it in: it opens again next time, which is harmless.
  }
}

/**
 * "What is the public ledger?" Open the first time a browser shows evidence, folded away after
 * that, and always one click away. It doesn't repeat itself on every screen.
 */
export function LedgerExplainer() {
  const [open, setOpen] = useState(() => !seenBefore());
  useEffect(markSeen, []);
  return (
    <details
      className="group rounded-box border border-base-300 bg-base-200/40 text-sm"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-medium">
        <Info size={16} aria-hidden />
        What is the public ledger?
        <CaretDown
          size={14}
          className="ml-auto transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="flex flex-col gap-2 px-3 pb-3 opacity-80">
        <p>
          OctaP keeps points, vouchers and program rules on Sui, a public ledger: a shared record
          that anyone can read and that no single company runs.
        </p>
        <p>
          Once something is written there, nobody can change or delete it, not the store and not
          OctaP. So you don&apos;t have to take our word for it: you can look the record up
          yourself.
        </p>
      </div>
    </details>
  );
}
