import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ArrowsOutSimple, ClockCounterClockwise, NotePencil, X } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { chatPath } from '@/app/organization/utils';
import { cn } from '@/utils/cn';
import { pageOf } from '../domain/openPage';
import { isAssistantShortcut } from '../domain/shortcut';
import { useAssistant, useChat, usePageChatId, useRunningIds } from '../hooks/useAssistant';
import { AssistantChat } from './AssistantChat';
import { ChatMenu } from './ChatMenu';
import { t } from '@octap/shared/i18n';

/**
 * The assistant without leaving the page (OCT-309): a round button with the OctaP mark at the bottom
 * right of every organization page, which grows into a small chat box. The page stays usable behind
 * it. Each page keeps its own chat, the last one opened or started there, and the box can open it on
 * the chat page.
 *
 * The box is always its full size: what grows is the part of it that shows (`clip-path`), from the
 * button's circle out, so nothing inside moves or wraps again on the way. Opened or closed with the
 * keyboard, it changes at once.
 */
export function AssistantBubble() {
  const button = useRef<HTMLButtonElement>(null);
  const { slug } = useOrganization();
  const { store } = useAssistant();
  const [open, setOpen] = useState(false);
  /** The chat is in the box: while open, and until it has shrunk away. */
  const [filled, setFilled] = useState(false);
  const [instant, setInstant] = useState(false);
  /** The page where "New chat" was pressed. Its chat is replaced once the new one is started. */
  const [blankPage, setBlankPage] = useState<string | null>(null);
  /**
   * The page the user last did something in the box on. Moving to another page with the box open
   * shows that page's chat, but leaves the focus on the page.
   */
  const [activePage, setActivePage] = useState<string | null>(null);
  const boxId = useId();
  const navigate = useNavigate();
  const page = pageOf(useLocation().pathname);
  const pageChatId = usePageChatId(page);
  const running = useRunningIds();

  if (blankPage !== null && blankPage !== page) setBlankPage(null);

  const chatId = blankPage === page ? null : pageChatId;
  const chat = useChat(chatId);

  const show = (atOnce: boolean) => {
    setActivePage(page);
    setInstant(atOnce);
    setFilled(true);
    setOpen(true);
  };

  const hide = (atOnce: boolean) => {
    setInstant(atOnce);
    setOpen(false);
    // Without the transition there is no end to wait for.
    if (atOnce) setFilled(false);
    setBlankPage(null);
    // Once the button can take focus again.
    requestAnimationFrame(() => button.current?.focus());
  };

  const openChat = (id: string | null) => {
    setActivePage(page);
    setBlankPage(id === null ? page : null);
    if (id !== null) store.setPageChat(page, id);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
    // A menu opened from the box closes itself; React sends its keys here too.
    if (event.target instanceof Node && event.currentTarget.contains(event.target)) hide(true);
  };

  // Ctrl+I (Cmd+I) opens the box. Already open, the message box takes the shortcut and focus.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!isAssistantShortcut(event)) return;
      event.preventDefault();
      setActivePage(page);
      setInstant(true);
      setFilled(true);
      setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page]);

  return (
    // The shadow is the wrapper's, as a clip would cut off one on the box itself.
    <div className="pointer-events-none fixed right-6 bottom-12 z-40 h-[min(40rem,calc(100dvh-8rem))] w-[min(26rem,calc(100vw-3rem))] drop-shadow-xl">
      <div
        onTransitionEnd={(event) => {
          const isOwn = event.target === event.currentTarget;
          if (isOwn && event.propertyName === 'clip-path' && !open) setFilled(false);
        }}
        className={cn(
          'pointer-events-auto relative size-full bg-base-100 ease-drawer [clip-path:inset(calc(100%-3.5rem)_0_0_calc(100%-3.5rem)_round_1.75rem)] transition-[clip-path] duration-(--motion-base)',
          {
            'duration-(--motion-slow) [clip-path:inset(0_0_0_0_round_1rem)]': open,
            'transition-none': instant,
          },
        )}
      >
        <section
          id={boxId}
          aria-label={t('assistant.assistantBubble.assistant')}
          inert={!open}
          onKeyDown={handleKeyDown}
          className="absolute inset-0 flex flex-col rounded-2xl border border-base-300"
        >
          {filled && (
            <>
              <header className="flex shrink-0 items-center gap-0.5 py-2 pr-2 pl-4">
                <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">
                  {chat?.title ?? t('assistant.assistantBubble.newChat')}
                </h2>
                <Button
                  className="btn-ghost btn-sm btn-square min-w-0"
                  aria-label={t('assistant.assistantBubble.newChat')}
                  title={t('assistant.assistantBubble.newChat')}
                  disabled={chatId === null}
                  onClick={() => openChat(null)}
                >
                  <NotePencil size={16} aria-hidden />
                </Button>
                <ChatMenu
                  currentId={chatId}
                  onSelect={openChat}
                  label={t('assistant.assistantBubble.chatHistory')}
                  className="btn btn-ghost btn-sm btn-square"
                  align="end"
                >
                  <ClockCounterClockwise size={16} aria-hidden />
                </ChatMenu>
                <Button
                  className="btn-ghost btn-sm btn-square min-w-0"
                  aria-label={t('assistant.assistantBubble.openAsAPage')}
                  title={t('assistant.assistantBubble.openAsAPage')}
                  onClick={() => navigate(chatPath(slug, chatId))}
                >
                  <ArrowsOutSimple size={16} aria-hidden />
                </Button>
                <Button
                  className="btn-ghost btn-sm btn-square min-w-0"
                  aria-label={t('assistant.assistantBubble.closeTheAssistant')}
                  title={t('assistant.assistantBubble.close')}
                  onClick={() => hide(false)}
                >
                  <X size={16} aria-hidden />
                </Button>
              </header>
              <div className="flex min-h-0 flex-1 flex-col">
                <AssistantChat
                  key={chatId ?? 'new'}
                  chatId={chatId}
                  onOpenChat={openChat}
                  page={page}
                  compact
                  focusOnOpen={activePage === page}
                />
              </div>
            </>
          )}
        </section>

        {/* Covers the box while it is a circle, and fades off it as it grows. */}
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-0 bg-primary transition-opacity duration-(--motion-base)',
            { 'opacity-0': open, 'transition-none': instant },
          )}
        />
        <button
          ref={button}
          type="button"
          inert={open}
          onClick={(event) => show(event.detail === 0)}
          aria-label={t('assistant.assistantBubble.askTheAssistant')}
          aria-expanded={open}
          aria-controls={boxId}
          aria-keyshortcuts="Control+I Meta+I"
          title={t('assistant.assistantBubble.askTheAssistantCtrlI')}
          className={cn(
            'group absolute right-0 bottom-0 flex size-14 cursor-pointer items-center justify-center rounded-full outline-none transition-opacity duration-(--motion-fast) focus-visible:ring-4 focus-visible:ring-primary-content focus-visible:ring-inset',
            { 'pointer-events-none opacity-0': open, 'transition-none': instant },
          )}
        >
          <img
            src="/icons/logo_dark.png"
            alt=""
            className="size-8 transition-[scale] duration-(--motion-press) ease-enter group-active:scale-90"
          />
        </button>
      </div>
      {running.size > 0 && !open && (
        // Still answering while the box is closed.
        <span
          role="status"
          aria-label={t('assistant.assistantBubble.theAssistantIsAnswering')}
          className="absolute right-0 bottom-11 size-3 animate-pulse rounded-full bg-info ring-2 ring-base-100"
        />
      )}
    </div>
  );
}
