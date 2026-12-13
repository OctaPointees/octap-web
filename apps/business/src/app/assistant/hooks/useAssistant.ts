import { useContext, useEffect, useSyncExternalStore } from 'react';
import { AssistantContext, type Assistant } from '../context/AssistantContext';
import type { ChatMeta } from '../data/conversation';
import type { ChatStore, ChatThread } from '../data/chatStore';

export function useAssistant(): Assistant {
  const assistant = useContext(AssistantContext);
  if (!assistant) throw new Error('useAssistant() must be used inside AssistantProvider.');
  return assistant;
}

function useChatStore<T>(read: (store: ChatStore) => T): T {
  const { store } = useAssistant();
  return useSyncExternalStore(store.subscribe, () => read(store));
}

/** Every chat, newest first. */
export const useChats = (): ChatMeta[] => useChatStore((store) => store.chats);

export const useChat = (id: string | null): ChatMeta | undefined =>
  useChatStore((store) => store.chat(id));

/** A chat's turns, read from Core when it opens. */
export function useThread(id: string | null): ChatThread {
  const { store } = useAssistant();
  useEffect(() => {
    if (id !== null) void store.load(id);
  }, [store, id]);
  return useChatStore((store) => store.thread(id));
}

/** Whether the list of chats has come from Core yet. */
export const useChatsState = (): ChatStore['listState'] => useChatStore((store) => store.listState);

export const useDraft = (id: string | null): string => useChatStore((store) => store.draft(id));

/** The chats with a message being typed. */
export const useDraftIds = (): ReadonlySet<string> => useChatStore((store) => store.drafts);

/** The chats an answer is arriving in. */
export const useRunningIds = (): ReadonlySet<string> => useChatStore((store) => store.running);

export const useSaveFailed = (): boolean => useChatStore((store) => store.saveFailed);

/** The chat of a dashboard page, or `null` when it has none. */
export const usePageChatId = (page: string): string | null =>
  useChatStore((store) => store.pageChat(page));
