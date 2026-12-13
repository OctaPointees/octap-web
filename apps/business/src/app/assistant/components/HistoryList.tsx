import { useState } from 'react';
import { useNavigate } from 'react-router';
import { CaretRight } from 'phosphor-react';
import { ConfirmDialog, notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { chatPath } from '@/app/organization/utils';
import { cn } from '@/utils/cn';
import type { ChatMeta } from '../data/conversation';
import { HistoryRow } from './HistoryRow';
import { useNow } from '../hooks/useNow';
import {
  useAssistant,
  useChats,
  useChatsState,
  useDraftIds,
  useRunningIds,
} from '../hooks/useAssistant';
import { t } from '@octap/shared/i18n';

interface HistoryListProps {
  currentId: string | null;
  /** A chat was opened from the list. */
  onOpen?: () => void;
}

/** The user's chats, newest first, with the archived ones folded away at the end. */
export function HistoryList({ currentId, onOpen }: HistoryListProps) {
  const { store } = useAssistant();
  const { slug } = useOrganization();
  const [showArchived, setShowArchived] = useState(false);
  // The chat to delete stays while the dialog closes, so its name doesn't vanish first.
  const [deleting, setDeleting] = useState<ChatMeta | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const navigate = useNavigate();
  const chats = useChats();
  const listState = useChatsState();
  const drafts = useDraftIds();
  const running = useRunningIds();
  const now = useNow(true);

  const active = chats.filter((chat) => !chat.archived);
  const archived = chats.filter((chat) => chat.archived);

  const handleFork = (chat: ChatMeta) => {
    const fork = store.fork(chat.id);
    if (!fork) return;
    notify.success(
      t('assistant.historyList.chatForked'),
      t('assistant.historyList.youAreInTheCopyNow'),
    );
    navigate(chatPath(slug, fork));
    onOpen?.();
  };

  const handleArchive = (chat: ChatMeta) => {
    store.setArchived(chat.id, !chat.archived);
    notify.success(
      chat.archived
        ? t('assistant.historyList.chatUnarchived')
        : t('assistant.historyList.chatArchived'),
    );
    if (!chat.archived && chat.id === currentId) navigate(chatPath(slug));
  };

  const handleDelete = () => {
    if (!deleting) return;
    setConfirmOpen(false);
    // Leave it first: the page has nothing to show for a chat that is gone.
    if (deleting.id === currentId) navigate(chatPath(slug), { replace: true });
    store.remove(deleting.id);
    notify.success(t('assistant.historyList.chatDeleted'));
  };

  const row = (chat: ChatMeta) => (
    <HistoryRow
      key={chat.id}
      chat={chat}
      to={chatPath(slug, chat.id)}
      now={now}
      isCurrent={chat.id === currentId}
      isRunning={running.has(chat.id)}
      hasDraft={drafts.has(chat.id)}
      onOpen={() => onOpen?.()}
      onRename={(title) => store.rename(chat.id, title)}
      onFork={() => handleFork(chat)}
      onArchive={() => handleArchive(chat)}
      onDelete={() => {
        setDeleting(chat);
        setConfirmOpen(true);
      }}
    />
  );

  return (
    <>
      {chats.length === 0 && (
        <p className="px-3 py-6 text-center text-sm opacity-60" role="status">
          {listState === 'loading'
            ? t('assistant.historyList.loadingChats')
            : listState === 'failed'
              ? t('assistant.historyList.couldntLoadChats')
              : t('assistant.historyList.noChatsYetTheOnesYou')}
        </p>
      )}
      <ul className="flex flex-col gap-1">{active.map(row)}</ul>
      {archived.length > 0 && (
        <>
          <button
            type="button"
            aria-expanded={showArchived}
            onClick={() => setShowArchived(!showArchived)}
            className="mt-3 flex cursor-pointer items-center gap-1.5 rounded-field px-3 py-1.5 text-xs font-medium opacity-60 outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-primary"
          >
            <CaretRight
              size={12}
              aria-hidden
              className={cn('transition-transform duration-(--motion-fast)', {
                'rotate-90': showArchived,
              })}
            />
            {t('assistant.historyList.archivedLength', {
              length: archived.length,
            })}
          </button>
          {showArchived && <ul className="mt-1 flex flex-col gap-1">{archived.map(row)}</ul>}
        </>
      )}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('assistant.historyList.deleteThisChat')}
        description={t('assistant.historyList.valueIsDeletedForGood', {
          value: deleting?.title ?? '',
        })}
        confirmLabel={t('assistant.historyList.delete')}
        tone="error"
        onConfirm={handleDelete}
      />
    </>
  );
}
