import { useLocation, useNavigate } from 'react-router';
import { useExitValue } from '@octap/shared/components';
import { TracePanel } from './components/TracePanel';
import { readTraceKey, readTrail, trailBack, trailOnward, traceSearch } from './domain/trace';
import { useTrace } from './hooks/useTrace';

/**
 * The organization's one trace view, opened by `?trace=` on any page: the top-bar search and the
 * Trace links all land here. It keeps the last key while it closes, so the panel slides away with
 * its content. A trace reached from another (a key's transactions, then one of them) offers Back;
 * closing returns to the page the first trace opened over, with that page's own filters.
 */
export function TraceHost() {
  const { pathname, search, state } = useLocation();
  const navigate = useNavigate();
  const key = readTraceKey(new URLSearchParams(search));
  const shown = useExitValue(key);
  const query = useTrace(shown);
  const trail = readTrail(state);
  const back = trailBack(trail);
  return (
    <TracePanel
      open={!!key}
      onOpenChange={(open) => {
        if (open) return;
        if (trail.origin) navigate(trail.origin, { replace: true });
        else navigate({ pathname, search: traceSearch(search, null) }, { replace: true });
      }}
      onBack={back ? () => navigate(back.to, { state: back.state }) : undefined}
      traceKey={shown}
      result={query.data}
      error={query.error}
      onRetry={() => void query.refetch()}
      onChoose={(subject) =>
        navigate(
          { pathname, search: traceSearch(search, subject.id) },
          { state: trailOnward(trail, `${pathname}${search}`) },
        )
      }
    />
  );
}
