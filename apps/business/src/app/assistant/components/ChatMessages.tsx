import { notify } from '@octap/shared/components';
import { Loader } from '@/components/shared/Loader';
import { AskContext } from '@/components/assistant/contexts';
import { FollowUpsBlock } from '@/components/assistant/FollowUpsBlock';
import { hasFollowUps } from '@/components/assistant/readers';
import { cn } from '@/utils/cn';
import { AnswerActivity } from './AnswerActivity';
import { AnswerMarkdown } from './AnswerMarkdown';
import type { SendOptions } from '../context/AssistantContext';
import type { ChatThread } from '../data/chatStore';
import type { AssistantTurn } from '../data/conversation';
import { fallbackFollowUps } from '../domain/followUps';
import { AnswerActions, UserMessage } from './MessageParts';
import { useNow } from '../hooks/useNow';
import { ConfirmationCard } from './ConfirmationCard';
import { useAssistant } from '../hooks/useAssistant';
import { t } from '@octap/shared/i18n';

interface ChatMessagesProps {
  chatId: string;
  thread: ChatThread;
  /** Asks in this chat. */
  onAsk: (text: string, options?: SendOptions) => void;
  /** Opens another chat, such as a new fork. */
  onOpenChat: (id: string) => void;
}

/** An answer with nothing yet (no text, no lookups, no change to confirm) has nothing to show. */
const isBlank = (turn: AssistantTurn) =>
  turn.role === 'assistant' && !turn.text && !turn.tools?.length && !turn.confirmations?.length;

/** A chat's questions and answers, oldest first. */
export function ChatMessages({ chatId, thread, onAsk, onOpenChat }: ChatMessagesProps) {
  const { store } = useAssistant();
  const now = useNow(true);

  const { turns, streaming, activity } = thread;
  const isWaiting = streaming && (!!activity || !turns.at(-1)?.text);

  const handleFork = (end: number) => {
    const fork = store.fork(chatId, end);
    if (!fork) return;
    notify.success(
      t('assistant.chatMessages.chatForked'),
      t('assistant.chatMessages.youAreInTheCopyNow'),
    );
    onOpenChat(fork);
  };

  return (
    <div className="flex flex-col gap-5" aria-live="polite">
      {turns.map((turn, index) => {
        const isArriving = streaming && index === turns.length - 1;
        if (isBlank(turn) && !isArriving) return null;
        if (turn.role === 'user')
          return (
            <UserMessage
              key={index}
              text={turn.text}
              at={turn.at}
              now={now}
              canRewind={!streaming}
              onRewind={() => onAsk(turn.text, { from: index })}
            />
          );
        const question = turns[index - 1];
        return (
          // The answer is plain text across the chat, in Markdown, under what it did.
          <div key={index} className="w-full min-w-0 self-start text-sm">
            <AnswerActivity turn={turn} streaming={isArriving} />
            <div
              className={cn({
                // A blinking caret after the last line while the answer is arriving.
                "[&>:last-child]:after:ml-0.5 [&>:last-child]:after:inline-block [&>:last-child]:after:animate-pulse [&>:last-child]:after:content-['▍']":
                  isArriving && !!turn.text,
              })}
            >
              {/* Only the latest answer, once done, offers its suggested questions. */}
              <AskContext.Provider value={!streaming && index === turns.length - 1 ? onAsk : null}>
                <AnswerMarkdown text={turn.text} streaming={isArriving} />
                {/* An answer always offers a way on, the assistant's own or ours. */}
                {turn.text && !hasFollowUps(turn.text) && (
                  <FollowUpsBlock
                    questions={fallbackFollowUps(
                      turn.tools?.map(({ name }) => name) ?? [],
                      turns.filter(({ role }) => role === 'user').map(({ text }) => text),
                    )}
                  />
                )}
              </AskContext.Provider>
            </div>
            {/* Changes the answer prepared: nothing happens until the user confirms (OCT-422). */}
            {turn.confirmations?.map((card) => (
              <ConfirmationCard key={card.confirmationId} chatId={chatId} card={card} now={now} />
            ))}
            {turn.text && !isArriving && (
              <AnswerActions
                text={turn.text}
                at={turn.startedAt}
                now={now}
                canRegenerate={!streaming && question?.role === 'user'}
                onRegenerate={() => onAsk(question.text, { from: index - 1 })}
                canFork={!streaming}
                onFork={() => handleFork(index + 1)}
              />
            )}
          </div>
        );
      })}
      {isWaiting && (
        <Loader
          variant="dots"
          size="sm"
          showLabel
          label={activity ?? t('assistant.chatMessages.thinking')}
          className="self-start"
        />
      )}
    </div>
  );
}
