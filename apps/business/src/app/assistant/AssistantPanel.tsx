import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowsIn, ArrowsOut, Plus, Stop } from 'phosphor-react';
import { useAuth } from '@octap/shared/authentication';
import { Button, SidePanel } from '@octap/shared/components';
import { Loader } from '@/components/shared/Loader';
import { MemberPanel } from '@/app/members/components/MemberPanel';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { cn } from '@/utils/cn';
import { AnswerActivity } from './AnswerActivity';
import { toolLabel } from './labels';
import { AnswerMarkdown } from './AnswerMarkdown';
import { AnswerActions, NoticeTab, UserMessage, type Notice } from './MessageParts';
import { useNow } from './time';
import { OpenMemberContext } from './blockTypes';
import { MAX_MESSAGE_CHARS } from './conversation';
import {
  AssistantRequestError,
  assistantErrorMessage,
  streamAssistant,
  type AssistantStopReason,
} from './stream';
import { useAssistantConversation } from './useAssistantConversation';

/** Why an answer may be incomplete, shown under it. A complete answer needs no note. */
const STOP_NOTES: Record<Exclude<AssistantStopReason, 'complete'>, string> = {
  tool_limit: 'This needed more lookups than one answer allows. Try a narrower question.',
  length: 'The answer was cut off at its length limit.',
  refused: 'The assistant declined to answer that.',
};

/** Questions to start from, shown while the conversation is empty, for the user's role. */
const STARTERS = {
  owner: [
    'How many points were earned this week?',
    'Which members have points but never redeemed?',
    'Which vouchers close in the next 7 days?',
    "Summarize my newest member's activity",
  ],
  developer: [
    'Check my API keys',
    'Are my webhooks delivering?',
    'Show the last failed webhook deliveries',
    'Which vouchers close in the next 7 days?',
  ],
};

/**
 * Ctrl+I, or Cmd+I on a Mac, opens the assistant from anywhere in the organization. Ctrl+K is the
 * page search's (MainToolbar).
 */
const isOpenShortcut = (event: KeyboardEvent) =>
  event.key.toLowerCase() === 'i' && (event.metaKey || event.ctrlKey) && !event.altKey;

/** How close to the bottom still counts as reading the latest, in pixels. */
const NEAR_BOTTOM = 80;

/**
 * The dashboard assistant (OCT-309): a round button with the OctaP mark at the bottom right of
 * every organization page, which opens the conversation in a side panel. Answers stream from Core
 * (OCT-308), which reads the organization with the user's own access. Mounted in the organization's
 * layout, so moving between pages keeps the conversation and doesn't cut an answer off.
 */
