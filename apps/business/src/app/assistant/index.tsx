import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ChatCircleDots, ClockCounterClockwise, NotePencil } from 'phosphor-react';
import { Button, Modal } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { chatPath } from '@/app/organization/utils';
import { AssistantChat } from './components/AssistantChat';
import { HistoryList } from './components/HistoryList';
import { useChat } from './hooks/useAssistant';

/** The assistant as a page: the chat history beside the open chat, or a new one. */
export default function ChatPage() {
  const { chatId = null } = useParams<{ chatId: string }>();
  const { slug } = useOrganization();
  const [historyOpen, setHistoryOpen] = useState(false);
  const navigate = useNavigate();
  const chat = useChat(chatId);

  const isMissing = chatId !== null && !chat;

  const handleNew = () => navigate(chatPath(slug));

  return (
    <div className="flex h-full">
      <aside
        aria-label="Chat history"
        className="flex w-72 shrink-0 flex-col border-r border-base-300 bg-base-100 max-lg:hidden"
      >
        {/* As tall as the sidebar's Business and Developer switch beside it, so their lines meet. */}
        <div className="flex h-[calc(var(--spacing)*13+1px)] shrink-0 items-center justify-between border-b border-base-300 pr-3 pl-5">
          <h2 className="font-semibold">History</h2>
          <Button
            className="btn-ghost btn-sm btn-square min-w-0"
            aria-label="New chat"
            title="New chat"
            onClick={handleNew}
          >
            <NotePencil size={18} aria-hidden />
          </Button>
        </div>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-2">
          <HistoryList currentId={chatId} />
        </div>
        <p className="border-t border-base-300 px-5 py-2.5 text-xs opacity-60">
          Kept in this browser until you sign out.
        </p>
      </aside>

      <section aria-label="Chat" className="flex min-w-0 flex-1 flex-col">
        {/* Smaller screens have no room for the history beside the chat. */}
        <div className="flex items-center gap-1 border-b border-base-300 bg-base-100 px-2 py-1.5 lg:hidden">
          <Button
            className="btn-ghost btn-sm btn-square min-w-0"
            aria-label="Chat history"
            title="Chat history"
            onClick={() => setHistoryOpen(true)}
          >
            <ClockCounterClockwise size={18} aria-hidden />
          </Button>
          <span className="min-w-0 flex-1 truncate text-center text-sm font-medium">
            {chat?.title ?? 'New chat'}
          </span>
          <Button
            className="btn-ghost btn-sm btn-square min-w-0"
            aria-label="New chat"
            title="New chat"
            onClick={handleNew}
          >
            <NotePencil size={18} aria-hidden />
          </Button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {isMissing ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <ChatCircleDots size={40} className="opacity-40" aria-hidden />
              <h1 className="text-lg font-semibold">This chat isn't in this browser</h1>
              <p className="max-w-sm text-sm opacity-60">
                It may have been deleted, cleared by signing out, or started on another device.
              </p>
              <Button className="btn-primary" onClick={handleNew}>
                New chat
              </Button>
            </div>
          ) : (
            <AssistantChat
              key={chatId ?? 'new'}
              chatId={chatId}
              onOpenChat={(id) => navigate(chatPath(slug, id))}
            />
          )}
        </div>
      </section>

      <Modal open={historyOpen} onOpenChange={setHistoryOpen} title="History" size="sm">
        <HistoryList currentId={chatId} onOpen={() => setHistoryOpen(false)} />
      </Modal>
    </div>
  );
}
