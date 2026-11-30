import { createContext } from 'react';

/**
 * Opens a member in the member side panel. `AssistantProvider` provides it, so a members block can
 * open someone without leaving the conversation; without it, the rows are plain text.
 */
export const OpenMemberContext = createContext<((memberId: string) => void) | null>(null);

/**
 * Asks a question in the chat the answer is in. Only the latest answer has it, and only once it is
 * done; without it, suggested questions aren't shown.
 */
export const AskContext = createContext<((question: string) => void) | null>(null);
