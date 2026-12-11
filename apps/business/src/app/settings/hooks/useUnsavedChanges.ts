import { createContext, useCallback, useContext, useEffect, useId, useState } from 'react';

type Report = (formId: string, dirty: boolean) => void;

/** How a settings form tells the settings layout it has changes nobody saved. */
export const UnsavedChangesContext = createContext<Report | null>(null);

/**
 * The settings layout's side: which forms have unsaved changes, and the function they report to.
 * A form that unmounts stops counting.
 */
export function useUnsavedChangesTracker() {
  const [dirty, setDirty] = useState<ReadonlySet<string>>(() => new Set());
  const report = useCallback<Report>(
    (formId, isDirty) =>
      setDirty((current) => {
        if (current.has(formId) === isDirty) return current;
        const next = new Set(current);
        if (isDirty) next.add(formId);
        else next.delete(formId);
        return next;
      }),
    [],
  );
  return { report, hasUnsaved: dirty.size > 0 };
}

/** A form's side: reports whether it has unsaved changes. Does nothing outside the settings. */
export function useReportUnsaved(dirty: boolean) {
  const report = useContext(UnsavedChangesContext);
  const formId = useId();
  useEffect(() => {
    report?.(formId, dirty);
    return () => report?.(formId, false);
  }, [report, formId, dirty]);
}
