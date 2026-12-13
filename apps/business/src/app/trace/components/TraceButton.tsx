import { Path } from 'phosphor-react';
import { Link } from 'react-router';
import { useTraceLink, useTrailState } from '../hooks/useTraceLink';
import { t } from '@octap/shared/i18n';

/**
 * The one Trace entry every fact shows (a transaction, a member's voucher, an audit row, a call, a
 * webhook delivery): the same icon in the same place, opening the trace over the page that is open.
 * It stops the click, so a row that opens something else keeps doing so.
 */
export function TraceButton({ traceKey, label }: { traceKey: string; label?: string }) {
  const traceTo = useTraceLink();
  const state = useTrailState();
  const text = label ?? t('trace.traceButton.traceThis');
  return (
    <Link
      to={traceTo(traceKey)}
      state={state}
      onClick={(event) => event.stopPropagation()}
      className="btn btn-ghost btn-xs btn-square min-w-0"
      aria-label={text}
      title={text}
    >
      <Path size={14} aria-hidden />
    </Link>
  );
}
