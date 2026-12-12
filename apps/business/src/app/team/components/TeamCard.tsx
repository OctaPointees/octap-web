import type { ReactNode } from 'react';
import { Loader } from '@/components/shared/Loader';
import { t } from '@octap/shared/i18n';

/** A titled card on the team page, with a count beside the title. */
export function TeamCard({
  title,
  count,
  actions,
  children,
}: {
  title: string;
  count?: number;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-box border border-base-300 bg-base-100">
      <header className="flex items-center gap-2 border-b border-base-300 px-5 py-3">
        <h2 className="font-semibold">{title}</h2>
        {count !== undefined && <span className="badge badge-ghost badge-sm">{count}</span>}
        {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

/** Shown in a team card while its list loads. */
export function TeamCardLoader({ label }: { label: string }) {
  return <Loader label={label} block className="min-h-24" />;
}

/** A list that failed to load, with a retry. */
export function TeamCardMessage({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 px-5 py-4 text-sm">
      <p className="flex-1 opacity-80">{error.message}</p>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
        {t('team.teamCard.tryAgain')}
      </button>
    </div>
  );
}
