import { createContext } from 'react';
import type { ChatStore } from '../data/chatStore';
import type { OpenPage } from '../domain/openPage';

export interface SendOptions {
  /** Asks the question at this turn again: it and everything after it are replaced. */
  from?: number;
  /** The message is the chat's draft, which clears once it is sent. */
  fromDraft?: boolean;
  /** The page the user has open, for what the question leaves out. */
  page?: OpenPage;
}

export interface Assistant {
  store: ChatStore;
  /**
   * Asks `text` in a chat, or in a new one (`null`). Returns the chat's id at once, or `null` when
   * there is nothing to ask or an answer is already on its way there.
   */
  send: (chatId: string | null, text: string, options?: SendOptions) => string | null;
}

export const AssistantContext = createContext<Assistant | null>(null);
