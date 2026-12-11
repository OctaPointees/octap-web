import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import type { Icon } from 'phosphor-react';

export interface Heading {
  title: ReactNode;
  description?: ReactNode;
  /** Beside the title; the open page's sidebar icon when left out. */
  icon?: Icon;
}

// Two contexts, so a page that sets its heading doesn't re-render when the heading changes.
const HeadingContext = createContext<Heading | null>(null);
const SetHeadingContext = createContext<(heading: Heading | null) => void>(() => {});

/** Holds the open page's title and description for the toolbar. `PortalFrame` provides it. */
export function HeadingProvider({ children }: { children: ReactNode }) {
  const [heading, setHeading] = useState<Heading | null>(null);
  return (
    <SetHeadingContext.Provider value={setHeading}>
      <HeadingContext.Provider value={heading}>{children}</HeadingContext.Provider>
    </SetHeadingContext.Provider>
  );
}

/** The open page's heading, for the toolbar; null when the page set none. */
export const useHeading = () => useContext(HeadingContext);

/**
 * Puts the page's title and description in the toolbar, freeing the page for its content. The page
 * keeps its `h1` for screen readers, hidden from view since the toolbar shows it.
 */
export function PageHeading({ title, description, icon }: Heading) {
  const setHeading = useContext(SetHeadingContext);
  useLayoutEffect(() => {
    setHeading({ title, description, icon });
  }, [setHeading, title, description, icon]);
  // Cleared only when the page goes, so a re-render never blanks the toolbar for a frame.
  useLayoutEffect(() => () => setHeading(null), [setHeading]);
  return <h1 className="sr-only">{title}</h1>;
}
