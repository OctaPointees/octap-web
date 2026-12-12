import { useRunningIds } from '../hooks/useAssistant';
import { t } from '@octap/shared/i18n';

/**
 * A pulsing dot while the assistant is writing an answer in any chat, for the side panel's
 * Assistant row, so an answer left running on another page is still noticed. Nothing otherwise.
 */
export function AnsweringDot() {
  const answering = useRunningIds().size > 0;
  if (!answering) return null;
  return (
    <span role="status" className="relative flex size-2.5">
      <span
        aria-hidden
        className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60 motion-reduce:animate-none"
      />
      <span aria-hidden className="relative inline-flex size-2.5 rounded-full bg-primary" />
      <span className="sr-only">{t('assistant.answeringDot.theAssistantIsWritingAnAnswer')}</span>
    </span>
  );
}
