import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Browser, X } from 'phosphor-react';
import { cn } from '@/utils/cn';
import { ChatMessages } from './ChatMessages';
import type { SendOptions } from '../context/AssistantContext';
import type { ChatThread } from '../data/chatStore';
import { openPage, PAGE_LABELS } from '../domain/openPage';
import { usePageShowing } from '../hooks/usePageShowing';
import { Composer } from './Composer';
import { DotField } from './DotField';
import { NoticeTab, type Notice } from './MessageParts';
import { useAssistant, useChat, useDraft, useSaveFailed, useThread } from '../hooks/useAssistant';
import { OctopusParade } from './OctopusParade';
import { Welcome } from './Welcome';
import { t } from '@octap/shared/i18n';

interface AssistantChatProps {
  /** The chat to show; `null` for a new one. Give it as the `key` too, so each chat starts fresh. */
  chatId: string | null;
  /** Opens another chat: the one a first question started, or a fork. */
  onOpenChat: (id: string) => void;
  /** The page the chat is open beside, which its questions may be about; null on the chat page. */
  page?: string | null;
  /** For the small chat box: tighter spacing, and the message box always at the bottom. */
  compact?: boolean;
  /** Puts the cursor in the message box when the chat opens. */
  focusOnOpen?: boolean;
}

/** How close to the bottom still counts as reading the latest, in pixels. */
const NEAR_BOTTOM = 80;

/**
 * What to say above the message box, one thing at a time: an error first, then a cut-off answer,
 * then why the last answer stopped early, then how the chat is kept.
 */
function noticeFor(thread: ChatThread, isArchived: boolean, saveFailed: boolean): Notice | null {
  if (thread.error) return { tone: 'error', text: thread.error };
  if (thread.interrupted)
    return {
      tone: 'warning',
      text: t('assistant.assistantChat.theLastAnswerWasCutOff'),
    };
  if (thread.note) return { tone: 'info', text: thread.note };
  if (saveFailed)
    return {
      tone: 'warning',
      text: t('assistant.assistantChat.couldntSaveTheLatest'),
    };
  if (isArchived)
    return { tone: 'info', text: t('assistant.assistantChat.thisChatIsArchivedSendingA') };
  return null;
}

/** One assistant chat, filling its container: on the chat page and in the bubble's box. */
export function AssistantChat({
  chatId,
  onOpenChat,
  page = null,
  compact = false,
  focusOnOpen = true,
}: AssistantChatProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const { send } = useAssistant();
  /** Scrolled to (near) the end, so new text should keep it there. */
  const [atBottom, setAtBottom] = useState(true);
  /** The page the user said not to use. Another page is used again. */
  const [leftOut, setLeftOut] = useState<string | null>(null);
  const showing = usePageShowing();
  const chat = useChat(chatId);
  const thread = useThread(chatId);
  const draft = useDraft(chatId);
  const saveFailed = useSaveFailed();

  const isStarted = chatId !== null && (thread.turns.length > 0 || thread.streaming);
  const notice = noticeFor(thread, !!chat?.archived, saveFailed);

  const usedPage =
    page !== null && page !== leftOut ? openPage(page, showing?.text ?? null) : undefined;

  const ask = (text: string, options: SendOptions = {}) => {
    const id = send(chatId, text, { ...options, page: usedPage });
    if (!id) return;
    // Asking always shows the new answer.
    setAtBottom(true);
    if (id !== chatId) onOpenChat(id);
  };

  const handleScroll = () => {
    const element = scroller.current;
    if (!element) return;
    setAtBottom(element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM);
  };

  const jumpToLatest = () => {
    const element = scroller.current;
    element?.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
  };

  // Follow the answer as it grows, unless the user has scrolled up to read.
  useEffect(() => {
    const element = scroller.current;
    if (element && atBottom) element.scrollTop = element.scrollHeight;
  }, [thread.turns, thread.activity, atBottom]);

  const composer = (
    <div className="w-full">
      {usedPage && (
        <div className="mb-1.5 flex max-w-full items-center gap-1.5 px-2 text-xs opacity-70">
          <Browser size={14} className="shrink-0" aria-hidden />
          <span className="min-w-0 truncate" title={showing?.label}>
            {t('assistant.assistantChat.aboutValue', {
              value: PAGE_LABELS[usedPage.name],
            })}
            {showing && `: ${showing.label}`}
          </span>
          <button
            type="button"
            aria-label={t('assistant.assistantChat.askWithoutThisPage')}
            title={t('assistant.assistantChat.askWithoutThisPage')}
            onClick={() => setLeftOut(usedPage.name)}
            className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none hover:bg-base-300 focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X size={12} aria-hidden />
          </button>
        </div>
      )}
      {notice && <NoticeTab notice={notice} />}
      <Composer
        chatId={chatId}
        streaming={thread.streaming}
        focusOnOpen={focusOnOpen}
        onSend={() => ask(draft, { fromDraft: true })}
      />
    </div>
  );

  // Behind the message box, at rest until the assistant is answering. It fades out above, under the
  // messages, and below, so the small print stays readable.
  const dots = (
    <DotField
      active={thread.streaming}
      className={cn(
        'absolute inset-x-0 bottom-0 -z-1 w-full mask-[linear-gradient(to_top,transparent,#000_45%,transparent)]',
        { 'h-64': !compact, 'h-44': compact },
      )}
    />
  );

  // An existing chat whose turns are still on their way from Core: nothing to show or ask in yet.
  if (chatId !== null && !thread.loaded && !thread.error)
    return (
      <div className="flex flex-1 items-center justify-center py-6">
        <OctopusParade label={t('assistant.assistantChat.loadingThisChat')} />
      </div>
    );

  if (!isStarted)
    return (
      <div className="relative isolate flex min-h-0 flex-1 flex-col">
        {dots}
        <Welcome onAsk={(question) => ask(question)} page={page} compact={compact}>
          {composer}
        </Welcome>
      </div>
    );

  return (
    <div className="relative isolate flex min-h-0 flex-1 flex-col">
      {dots}
      <div
        ref={scroller}
        onScroll={handleScroll}
        // `relative`, so anything positioned in a message scrolls with it.
        className="scrollbar-thin relative min-h-0 flex-1 overflow-y-auto"
      >
        <div
          // Half the dots' height below the last message, so it rests clear of where they are strong.
          className={cn('mx-auto max-w-3xl px-4', {
            'pt-8 pb-32': !compact,
            'pt-4 pb-22': compact,
          })}
        >
          <ChatMessages chatId={chatId} thread={thread} onAsk={ask} onOpenChat={onOpenChat} />
        </div>
      </div>
      <div
        className={cn('relative mx-auto w-full max-w-3xl pt-1 pb-3', {
          'px-4': !compact,
          'px-3': compact,
        })}
      >
        {!atBottom && (
          // Floats above the input while reading back up.
          <button
            type="button"
            onClick={jumpToLatest}
            className="absolute -top-11 left-1/2 z-20 flex -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full border border-base-300 bg-base-100 px-3 py-1.5 text-xs shadow-md outline-none hover:bg-base-200 focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowDown size={14} aria-hidden />
            {thread.streaming
              ? t('assistant.assistantChat.newTextBelow')
              : t('assistant.assistantChat.jumpToLatest')}
          </button>
        )}
        {composer}
        <p className="mt-2 text-center text-xs opacity-50">
          {t('assistant.assistantChat.octapAssistantPoweredByOpenaiThe')}
        </p>
      </div>
    </div>
  );
}
