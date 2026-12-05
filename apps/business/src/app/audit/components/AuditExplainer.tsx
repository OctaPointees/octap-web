import { useState } from 'react';
import { ShieldCheck, X } from 'phosphor-react';

const storageKey = 'octap.business.audit-explained';

function seen() {
  try {
    return localStorage.getItem(storageKey) === '1';
  } catch {
    return false;
  }
}

/** What the page is for, said once: it stays away after it is dismissed. */
export function AuditExplainer() {
  const [hidden, setHidden] = useState(seen);
  if (hidden) return null;
  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      /* Shown again next visit, which is harmless. */
    }
  };
  return (
    <div role="note" className="alert alert-info alert-soft items-start text-sm">
      <ShieldCheck size={22} weight="duotone" aria-hidden />
      <p>
        Every day OctaP seals your records on a public ledger. If anything changes afterwards, a
        check shows it. Give the file to your auditor; they can check it without trusting OctaP.
      </p>
      <button
        type="button"
        className="btn btn-ghost btn-xs btn-square"
        aria-label="Got it"
        onClick={dismiss}
      >
        <X size={14} aria-hidden />
      </button>
    </div>
  );
}
