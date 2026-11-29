import { useEffect, useState } from 'react';
import { CaretRight, CheckCircle, XCircle } from 'phosphor-react';
import { cn } from '@/utils/cn';
import type { AssistantTurn } from './conversation';
import { toolLabel } from './labels';

/** Seconds, or minutes and seconds past a minute: "4s", "1m 12s". */
function formatDuration(ms: number) {
  const seconds = Math.max(1, Math.round(ms / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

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
      ? `Reading data, ${tools.length} ${tools.length === 1 ? 'lookup' : 'lookups'} so far, ${time}`
      : `Working, ${time}`
    : tools.length
      ? `Read data ${tools.length} ${tools.length === 1 ? 'time' : 'times'}${time && ` in ${time}`}`
      : `Answered in ${time}`;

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
        {failed > 0 && <span className="text-error">, {failed} failed</span>}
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
              {tool.failed ? (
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
              {tool.failed && <span className="ml-auto text-error">Failed</span>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
