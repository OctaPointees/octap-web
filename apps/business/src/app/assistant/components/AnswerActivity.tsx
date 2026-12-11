import { useEffect, useState } from 'react';
import { CaretRight, CheckCircle, XCircle } from 'phosphor-react';
import { cn } from '@/utils/cn';
import type { AssistantToolUse, AssistantTurn } from '../data/conversation';
import { toolLabel } from '../domain/labels';
import { t } from '@octap/shared/i18n';

const clock = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium' });
const fullTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'medium' });

/** Seconds, or minutes and seconds past a minute: "4s", "1m 12s". */
function formatDuration(ms: number) {
  const seconds = Math.max(1, Math.round(ms / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

/** Core told us about this lookup's start but not its end yet. Without an id it never will. */
const isRunning = (tool: AssistantToolUse, streaming: boolean) =>
  streaming && !tool.failed && tool.id !== undefined && tool.durationMs === undefined;

/** Time since `from`, ticking every second while `live`. */
function useElapsed(from: number | undefined, live: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [live]);
  return from === undefined ? undefined : Math.max(0, now - from);
}

/**
 * What an answer took: how many lookups it made and how long it ran, above the answer, like
 * "Read data 3 times in 6s". It counts up while the answer is arriving. With lookups, it opens to
 * list each one, with a mark for any that failed.
 */
export function AnswerActivity({ turn, streaming }: { turn: AssistantTurn; streaming: boolean }) {
  const [open, setOpen] = useState(false);
  const elapsed = useElapsed(turn.startedAt, streaming);
  const duration = turn.durationMs ?? elapsed;
  const tools = turn.tools ?? [];
  const failed = tools.filter((tool) => tool.failed).length;
  if (duration === undefined && !tools.length) return null;

  const time = duration === undefined ? '' : formatDuration(duration);
  const summary = streaming
    ? tools.length
      ? t('assistant.answerActivity.readingSoFar', { count: tools.length, time })
      : t('assistant.answerActivity.working', { time })
    : tools.length
      ? time
        ? t('assistant.answerActivity.readDataIn', { count: tools.length, time })
        : t('assistant.answerActivity.readData', { count: tools.length })
      : t('assistant.answerActivity.answeredInTime', {
          time: time,
        });

  if (!tools.length) return <p className="mb-1.5 text-xs opacity-60">{summary}</p>;

  return (
    <div className="mb-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex cursor-pointer items-center gap-1 rounded-field text-xs opacity-60 outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-primary"
      >
        {summary}
        {failed > 0 && (
          <span className="text-error">
            {t('assistant.answerActivity.failedFailed', {
              failed: failed,
            })}
          </span>
        )}
        <CaretRight
          size={12}
          aria-hidden
          className={cn('transition-transform duration-(--motion-fast)', { 'rotate-90': open })}
        />
      </button>
      {open && (
        <ol className="mt-1.5 overflow-hidden rounded-field">
          {tools.map((tool, index) => (
            <li key={index} className="flex items-center gap-2 px-3 py-1.5 text-xs last:border-b-0">
              {isRunning(tool, streaming) ? (
                <span
                  className="loading loading-spinner size-3.5 shrink-0"
                  aria-label={t('assistant.answerActivity.running')}
                />
              ) : tool.failed ? (
                <XCircle size={14} weight="fill" className="shrink-0 text-error" aria-hidden />
              ) : (
                <CheckCircle
                  size={14}
                  weight="fill"
                  className="shrink-0 text-success"
                  aria-hidden
                />
              )}
              <span className="capitalize">{toolLabel(tool.name)}</span>
              <span className="ml-auto flex shrink-0 items-center gap-3 tabular-nums">
                {tool.failed && (
                  <span className="text-error">{t('assistant.answerActivity.failed')}</span>
                )}
                {tool.at !== undefined && (
                  <LookupTime
                    tool={{ ...tool, at: tool.at }}
                    // Counts up while it runs, from the answer's own clock.
                    now={
                      isRunning(tool, streaming) &&
                      turn.startedAt !== undefined &&
                      elapsed !== undefined
                        ? turn.startedAt + elapsed
                        : undefined
                    }
                  />
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

interface LookupTimeProps {
  tool: AssistantToolUse & { at: number };
  /** The time now, while the lookup runs. */
  now: number | undefined;
}

/** How long a lookup took, or has run so far, and when it started: "00m 24s (14:32:07)". */
function LookupTime({ tool, now }: LookupTimeProps) {
  const duration = tool.durationMs ?? (now === undefined ? undefined : Math.max(0, now - tool.at));
  const started = clock.format(tool.at);

  return (
    <time
      dateTime={new Date(tool.at).toISOString()}
      title={t('assistant.answerActivity.startedAt', {
        at: fullTime.format(tool.at),
      })}
      className="opacity-60"
    >
      {duration === undefined ? started : formatDuration(duration)}
    </time>
  );
}
