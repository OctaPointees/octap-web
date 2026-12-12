import { useContext } from 'react';
import { ArrowBendDownRight } from 'phosphor-react';
import { AskContext } from './contexts';
import { t } from '@octap/shared/i18n';

/** Questions to ask next, which ask themselves when picked. Questions only: they change nothing. */
export function FollowUpsBlock({ questions }: { questions: string[] }) {
  const ask = useContext(AskContext);
  if (!ask || questions.length === 0) return null;

  return (
    <ul
      aria-label={t('components.followUpsBlock.questionsToAskNext')}
      className="mt-4 flex flex-col items-start gap-1.5"
    >
      {questions.map((question) => (
        <li key={question}>
          <button
            type="button"
            onClick={() => ask(question)}
            className="flex cursor-pointer items-center gap-2 rounded-2xl border border-base-300 bg-base-100 px-3 py-1.5 text-left text-xs outline-none transition-colors hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowBendDownRight size={14} className="shrink-0 opacity-60" aria-hidden />
            {question}
          </button>
        </li>
      ))}
    </ul>
  );
}
