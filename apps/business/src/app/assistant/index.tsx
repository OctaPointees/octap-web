import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ChatCircleDots, ClockCounterClockwise, LockSimple, NotePencil } from 'phosphor-react';
import { Button, Modal } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { chatPath, organizationPath } from '@/app/organization/utils';
import { useAssistantAllowance, useLicenseFeature } from '@/app/billing/hooks/useLicense';
import { fmtDate } from '@/utils/format';
import { AssistantChat } from './components/AssistantChat';
import { HistoryList } from './components/HistoryList';
import { OctopusParade } from './components/OctopusParade';
import { useChat, useChatsState } from './hooks/useAssistant';
import { t } from '@octap/shared/i18n';

/** The assistant as a page: the chat history beside the open chat, or a new one. */
export default function ChatPage() {
  const { chatId = null } = useParams<{ chatId: string }>();
  const { slug } = useOrganization();
  const [historyOpen, setHistoryOpen] = useState(false);
  const navigate = useNavigate();
  const chat = useChat(chatId);
  // Not in the free trial (Starter, Growth and Enterprise have it): Core refuses each message with 402.
  // Saved chats can still be read.
  const included = useLicenseFeature('assistant');
  const allowance = useAssistantAllowance();

  const listState = useChatsState();
  // Until the list comes from Core, a chat that isn't in it yet may still be.
  const isWaiting = chatId !== null && !chat && listState === 'loading';
  const isMissing = chatId !== null && !chat && !isWaiting;

  const handleNew = () => navigate(chatPath(slug));

  return (
    <div className="flex h-full">
      <aside
        aria-label={t('assistant.assistant.chatHistory')}
        className="flex w-72 shrink-0 flex-col border-r border-base-300 bg-base-100 max-lg:hidden"
      >
        {/* As tall as the sidebar's Business and Developer switch beside it, so their lines meet. */}
        <div className="flex h-[calc(var(--spacing)*13+1px)] shrink-0 items-center justify-between border-b border-base-300 pr-3 pl-5">
          <h2 className="font-semibold">{t('assistant.assistant.history')}</h2>
          <Button
            className="btn-ghost btn-sm btn-square min-w-0"
            aria-label={t('assistant.assistant.newChat')}
            title={t('assistant.assistant.newChat')}
            onClick={handleNew}
          >
            <NotePencil size={18} aria-hidden />
          </Button>
        </div>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-2">
          <HistoryList currentId={chatId} />
        </div>
        <p className="border-t border-base-300 px-5 py-2.5 text-xs opacity-60">
          {t('assistant.assistant.keptForYouAlone')}
        </p>
      </aside>

      <section aria-label={t('assistant.assistant.chat')} className="flex min-w-0 flex-1 flex-col">
        {/* Smaller screens have no room for the history beside the chat. */}
        <div className="flex items-center gap-1 border-b border-base-300 bg-base-100 px-2 py-1.5 lg:hidden">
          <Button
            className="btn-ghost btn-sm btn-square min-w-0"
            aria-label={t('assistant.assistant.chatHistory')}
            title={t('assistant.assistant.chatHistory')}
            onClick={() => setHistoryOpen(true)}
          >
            <ClockCounterClockwise size={18} aria-hidden />
          </Button>
          <span className="min-w-0 flex-1 truncate text-center text-sm font-medium">
            {chat?.title ?? t('assistant.assistant.newChat')}
          </span>
          <Button
            className="btn-ghost btn-sm btn-square min-w-0"
            aria-label={t('assistant.assistant.newChat')}
            title={t('assistant.assistant.newChat')}
            onClick={handleNew}
          >
            <NotePencil size={18} aria-hidden />
          </Button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {!included ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <LockSimple size={40} className="opacity-40" aria-hidden />
              <h1 className="text-lg font-semibold">
                {t('assistant.assistant.theAssistantIsntInYourPlan')}
              </h1>
              <p className="max-w-sm text-sm opacity-60">
                {t('assistant.assistant.choosePlanThatIncludesIt')}
              </p>
              <Link to={organizationPath(slug, 'billing')} className="btn btn-primary">
                {t('billing.planLock.seePlans')}
              </Link>
            </div>
          ) : allowance.usedUp ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <LockSimple size={40} className="opacity-40" aria-hidden />
              <h1 className="text-lg font-semibold">
                {t('assistant.assistant.thisMonthsAiTokensAreUsedUp')}
              </h1>
              <p className="max-w-sm text-sm opacity-60">
                {t('assistant.assistant.theAssistantWorksAgainOn', {
                  date: allowance.periodEnd ? fmtDate(allowance.periodEnd) : '',
                })}
              </p>
              <Link to={organizationPath(slug, 'billing')} className="btn btn-primary">
                {t('billing.planLock.seePlans')}
              </Link>
            </div>
          ) : isWaiting ? (
            <div className="flex flex-1 items-center justify-center py-6">
              <OctopusParade label={t('assistant.assistantChat.loadingThisChat')} />
            </div>
          ) : isMissing ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <ChatCircleDots size={40} className="opacity-40" aria-hidden />
              <h1 className="text-lg font-semibold">{t('assistant.assistant.thisChatIsntHere')}</h1>
              <p className="max-w-sm text-sm opacity-60">
                {t('assistant.assistant.itMayHaveBeenDeleted')}
              </p>
              <Button className="btn-primary" onClick={handleNew}>
                {t('assistant.assistant.newChat')}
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

      <Modal
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        title={t('assistant.assistant.history')}
        size="sm"
      >
        <HistoryList currentId={chatId} onOpen={() => setHistoryOpen(false)} />
      </Modal>
    </div>
  );
}
