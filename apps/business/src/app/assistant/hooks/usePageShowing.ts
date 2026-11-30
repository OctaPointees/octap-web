import { useEffect, useSyncExternalStore } from 'react';

interface PageShowing {
  /** For the assistant. */
  text: string;
  /** For the user, above the message box. */
  label: string;
}

/** What the open page shows, kept outside React: pages set it, the assistant reads it. */
let showing: PageShowing | null = null;
const listeners = new Set<() => void>();

function set(next: PageShowing | null) {
  showing = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Tells the assistant what this page shows, such as its period or filters, for as long as it is open.
 * The text goes to OpenAI with a question, so leave out what the user typed, like a name they searched.
 * `label` is the same for the user to read, where the text is too exact for that.
 */
export function useTellAssistant(text: string | null, label: string | null = text) {
  useEffect(() => {
    if (text === null) return;
    set({ text, label: label ?? text });
    return () => set(null);
  }, [text, label]);
}

/** What the open page says it shows. */
export function usePageShowing(): PageShowing | null {
  return useSyncExternalStore(subscribe, () => showing);
}
