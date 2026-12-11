import { useLocation, useNavigate } from 'react-router';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { chatPath } from '@/app/organization/utils';
import { openPage } from '../domain/openPage';
import { useAssistant } from './useAssistant';

/**
 * Asks the assistant `question` in a new chat and opens it on the assistant's page, telling it which
 * page the question was asked from. For the top bar's search.
 */
export function useAskAssistant(): (question: string) => void {
  const { send } = useAssistant();
  const { slug } = useOrganization();
  const navigate = useNavigate();
  // `/organizations/:slug/<page>/…`: the page, or the dashboard.
  const page = useLocation().pathname.split('/')[3] ?? '';
  return (question) => {
    const chatId = send(null, question, { page: openPage(page || 'dashboard', null) });
    if (chatId) navigate(chatPath(slug, chatId));
  };
}