export function AssistantPanel() {
  const { apiBaseUrl, getAccessToken, signOut } = useAuth();
  const { organizationId, organization, owner } = useOrganization();
  const conversation = useAssistantConversation();
  const starters = owner ? STARTERS.owner : STARTERS.developer;
  const [open, setOpen] = useState(false);
  // A member opened from an answer. The id stays while the panel slides away, like on Members.
  const [memberId, setMemberId] = useState<string | null>(null);
  const [memberOpen, setMemberOpen] = useState(false);
  const openMember = useCallback((id: string) => {
    setMemberId(id);
    setMemberOpen(true);
  }, []);
  const [draft, setDraft] = useState('');
  /** What the assistant is doing right now, such as reading with a tool. */
  const [activity, setActivity] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  /** The panel at full width, for wide tables and charts. */
  const [expanded, setExpanded] = useState(false);
  /** The conversation is scrolled to (near) its end, so new text should keep it there. */
  const [atBottom, setAtBottom] = useState(true);

  // The input grows with what is typed: measured at its natural height each change. Its CSS caps it
  // at a few lines, after which it scrolls.
  useLayoutEffect(() => {
    const element = input.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [draft, open]);

  // Watch the panel's scrolling: reading back up stops the conversation following new text.
  useEffect(() => {
    if (!open) return;
    let body: HTMLElement | null = null;
    const check = () => {
      if (body) setAtBottom(body.scrollHeight - body.scrollTop - body.clientHeight < NEAR_BOTTOM);
    };
    // The body mounts with the dialog, a frame after `open`.
    const frame = requestAnimationFrame(() => {
      body = end.current?.closest<HTMLElement>('[data-panel-body]') ?? null;
      body?.addEventListener('scroll', check, { passive: true });
      check();
    });
    return () => {
      cancelAnimationFrame(frame);
      body?.removeEventListener('scroll', check);
    };
  }, [open]);

  const jumpToLatest = useCallback(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, []);

  // Follow the answer as it grows, unless the user has scrolled up to read.
  useEffect(() => {
    if (open && atBottom) end.current?.scrollIntoView({ block: 'end' });
  }, [open, conversation.turns, activity, atBottom]);

  // Opening puts the cursor in the input, ready to type.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  // Ctrl+I (Cmd+I) opens the assistant; Esc closes it (the dialog handles that).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!isOpenShortcut(event)) return;
      event.preventDefault();
      setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Leaving the organization (or the app) stops an answer in progress.
  useEffect(() => () => abort.current?.abort(), []);

  /**
   * Sends the draft, or `override.text` (a starter question). With `override.index` it asks an
   * earlier question again: that question and everything after it are replaced by the new answer.
   */
  const send = async (override?: { text: string; index?: number }) => {
    const message = (override?.text ?? draft).trim();
    if (!message || conversation.streaming) return;
    if (!override) setDraft('');
    // Asking always shows the new answer.
    setAtBottom(true);
    setNote(null);
    setError(null);
    setActivity('Thinking');
    const history = conversation.ask(message, override?.index);
    const controller = new AbortController();
    abort.current = controller;
    try {
      await streamAssistant({
        apiBaseUrl,
        token: getAccessToken(),
        organizationId,
        message,
        history,
        signal: controller.signal,
        onEvent: (event) => {
          switch (event.type) {
            case 'text':
              setActivity(null);
              conversation.appendAnswer(event.text);
              break;
            case 'tool':
              setActivity(`Reading data (${toolLabel(event.name)})`);
              conversation.recordTool(event.name, false);
              break;
            case 'tool_error':
              setActivity(`Couldn't read ${toolLabel(event.name)}`);
              conversation.recordTool(event.name, true);
              break;
            case 'refusal':
              setNote(STOP_NOTES.refused);
              break;
            case 'done':
              if (event.reason !== 'complete') setNote(STOP_NOTES[event.reason]);
              break;
            case 'error':
              setError(event.message);
              break;
          }
        },
      });
    } catch (cause) {
      if (controller.signal.aborted) setNote('Stopped.');
      else if (cause instanceof AssistantRequestError && cause.status === 401) signOut();
      else setError(assistantErrorMessage(cause));
    } finally {
      abort.current = null;
      setActivity(null);
      conversation.finish();
    }
  };

  const restart = () => {
    abort.current?.abort();
    conversation.reset();
    setNote(null);
    setError(null);
  };

  const turns = conversation.turns;
  const now = useNow(open);
  // One notice at a time, on a tab above the input: an error first, then a cut-off answer, then
  // why the last answer stopped early.
  const notice: Notice | null = error
    ? { tone: 'error', text: error }
    : conversation.interrupted
      ? {
          tone: 'warning',
          text: 'The last answer was cut off when the page closed. Use Ask this again under your question.',
        }
      : note
        ? { tone: 'info', text: note }
        : null;
  const waiting = conversation.streaming && !turns.at(-1)?.text;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ask the assistant"
        aria-keyshortcuts="Control+I Meta+I"
        title="Ask the assistant (Ctrl+I)"
        className={cn(
          'fab bottom-12 right-6 btn btn-xl btn-circle btn-primary',
          open && 'pointer-events-none scale-90 opacity-0',
        )}
      >
        <img src="/icons/logo_dark.png" alt="" className="size-8" />
        {conversation.streaming && (
          // Still answering while the panel is closed.
          <span className="absolute top-1 right-1 size-3 animate-pulse rounded-full bg-primary" />
        )}
      </button>

      <SidePanel
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          // Each time it opens, it starts at its normal width.
          if (!next) setExpanded(false);
        }}
        className={cn(
          // Both the slide in and out (from SidePanel) and the width change when expanding.
          'max-w-none transition-[translate,width] md:w-6/10',
          {
            'md:w-full': expanded,
          },
        )}
        headerActions={
          <Button
            className="btn-ghost btn-sm btn-square min-w-0 max-md:hidden"
            aria-label={expanded ? 'Narrow the panel' : 'Widen the panel'}
            aria-pressed={expanded}
            title={expanded ? 'Narrow' : 'Full width'}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <ArrowsIn size={18} aria-hidden /> : <ArrowsOut size={18} aria-hidden />}
          </Button>
        }
        // The input box has its own outline, so no line above it: it flows on from the conversation.
        footerClassName="border-t-0 pt-1"
        title="Assistant"
        description={`Connected to ${organization.name} as ${owner ? 'Owner' : 'Developer'}`}
        footer={
          <div className="relative flex w-full flex-col max-w-7xl mx-auto">
            {!atBottom && turns.length > 0 && (
              // Floats above the input while reading back up.
              <button
                type="button"
                onClick={jumpToLatest}
                className="absolute -top-11 left-1/2 z-20 flex -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full border border-base-300 bg-base-100 px-3 py-1.5 text-xs shadow-md outline-none hover:bg-base-200 focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ArrowDown size={14} aria-hidden />
                {conversation.streaming ? 'New text below' : 'Jump to latest'}
              </button>
            )}
            {notice && <NoticeTab notice={notice} />}
            <form
              // Above the notice tab, whose bottom tucks under it.
              className="relative z-10 flex w-full items-end gap-1 rounded-box border border-base-300 bg-base-200 p-1.5 transition-colors focus-within:border-base-content/30"
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
            >
              <Button
                className="btn-ghost btn-sm btn-square min-w-0 rounded-full text-lg"
                aria-label="New conversation"
                title="New conversation"
                disabled={!turns.length && !conversation.streaming}
                onClick={restart}
              >
                <Plus aria-hidden />
              </Button>
              <textarea
                ref={input}
                aria-label="Your question"
                // Grows with the text (see the effect above) up to a few lines, then scrolls.
                className="max-h-40 min-h-8 flex-1 resize-none self-center bg-transparent px-1 py-1.5 text-sm leading-5 outline-none placeholder:opacity-50"
                rows={1}
                maxLength={MAX_MESSAGE_CHARS}
                placeholder="Ask about your program"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  // Enter sends; Shift+Enter starts a new line.
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
              />
              {conversation.streaming ? (
                <Button
                  className="btn-sm btn-square min-w-0 rounded-full"
                  aria-label="Stop"
                  title="Stop"
                  onClick={() => abort.current?.abort()}
                >
                  <Stop weight="fill" aria-hidden />
                </Button>
              ) : (
                // Appears once there is something to send, growing in from nothing.
                <Button
                  type="submit"
                  aria-label="Send"
                  title="Send"
                  disabled={!draft.trim()}
                  className={cn(
                    'btn-primary btn-sm btn-square min-w-0 rounded-full text-lg transition-[scale,opacity] duration-(--motion-base) ease-enter',
                    { 'pointer-events-none scale-50 opacity-0': !draft.trim() },
                  )}
                >
                  <ArrowUp weight="bold" aria-hidden />
                </Button>
              )}
            </form>
            <p className="mt-2 text-center text-xs opacity-50">
              Answers come from OpenAI. What the assistant reads, including member details, is sent
              to OpenAI.
            </p>
          </div>
        }
      >
        <OpenMemberContext.Provider value={openMember}>
          <div className="flex flex-col gap-5 py-2 max-w-7xl mx-auto" aria-live="polite">
            {!turns.length && (
              <div className="flex flex-col items-center gap-4 py-10">
                <p className="text-center text-sm opacity-60">
                  Ask anything about your loyalty program, or start with one of these.
                </p>
                <div className="flex max-w-lg flex-wrap justify-center gap-2">
                  {starters.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => void send({ text: starter })}
                      className="cursor-pointer rounded-full border border-base-300 px-3 py-1.5 text-sm outline-none transition-colors hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {turns.map((turn, index) =>
              // An answer with nothing yet (no text, no lookups, not running) has nothing to show.
              turn.role === 'assistant' &&
              !turn.text &&
              !turn.tools?.length &&
              !(conversation.streaming && index === turns.length - 1) ? null : turn.role ===
                'user' ? (
                <UserMessage
                  key={index}
                  text={turn.text}
                  at={turn.at}
                  now={now}
                  canRewind={!conversation.streaming}
                  onRewind={() => void send({ text: turn.text, index })}
                />
              ) : (
                // The answer is plain text across the panel, in Markdown, under what it did.
                <div key={index} className="w-full min-w-0 self-start text-sm">
                  <AnswerActivity
                    turn={turn}
                    streaming={conversation.streaming && index === turns.length - 1}
                  />
                  <div
                    className={cn({
                      // A blinking caret after the last line while the answer is arriving.
                      "[&>:last-child]:after:ml-0.5 [&>:last-child]:after:inline-block [&>:last-child]:after:animate-pulse [&>:last-child]:after:content-['▍']":
                        conversation.streaming && index === turns.length - 1 && !!turn.text,
                    })}
                  >
                    <AnswerMarkdown
                      text={turn.text}
                      streaming={conversation.streaming && index === turns.length - 1}
                    />
                  </div>
                  {turn.text && !(conversation.streaming && index === turns.length - 1) && (
                    <AnswerActions
                      text={turn.text}
                      at={turn.startedAt}
                      now={now}
                      canRegenerate={!conversation.streaming && turns[index - 1]?.role === 'user'}
                      onRegenerate={() => {
                        const question = turns[index - 1];
                        if (question?.role === 'user')
                          void send({ text: question.text, index: index - 1 });
                      }}
                    />
                  )}
                </div>
              ),
            )}
            {(waiting || activity) && conversation.streaming && (
              <Loader
                variant="dots"
                size="sm"
                showLabel
                label={activity ?? 'Thinking'}
                className="self-start"
              />
            )}
            <div ref={end} />
          </div>
        </OpenMemberContext.Provider>
      </SidePanel>
      {/* Opens over the assistant, which stays open underneath with the conversation. */}
      <MemberPanel open={memberOpen} memberId={memberId} onClose={() => setMemberOpen(false)} />
    </>
  );
}
