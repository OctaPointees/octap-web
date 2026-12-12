import type { ReactNode } from 'react';
import { useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { cn } from '@/utils/cn';
import { startersFor } from '../domain/starters';
import { t } from '@octap/shared/i18n';

interface WelcomeProps {
  /** The message box. */
  children: ReactNode;
  onAsk: (question: string) => void;
  /** The page the chat is started on, whose questions to start from; null on the chat page. */
  page: string | null;
  /** For the small chat box: the message box stays at the bottom. */
  compact?: boolean;
}

/** A chat that isn't started yet: a greeting, the message box, and questions to start from. */
export function Welcome({ children, onAsk, page, compact = false }: WelcomeProps) {
  const { identity } = useAuth();
  const { organization, owner } = useOrganization();

  const name = identity?.user.fullName;
  const starters = startersFor(page, owner);

  const greeting = (
    <div className="text-center">
      <h1 className={cn('font-bold text-balance', { 'text-3xl': !compact })}>
        {name
          ? t('assistant.welcome.welcomeBackName', {
              name: name,
            })
          : t('assistant.welcome.welcomeBack')}
      </h1>
      <p className={cn('text-sm opacity-60', { 'mt-2': !compact, 'mt-1': compact })}>
        {t('assistant.welcome.connectedToNameAs', {
          name: organization.name,
        })}{' '}
        {owner ? t('assistant.welcome.owner') : t('assistant.welcome.developer')}
      </p>
    </div>
  );

  const questions = (
    <div className={cn('flex flex-wrap gap-2 justify-center')}>
      {starters.map((starter) => (
        <button
          key={starter}
          type="button"
          onClick={() => onAsk(starter)}
          className="cursor-pointer rounded-full border border-base-300 bg-base-100 px-3 py-1.5 text-xs outline-none transition-colors hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary"
        >
          {starter}
        </button>
      ))}
    </div>
  );

  const disclosure = (
    <p className={cn('text-center text-xs opacity-50', { 'pb-4': !compact, 'mt-2': compact })}>
      {t('assistant.welcome.answersComeFromOpenaiWhatThe')}
    </p>
  );

  if (compact)
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="scrollbar-thin mx-2 min-h-0 flex-1 overflow-y-auto rounded-box bg-base-200">
          <div className="flex min-h-full flex-col items-center justify-end gap-5 bg-pattern-top-glow px-4 py-6">
            <img src="/favicon.svg" alt="" className="h-12" />
            {greeting}
            {questions}
          </div>
        </div>
        <div className="shrink-0 px-3 pt-3 pb-3">
          {children}
          {disclosure}
        </div>
      </div>
    );

  return (
    <div className="scrollbar-thin flex min-h-0 flex-1 flex-col overflow-y-auto px-4">
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-10 py-10">
        {greeting}
        <div className="flex w-full flex-col gap-4">
          {children}
          {questions}
        </div>
      </div>
      {disclosure}
    </div>
  );
}
