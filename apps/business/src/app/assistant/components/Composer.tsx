import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, Stop } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { cn } from '@/utils/cn';
import { MAX_MESSAGE_CHARS } from '../data/conversation';
import { isAssistantShortcut } from '../domain/shortcut';
import { useAssistant, useDraft } from '../hooks/useAssistant';
import { t } from '@octap/shared/i18n';

interface ComposerProps {
  /** The chat the message goes to; `null` for a new one. Its unsent message is kept with it. */
  chatId: string | null;
  streaming: boolean;
  /** Puts the cursor in the box when it appears. */
  focusOnOpen: boolean;
  onSend: () => void;
}

/**
 * The message box. What is typed is saved on every change, per chat, so leaving the chat, the page
 * or the browser doesn't lose it.
 */
export function Composer({ chatId, streaming, focusOnOpen, onSend }: ComposerProps) {
  const input = useRef<HTMLTextAreaElement>(null);
  // As it was when the box appeared: a later change is no reason to move the focus.
  const [focusFirst] = useState(focusOnOpen);
  const { store } = useAssistant();
  const draft = useDraft(chatId);

  const isEmpty = !draft.trim();

  // The input grows with what is typed: measured at its natural height each change. Its CSS caps it
  // at a few lines, after which it scrolls.
  useLayoutEffect(() => {
    const element = input.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [draft]);

  // Opening a chat puts the cursor at the end of its draft, ready to type.
  useEffect(() => {
    if (!focusFirst) return;
    const frame = requestAnimationFrame(() => {
      const element = input.current;
      element?.focus();
      element?.setSelectionRange(element.value.length, element.value.length);
    });
    return () => cancelAnimationFrame(frame);
  }, [focusFirst]);

  // Where the box is already on screen, the assistant's shortcut goes to it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!isAssistantShortcut(event)) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <form
      // Above the notice tab, whose bottom tucks under it.
      className="relative z-10 flex w-full items-end gap-1 rounded-4xl border border-base-300 bg-base-100 p-2 shadow-sm transition-colors focus-within:border-base-content/30"
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
    >
      <textarea
        ref={input}
        aria-label={t('assistant.composer.yourQuestion')}
        // Grows with the text (see the effect above) up to a few lines, then scrolls.
        className="scrollbar-thin max-h-40 min-h-9 flex-1 resize-none self-center bg-transparent px-4 py-2 text-sm leading-5 outline-none placeholder:opacity-50"
        rows={1}
        maxLength={MAX_MESSAGE_CHARS}
        placeholder={t('assistant.composer.askAboutYourProgram')}
        value={draft}
        onChange={(event) => store.setDraft(chatId, event.target.value)}
        onKeyDown={(event) => {
          // Enter sends; Shift+Enter starts a new line. While an input method is composing a word,
          // as with Vietnamese, Enter only confirms it.
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onSend();
        }}
      />
      {streaming ? (
        <Button
          className="btn-circle btn-sm size-9"
          aria-label={t('assistant.composer.stop')}
          title={t('assistant.composer.stop')}
          onClick={() => chatId !== null && store.stop(chatId)}
        >
          <Stop weight="fill" aria-hidden />
        </Button>
      ) : (
        // Appears once there is something to send, growing in from nothing.
        <Button
          type="submit"
          aria-label={t('assistant.composer.send')}
          title={t('assistant.composer.send')}
          disabled={isEmpty}
          className={cn(
            'btn-primary btn-circle btn-sm size-9 text-lg transition-[scale,opacity] duration-(--motion-base) ease-enter',
            { 'pointer-events-none scale-50 opacity-0': isEmpty },
          )}
        >
          <ArrowUp weight="bold" aria-hidden />
        </Button>
      )}
    </form>
  );
}
