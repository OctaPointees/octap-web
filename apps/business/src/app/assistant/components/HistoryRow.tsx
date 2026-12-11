import { useEffect, useRef, useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import { Link } from 'react-router';
import { Archive, ArchiveTray, DotsThree, GitFork, PencilSimple, Trash } from 'phosphor-react';
import { item, popup, separator } from '@/components/layout/menuStyles';
import { cn } from '@/utils/cn';
import { MAX_TITLE_CHARS, type ChatMeta } from '../data/conversation';
import { timeAgo } from '../domain/timeAgo';
import { t } from '@octap/shared/i18n';

interface HistoryRowProps {
  chat: ChatMeta;
  /** Where the chat opens. */
  to: string;
  now: number;
  isCurrent: boolean;
  isRunning: boolean;
  hasDraft: boolean;
  onOpen: () => void;
  onRename: (title: string) => void;
  onFork: () => void;
  onArchive: () => void;
  onDelete: () => void;
}

/** A chat in the history: opens it, with a menu to rename, fork, archive or delete it. */
export function HistoryRow({
  chat,
  to,
  now,
  isCurrent,
  isRunning,
  hasDraft,
  onOpen,
  onRename,
  onFork,
  onArchive,
  onDelete,
}: HistoryRowProps) {
  const input = useRef<HTMLInputElement>(null);
  const [isRenaming, setIsRenaming] = useState(false);

  const handleRename = () => {
    const title = input.current?.value ?? '';
    setIsRenaming(false);
    if (title.trim() && title !== chat.title) onRename(title);
  };

  // After the menu has closed and given its focus back.
  useEffect(() => {
    if (!isRenaming) return;
    const frame = requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [isRenaming]);

  return (
    <li
      className={cn(
        'group relative flex items-center rounded-field border border-transparent transition-colors duration-(--motion-fast) hover:bg-base-200',
        { 'border-primary/20 bg-primary/10 text-primary hover:bg-primary/10': isCurrent },
      )}
    >
      {isRenaming ? (
        <form
          className="min-w-0 flex-1 p-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            handleRename();
          }}
        >
          <input
            ref={input}
            aria-label={t('assistant.historyRow.chatName')}
            className="input input-sm w-full text-base-content"
            defaultValue={chat.title}
            maxLength={MAX_TITLE_CHARS}
            onBlur={handleRename}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              // Cancels the rename only, not the dialog the history may be in.
              event.stopPropagation();
              setIsRenaming(false);
            }}
          />
        </form>
      ) : (
        <Link
          to={to}
          onClick={onOpen}
          aria-current={isCurrent ? 'page' : undefined}
          className="min-w-0 flex-1 rounded-field px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="flex items-center gap-2">
            <span className="truncate text-sm">{chat.title}</span>
            {isRunning && (
              <span
                role="img"
                aria-label={t('assistant.historyRow.answering')}
                className="size-2 shrink-0 animate-pulse rounded-full bg-primary"
              />
            )}
          </span>
          <span className="flex items-center gap-1.5 text-xs text-base-content/60">
            {hasDraft && (
              <span className="font-semibold text-primary">{t('assistant.historyRow.draft')}</span>
            )}
            <time dateTime={new Date(chat.updatedAt).toISOString()} className="truncate">
              {timeAgo(chat.updatedAt, now)}
            </time>
          </span>
        </Link>
      )}

      <Menu.Root>
        <Menu.Trigger
          aria-label={t('assistant.historyRow.optionsForTitle', {
            title: chat.title,
          })}
          className={cn(
            'mr-1.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-field text-base-content opacity-0 outline-none group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-base-300 focus-visible:ring-2 focus-visible:ring-primary data-popup-open:opacity-100 pointer-coarse:opacity-100',
            { 'opacity-100': isCurrent },
          )}
        >
          <DotsThree size={18} weight="bold" aria-hidden />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={4} align="end" className="z-50">
            <Menu.Popup className={cn(popup, 'min-w-44')} finalFocus={() => input.current ?? true}>
              <Menu.Item className={item} onClick={() => setIsRenaming(true)}>
                <PencilSimple size={16} aria-hidden /> {t('assistant.historyRow.rename')}
              </Menu.Item>
              <Menu.Item className={item} onClick={onFork}>
                <GitFork size={16} aria-hidden /> {t('assistant.historyRow.fork')}
              </Menu.Item>
              <Menu.Item className={item} onClick={onArchive}>
                {chat.archived ? (
                  <ArchiveTray size={16} aria-hidden />
                ) : (
                  <Archive size={16} aria-hidden />
                )}
                {chat.archived
                  ? t('assistant.historyRow.unarchive')
                  : t('assistant.historyRow.archive')}
              </Menu.Item>
              <div className={separator} />
              <Menu.Item className={cn(item, 'text-error')} onClick={onDelete}>
                <Trash size={16} aria-hidden /> {t('assistant.historyRow.delete')}
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </li>
  );
}
