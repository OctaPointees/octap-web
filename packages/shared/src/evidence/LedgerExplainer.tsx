import { useEffect, useState } from 'react';
import { CaretDown, Info } from 'phosphor-react';
import { t } from '../i18n';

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
 * "How is this verified?" Open the first time a browser shows evidence, folded away after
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
        {t('evidence.ledgerExplainer.howIsThisVerified')}
        <CaretDown
          size={14}
          className="ml-auto transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="flex flex-col gap-2 px-3 pb-3 opacity-80">
        <p>{t('evidence.ledgerExplainer.octapRecordsPointsVouchersAndProgram')}</p>
        <p>{t('evidence.ledgerExplainer.anyoneCanLookARecordUp')}</p>
      </div>
    </details>
  );
}
