import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useQueryClient } from '@tanstack/react-query';
import { MemberPanel } from '@/app/members/components/MemberPanel';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { OpenMemberContext } from '@/components/assistant/contexts';
import { ChatStore } from '../data/chatStore';
import { coreChats } from '../data/coreChats';
import { chatScope, readConfirmation, type AssistantConfirmation } from '../data/conversation';
import {
  MAY_HAVE_BEEN_MADE,
  confirmChange,
  publishedVoucherOf,
  stateAt,
  voucherOf,
} from '../data/confirmations';
import { toolLabel } from '../domain/labels';
import {
  AssistantRequestError,
  assistantErrorMessage,
  streamAssistant,
  type AssistantStopReason,
} from '../data/stream';
import { AssistantContext, type Assistant, type SendOptions } from './AssistantContext';
import { t } from '@octap/shared/i18n';

/** Why an answer may be incomplete, shown above the input. A complete answer needs no note. */
const STOP_NOTES: Record<Exclude<AssistantStopReason, 'complete'>, string> = {
  get tool_limit() {
    return t('assistant.assistantProvider.thisNeededMoreLookupsThanOne');
  },
  get length() {
    return t('assistant.assistantProvider.theAnswerWasCutOffAt');
  },
  get refused() {
    return t('assistant.assistantProvider.theAssistantDeclinedToAnswerThat');
  },
};

