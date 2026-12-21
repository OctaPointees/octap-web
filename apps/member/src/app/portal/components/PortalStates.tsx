import { useEffect, useState } from 'react';
import { CloudSlash, WifiSlash } from 'phosphor-react';
import { useQueryClient } from '@tanstack/react-query';
import { Card } from '@/app/layout/MemberShell';
import { formatClock } from '../portal-words';
import { t } from '@octap/shared/i18n';
import { Button } from '@octap/shared/components';

/** Core didn't answer: say so plainly, and offer to ask again. */
export function PortalProblem({ onRetry }: { onRetry: () => void }) {
  return (
    <Card>
      <div className="flex flex-col items-center gap-3 py-6 text-center" role="alert">
        <CloudSlash size={36} className="text-base-content/50" aria-hidden />
        <p className="text-lg font-semibold">
          {t('portal.portalStates.weCantLoadYourRewardsRight')}
        </p>
        <p className="text-sm text-base-content/70">
          {t('portal.portalStates.pleaseTryAgainInAMoment')}
        </p>
        <Button type="button" className="btn-primary min-h-11" onClick={onRetry}>
          {t('portal.portalStates.tryAgain')}
        </Button>
      </div>
    </Card>
  );
}

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

/** Offline, the portal keeps what it last loaded and says when that was. */
export function OfflineNote() {
  const online = useOnline();
  const queryClient = useQueryClient();
  if (online) return null;
  const loadedAt = Math.max(
    0,
    ...queryClient
      .getQueryCache()
      .findAll({ queryKey: ['portal'] })
      .map((query) => query.state.dataUpdatedAt),
  );
  return (
    <p
      className="flex items-center gap-2 rounded-box bg-base-300/60 px-4 py-3 text-sm"
      role="status"
    >
      <WifiSlash size={18} aria-hidden />
      {loadedAt
        ? t('portal.portalStates.youreOfflineShowingWhatWeLoaded', {
            value: formatClock(new Date(loadedAt)),
          })
        : t('portal.portalStates.youreOffline')}
    </p>
  );
}

/** The page's shape while it loads. */
export function PortalSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label={label}>
      <div className="skeleton h-6 w-40" />
      <div className="skeleton h-32 w-full rounded-box" />
      <div className="skeleton h-32 w-full rounded-box" />
    </div>
  );
}
