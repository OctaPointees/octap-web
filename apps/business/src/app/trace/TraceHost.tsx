import { useLocation, useNavigate } from 'react-router';
import { useExitValue } from '@octap/shared/components';
import { TracePanel } from './components/TracePanel';
import { readTraceKey, traceSearch } from './domain/trace';
import { useTrace } from './hooks/useTrace';

/**
 * The organization's one trace view, opened by `?trace=` on any page: the top-bar search and the
 * Trace links all land here. It keeps the last key while it closes, so the panel slides away with
 * its content. Closing removes only `trace`, so the page underneath keeps its own filters.
 */
export function TraceHost() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const key = readTraceKey(new URLSearchParams(search));
  const shown = useExitValue(key);
  const query = useTrace(shown);
  return (
    <TracePanel
      open={!!key}
      onOpenChange={(open) =>
        !open && navigate({ pathname, search: traceSearch(search, null) }, { replace: true })
      }
      traceKey={shown}
      result={query.data}
      error={query.error}
      onRetry={() => void query.refetch()}
      onChoose={(subject) => navigate({ pathname, search: traceSearch(search, subject.id) })}
    />
  );
}