/** `localStorage`, or `null` where the browser refuses it. */
function localStore(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Runs `work` while this tab alone holds the chat, so two tabs never answer in the same one and
 * overwrite each other. False when another tab holds it. The browser lets go if the tab closes;
 * without Web Locks (plain HTTP) there is nothing to hold and it just runs.
 */
async function holdingChat(name: string, work: () => Promise<void>): Promise<boolean> {
  if (!navigator.locks) {
    await work();
    return true;
  }
  return navigator.locks.request(name, { ifAvailable: true }, async (lock) => {
    if (!lock) return false;
    await work();
    return true;
  });
}

/**
 * The organization's assistant chats (OCT-309), for the chat page and the bubble alike. Answers
 * stream from Core (OCT-308), which reads the organization with the user's own access. Mounted in
 * the organization's layout, so moving between pages and chats doesn't cut an answer off.
 */
export function AssistantProvider({ children }: { children: ReactNode }) {
  const { api, apiBaseUrl, getAccessToken, identity, refresh } = useAuth();
  const queries = useQueryClient();
  const { organizationId } = useOrganization();
  // The layout remounts for another organization, and signing in as someone else goes through the
  // sign-in page, so one store serves the whole mount.
  const [store] = useState(
    () =>
      new ChatStore(
        localStore(),
        chatScope(identity?.user.id ?? 'signed-out', organizationId),
        coreChats(api, organizationId),
      ),
  );
  // A member opened from an answer. The id stays while the panel slides away, like on Members.
  const [memberId, setMemberId] = useState<string | null>(null);
  const [memberOpen, setMemberOpen] = useState(false);

  const openMember = useCallback((id: string) => {
    setMemberId(id);
    setMemberOpen(true);
  }, []);

  const send = useCallback(
    (chatId: string | null, text: string, { from, fromDraft, page }: SendOptions = {}) => {
      const message = text.trim();
      if (!message || (chatId !== null && !store.chat(chatId))) return null;
      const id = chatId ?? store.create(message);
      const controller = store.startRun(id);
      if (!controller) return null;
      if (fromDraft) store.setDraft(chatId, '');

      const answer = async () => {
        const history = store.ask(id, message, from);
        try {
          await streamAssistant({
            apiBaseUrl,
            token: getAccessToken(),
            organizationId,
            chatId: id,
            page,
            message,
            history,
            signal: controller.signal,
            onEvent: (event) => {
              switch (event.type) {
                case 'text':
                  store.appendAnswer(id, event.text);
                  break;
                case 'tool':
                  store.startTool(
                    id,
                    event.name,
                    event.id,
                    t('assistant.assistantProvider.readingDataName', {
                      name: toolLabel(event.name),
                    }),
                  );
                  break;
                case 'tool_done':
                  store.endTool(id, event.name, event.id, false);
                  break;
                case 'tool_error':
                  store.endTool(id, event.name, event.id, true);
                  store.patch(id, {
                    activity: t('assistant.assistantProvider.couldntReadName', {
                      name: toolLabel(event.name),
                    }),
                  });
                  break;
                case 'refusal':
                  store.patch(id, { note: STOP_NOTES.refused });
                  break;
                case 'done':
                  if (event.reason !== 'complete')
                    store.patch(id, { note: STOP_NOTES[event.reason] });
                  break;
                case 'confirmation': {
                  // Checked like a saved card: a malformed event shows no card rather than a broken one.
                  const card = readConfirmation({ ...event.confirmation, state: 'pending' });
                  if (card) store.addConfirmation(id, card);
                  break;
                }
                case 'error':
                  store.patch(id, { error: event.message });
                  break;
              }
            },
          });
        } catch (cause) {
          if (controller.signal.aborted)
            store.patch(id, { note: t('assistant.assistantProvider.stopped') });
          else {
            store.patch(id, { error: assistantErrorMessage(cause) });
            // Asking who is signed in ends an expired session as expired. Signing out here would
            // count as the user's own sign-out, which clears their drafts.
            if (cause instanceof AssistantRequestError && cause.status === 401)
              refresh().catch(() => {});
          }
        } finally {
          // Before the chat is let go, so another tab starts from the finished answer.
          store.endRun(id, true);
        }
      };

      // Not asked after all: the message goes back to the box it came from.
      const refuse = (error: string) => {
        store.endRun(id, false);
        store.patch(id, { error });
        if (fromDraft && !store.draft(id)) store.setDraft(id, text);
      };
      holdingChat(`${store.scope}${id}`, answer).then(
        (held) => {
          if (!held) refuse(t('assistant.assistantProvider.thisChatIsBeingAnsweredIn'));
        },
        (cause) => refuse(assistantErrorMessage(cause)),
      );
      return id;
    },
    [store, apiBaseUrl, getAccessToken, organizationId, refresh],
  );

  const confirm = useCallback(
    async (chatId: string, card: AssistantConfirmation) => {
      const { confirmationId } = card;
      // Past its expiry: expired, or, when an earlier press may have reached Core, maybe made.
      const now = stateAt(card, Date.now());
      if (now === 'expired' || now === 'unknown') {
        store.changeConfirmation(
          chatId,
          confirmationId,
          now === 'unknown' ? { state: now, message: MAY_HAVE_BEEN_MADE() } : { state: now },
        );
        return;
      }
      const outcome = await confirmChange({ apiBaseUrl, token: getAccessToken(), card });
      switch (outcome.kind) {
        case 'done':
          store.changeConfirmation(chatId, confirmationId, {
            state: 'done',
            message: undefined,
            ...(voucherOf(card, outcome.answer)
              ? { resultId: voucherOf(card, outcome.answer) }
              : {}),
            // Core only queued it: the card follows the worker until the terms are on-chain.
            ...(publishedVoucherOf(card) ? { chain: 'publishing' as const } : {}),
          });
          // The change shows on every page that lists it.
          void queries.invalidateQueries();
          break;
        case 'signed-out':
          // An expired sign-in: renew it and let the user press Confirm again; the change waits.
          void refresh();
          store.changeConfirmation(chatId, confirmationId, {
            state: 'pending',
            message: t('assistant.assistantProvider.yourSignInExpiredPressConfirm'),
          });
          break;
        case 'retry':
          store.changeConfirmation(chatId, confirmationId, {
            state: 'pending',
            message: outcome.message,
            sent: true,
          });
          break;
        default:
          store.changeConfirmation(chatId, confirmationId, {
            state: outcome.kind,
            message: outcome.message,
          });
          // Refused by the route (a code taken, a persona), Core keeps the change pending so a press
          // shows the reason again. This card can't send it any more: drop it.
          if (outcome.kind === 'failed')
            void unwrap(api.console.cancelConfirmation({ organizationId, confirmationId })).catch(
              () => undefined,
            );
      }
    },
    [store, apiBaseUrl, getAccessToken, refresh, queries, api, organizationId],
  );

  const cancel = useCallback(
    async (chatId: string, card: AssistantConfirmation) => {
      store.changeConfirmation(chatId, card.confirmationId, { state: 'cancelled' });
      // Already made, cancelled or expired (404) is fine: the card is inactive either way, and a change
      // Core still holds can't be made without this card, and expires within 5 minutes.
      await unwrap(
        api.console.cancelConfirmation({ organizationId, confirmationId: card.confirmationId }),
      ).catch(() => undefined);
    },
    [store, api, organizationId],
  );

  const value = useMemo<Assistant>(
    () => ({ store, send, confirm, cancel }),
    [store, send, confirm, cancel],
  );

  // Leaving the organization (or the app) stops the answers in progress.
  useEffect(() => store.open(), [store]);

  // Back on the tab: chats started, changed or deleted in another tab or browser show up.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void store.refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [store]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea === localStore()) store.handleStorage(event.key);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [store]);

  return (
    <AssistantContext.Provider value={value}>
      <OpenMemberContext.Provider value={openMember}>{children}</OpenMemberContext.Provider>
      {/* Opens over the bubble's box or the chat page, which stay as they are underneath. */}
      <MemberPanel open={memberOpen} memberId={memberId} onClose={() => setMemberOpen(false)} />
    </AssistantContext.Provider>
  );
}
