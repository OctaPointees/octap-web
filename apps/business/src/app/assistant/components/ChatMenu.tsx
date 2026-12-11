import type { ReactNode } from 'react';
import { Menu } from '@base-ui/react/menu';
import { useNavigate } from 'react-router';
import { CaretDown, ChatCircleDots, Check, NotePencil } from 'phosphor-react';
import { item, popup, segment, separator } from '@/components/layout/menuStyles';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { chatPath } from '@/app/organization/utils';
import { cn } from '@/utils/cn';
import { useChat, useChats, useRunningIds } from '../hooks/useAssistant';
import { t } from '@octap/shared/i18n';

interface ChatMenuProps {
  currentId: string | null;
  /** Opens a chat, or a new one (`null`). */
  onSelect: (id: string | null) => void;
  /** What the menu opens from. */
  children: ReactNode;
  label: string;
  className?: string;
  align?: 'start' | 'end';
}

/** Switches between the chats that aren't archived, newest first. */
export function ChatMenu({
  currentId,
  onSelect,
  children,
  label,
  className,
  align = 'start',
}: ChatMenuProps) {
  const chats = useChats();
  const running = useRunningIds();

  const listed = chats.filter((chat) => !chat.archived);

  return (
    <Menu.Root>
      <Menu.Trigger className={className} aria-label={label} title={label}>
        {children}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align={align} className="z-50">
          <Menu.Popup
            className={cn(
              popup,
              'scrollbar-thin max-h-[70dvh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto',
            )}
          >
            <Menu.Item className={item} onClick={() => onSelect(null)}>
              <NotePencil size={16} className="shrink-0" aria-hidden />{' '}
              {t('assistant.chatMenu.newChat')}
            </Menu.Item>
            {listed.length > 0 && (
              <>
                <div className={separator} />
                <div className="px-3 pt-1 pb-1 text-xs font-medium opacity-60">
                  {t('assistant.chatMenu.chats')}
                </div>
              </>
            )}
            {listed.map((chat) => (
              <Menu.Item
                key={chat.id}
                className={item}
                onClick={() => chat.id !== currentId && onSelect(chat.id)}
              >
                <Check
                  size={16}
                  className={cn('shrink-0', { invisible: chat.id !== currentId })}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate">{chat.title}</span>
                {running.has(chat.id) && (
                  <span
                    role="img"
                    aria-label={t('assistant.chatMenu.answering')}
                    className="size-2 shrink-0 animate-pulse rounded-full bg-primary"
                  />
                )}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** The top bar's last segment on the chat page: the chat that is open, with a menu of the others. */
export function ChatCrumb({ chatId }: { chatId: string | null }) {
  const { slug } = useOrganization();
  const navigate = useNavigate();
  const chat = useChat(chatId);

  const title = chat?.title ?? t('assistant.chatMenu.newChat');

  return (
    <ChatMenu
      currentId={chatId}
      onSelect={(id) => navigate(chatPath(slug, id))}
      className={segment}
      label={t('assistant.chatMenu.switchChatCurrentTitle', {
        title: title,
      })}
    >
      <ChatCircleDots size={16} className="shrink-0 opacity-70" aria-hidden />
      <span className="max-w-56 min-w-0 truncate">{title}</span>
      <CaretDown size={14} className="shrink-0 opacity-50" aria-hidden />
    </ChatMenu>
  );
}
