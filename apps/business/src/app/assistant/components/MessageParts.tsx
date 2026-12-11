import { useState, type ReactNode } from 'react';
import {
  ArrowCounterClockwise,
  ArrowsClockwise,
  Check,
  Copy,
  GitFork,
  Info,
  Warning,
  WarningCircle,
} from 'phosphor-react';
import { notify } from '@octap/shared/components';
import { cn } from '@/utils/cn';
import { timeAgo } from '../domain/timeAgo';
import { t } from '@octap/shared/i18n';

const fullTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

/** A time as distance to now, with the exact time on hover. */
export function TimeAgo({ at, now, className }: { at: number; now: number; className?: string }) {
  return (
    <time dateTime={new Date(at).toISOString()} title={fullTime.format(at)} className={className}>
      {timeAgo(at, now)}
    </time>
  );
}

const iconButton =
  'flex size-7 cursor-pointer items-center justify-center rounded-full outline-none hover:bg-base-200 focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40';

/** Copies `text`, and says so for a moment once the clipboard has it. */
export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch (cause) {
      notify.error(cause, t('assistant.messageParts.couldNotCopyTheMessage'));
    }
  };
  return (
    <button
      type="button"
      className={iconButton}
      aria-label={
        copied ? t('assistant.messageParts.copied') : t('assistant.messageParts.copyMessage')
      }
      title={copied ? t('assistant.messageParts.copied') : t('assistant.messageParts.copy')}
      onClick={() => void copy()}
    >
      {copied ? <Check className="text-success" aria-hidden /> : <Copy aria-hidden />}
    </button>
  );
}

/**
 * A question the user sent, in a bubble on the right. Under it, on hover or keyboard focus: when
 * it was sent, copy, and ask again ("rewind"), which replaces this question's answer and everything
 * after it, for example when that answer was cut off.
 */
export function UserMessage({
  text,
  at,
  now,
  canRewind,
  onRewind,
}: {
  text: string;
  at: number | undefined;
  now: number;
  canRewind: boolean;
  onRewind: () => void;
}) {
  return (
    <div className="group flex max-w-[85%] flex-col items-end gap-1 self-end">
      <div className="rounded-box bg-primary px-3.5 py-2.5 text-sm whitespace-pre-wrap text-primary-content">
        {text}
      </div>
      <div className="flex items-center gap-0.5 text-xs opacity-0 transition-opacity duration-(--motion-fast) group-focus-within:opacity-70 group-hover:opacity-70">
        {at !== undefined && <TimeAgo at={at} now={now} className="mr-1" />}
        <CopyButton text={text} />
        <button
          type="button"
          className={iconButton}
          aria-label={t('assistant.messageParts.askThisAgain')}
          title={t('assistant.messageParts.askThisAgain')}
          disabled={!canRewind}
          onClick={onRewind}
        >
          <ArrowCounterClockwise aria-hidden />
        </button>
      </div>
    </div>
  );
}

/**
 * Under a finished answer: when it was asked for, then copy it (as Markdown, which pastes well into documents and chats),
 * regenerate it, which asks its question again in its place, and fork the chat up to here.
 */
export function AnswerActions({
  text,
  at,
  now,
  canRegenerate,
  onRegenerate,
  canFork,
  onFork,
}: {
  text: string;
  /** When the answer was asked for; shown first, like the time under a question. */
  at: number | undefined;
  now: number;
  canRegenerate: boolean;
  onRegenerate: () => void;
  canFork: boolean;
  onFork: () => void;
}) {
  return (
    <div className="mt-1 -ml-1.5 flex items-center gap-0.5 text-xs opacity-60 transition-opacity duration-(--motion-fast) focus-within:opacity-100 hover:opacity-100">
      {at !== undefined && <TimeAgo at={at} now={now} className="mr-1 ml-1.5" />}
      <CopyButton text={text} />
      <button
        type="button"
        className={iconButton}
        aria-label={t('assistant.messageParts.regenerateAnswer')}
        title={t('assistant.messageParts.regenerate')}
        disabled={!canRegenerate}
        onClick={onRegenerate}
      >
        <ArrowsClockwise aria-hidden />
      </button>
      <button
        type="button"
        className={iconButton}
        aria-label={t('assistant.messageParts.forkTheChatFromHere')}
        title={t('assistant.messageParts.forkFromHere')}
        disabled={!canFork}
        onClick={onFork}
      >
        <GitFork aria-hidden />
      </button>
    </div>
  );
}

export type Notice = { tone: 'info' | 'warning' | 'error'; text: ReactNode };

const NOTICE_STYLE = {
  info: { icon: Info, className: 'border-base-300 bg-base-200 text-base-content/80' },
  warning: { icon: Warning, className: 'border-warning/40 bg-warning/10 text-warning-content' },
  error: { icon: WarningCircle, className: 'border-error/40 bg-error/10 text-error' },
};

/**
 * A notice tucked behind the top of the input box, like a tab: errors, a cut-off answer or why an
 * answer stopped early. Its bottom slides under the input, so it reads as part of it, not the chat.
 */
export function NoticeTab({ notice }: { notice: Notice }) {
  const { icon: NoticeIcon, className } = NOTICE_STYLE[notice.tone];
  return (
    <div
      role={notice.tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'mx-3 -mb-3 flex items-start gap-2 rounded-t-box border border-b-0 px-3 pt-2 pb-5 text-xs',
        className,
      )}
    >
      <NoticeIcon size={16} weight="fill" className="mt-px shrink-0" aria-hidden />
      <span>{notice.text}</span>
    </div>
  );
}
