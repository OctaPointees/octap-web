import type { ReactNode } from 'react';
import { CheckCircle, Circle, LockSimple } from 'phosphor-react';
import { cn } from '@/utils/cn';
import { t } from '@octap/shared/i18n';

export type StepState = 'done' | 'todo' | 'unknown';

/** One step of a setup checklist. */
export function Step({
  state,
  title,
  detail,
  action,
}: {
  state: StepState;
  title: string;
  /** Left out where the title says enough. */
  detail?: string;
  action?: ReactNode;
}) {
  const StepIcon = state === 'done' ? CheckCircle : state === 'unknown' ? LockSimple : Circle;
  return (
    <li className="flex items-start gap-3">
      <StepIcon
        size={20}
        weight={state === 'done' ? 'fill' : 'regular'}
        className={cn('mt-0.5 shrink-0', state === 'done' ? 'text-success' : 'opacity-40')}
        aria-label={
          state === 'done'
            ? t('dashboard.setupStep.done')
            : state === 'unknown'
              ? t('dashboard.setupStep.notAvailable')
              : t('dashboard.setupStep.toDo')
        }
      />
      <div className="min-w-0 flex-1">
        <p className={cn('font-medium', state === 'done' && 'opacity-60')}>{title}</p>
        {detail && <p className="text-sm opacity-60">{detail}</p>}
      </div>
      {state === 'todo' && action}
    </li>
  );
}
