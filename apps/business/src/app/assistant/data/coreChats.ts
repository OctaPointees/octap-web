import type { OctapClient } from '@octap/internal-sdk';
import { unwrap } from '@octap/shared/authentication';
import type { ChatRemote } from './chatStore';

/** The most chats Core lists at once; older ones are not shown. */
const LIST_LIMIT = 100;

/** The signed-in user's chats in one organization, kept by Core (`.../assistant/chats`). */
export function coreChats(api: OctapClient, organizationId: string): ChatRemote {
  return {
    list: async () =>
      (await unwrap(api.console.listChats({ organizationId, limit: LIST_LIMIT }))).items,
    load: async (chatId) => (await unwrap(api.console.getChat({ organizationId, chatId }))).turns,
    saveDetails: async ({ id, title, archived, createdAt, updatedAt }) => {
      await unwrap(
        api.console.saveChatDetails({
          organizationId,
          chatId: id,
          body: { title, archived, createdAt, updatedAt },
        }),
      );
    },
    saveTurns: async (chatId, from, turns) => {
      await unwrap(api.console.saveChatTurns({ organizationId, chatId, body: { from, turns } }));
    },
    remove: async (chatId) => {
      await unwrap(api.console.deleteChat({ organizationId, chatId }));
    },
  };
}
