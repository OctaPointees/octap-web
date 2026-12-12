import { CheckCircle, WarningCircle } from 'phosphor-react';
import type { SlugHint } from '../slug';
import { t } from '@octap/shared/i18n';

/** Under the slug field: whether Core said it is free, and why not. Read out as it changes. */
export function SlugHintLine({ id, hint }: { id: string; hint: SlugHint }) {
  return (
    <span id={id} role="status" className="min-h-5 text-xs font-normal">
      {hint.tone === 'checking' && (
        <span className="flex items-center gap-1.5 opacity-65">
          <span className="loading loading-spinner loading-xs" aria-hidden />{' '}
          {t('organization.slugHintLine.checking')}
        </span>
      )}
      {hint.tone === 'ok' && (
        <span className="flex items-center gap-1.5 text-success">
          <CheckCircle size={14} weight="fill" aria-hidden />
          <span>
            <code className="font-mono">{hint.slug}</code>{' '}
            {t('organization.slugHintLine.isAvailable')}
          </span>
        </span>
      )}
      {hint.tone === 'error' && (
        <span className="flex items-center gap-1.5 text-error">
          <WarningCircle size={14} weight="fill" aria-hidden /> {hint.message}
        </span>
      )}
      {hint.tone === 'unknown' && <span className="text-warning">{hint.message}</span>}
      {hint.tone === 'idle' && (
        <span className="opacity-65">
          {t('organization.slugHintLine.lowercaseLettersNumbersAndHyphens')}
        </span>
      )}
    </span>
  );
}
