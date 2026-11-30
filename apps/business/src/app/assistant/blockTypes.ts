import { createContext } from 'react';

/** The fenced-block languages the panel draws (see `blocks.tsx`). */
export const BLOCK_LANGUAGES = [
  'octap-stats',
  'octap-chart',
  'octap-table',
  'octap-members',
] as const;
export type BlockLanguage = (typeof BLOCK_LANGUAGES)[number];

export const isBlockLanguage = (language: string): language is BlockLanguage =>
  (BLOCK_LANGUAGES as readonly string[]).includes(language);

/**
 * Opens a member in the member side panel. The assistant panel provides it, so a members block can
 * open someone without leaving the conversation; without it, the rows are plain text.
 */
export const OpenMemberContext = createContext<((memberId: string) => void) | null>(null);
