import type { ReactNode } from 'react';
import { Path } from 'phosphor-react';
import { Link } from 'react-router';
import { SidePanel } from '@octap/shared/components';
import { traceableCall } from '@/app/trace/domain/trace';
import { useTraceLink } from '@/app/trace/hooks/useTraceLink';
import {
  CATEGORY_LABELS,
  fmtLatency,
  statusTone,
  useRequestLog,
  type RequestLogSource,
} from '@octap/shared/request-log';
import { cn } from '@/utils/cn';
import { Loader } from '@/components/shared/Loader';
import { DOCS } from '@/components/layout/docs';
import { fmtMoment } from '../domain/requestLog';
import { LogError } from './LogError';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 border-b border-base-200 py-2 text-sm last:border-0">
      <dt className="opacity-60">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

/** One call in full, with the error body Core answered when it failed. */
export function CallPanel({
  source,
  requestId,
  onClose,
}: {
  source: RequestLogSource;
  requestId: string | null;
  onClose: () => void;
}) {
  const call = useRequestLog(source, requestId);
  // Over this panel: closing the trace comes back to the call.
  const traceTo = useTraceLink();
  const data = call.data;
  return (
    <SidePanel
      open={!!requestId}
      onOpenChange={(open) => !open && onClose()}
      title={data ? `${data.method} ${data.route}` : 'API call'}
      description={requestId ? `Request ID ${requestId}` : ''}
    >
      {call.error ? (
        <LogError error={call.error} what="this call" onRetry={() => void call.refetch()} />
      ) : !data ? (
        <Loader variant="loading2" size="md" block className="min-h-40" />
      ) : (
        <div className="flex flex-col gap-4">
          {/* The call's main action: follow it to verification and its webhooks. */}
          {traceableCall(data) && (
            <Link className="btn btn-primary btn-sm self-start" to={traceTo(data.requestId)}>
              <Path size={16} aria-hidden /> Trace this call
            </Link>
          )}
          <dl>
            <Row label="When">{fmtMoment(data.createdAt)}</Row>
            <Row label="Status">
              <span className={cn('badge badge-soft badge-sm', statusTone(data.statusCode))}>
                {data.statusCode}
              </span>
            </Row>
            <Row label="Latency">{fmtLatency(data.latencyMs)}</Row>
            <Row label="Path">
              <code className="font-mono text-xs">{data.path}</code>
            </Row>
            <Row label="Area">{CATEGORY_LABELS[data.category]}</Row>
            <Row label="API key">
              {data.credential.name}{' '}
              <code className="font-mono text-xs opacity-70">{data.credential.keyPrefix}…</code>
            </Row>
            <Row label="User agent">{data.userAgent ?? '—'}</Row>
            {data.errorCode && (
              <Row label="Error code">
                <code className="font-mono text-xs">{data.errorCode}</code>
              </Row>
            )}
            {data.errorMessage && <Row label="Error">{data.errorMessage}</Row>}
            {data.statusCode >= 400 && (
              <Row label="What to do">
                <a className="link" href={DOCS.errors} target="_blank" rel="noreferrer">
                  What {data.statusCode} means and how to fix it
                </a>
              </Row>
            )}
          </dl>
          {data.errorBody !== null && data.errorBody !== undefined && (
            <div>
              <h3 className="mb-1 text-sm font-semibold">What OctaP answered</h3>
              <pre className="max-h-80 overflow-auto rounded-box bg-base-200 p-3 font-mono text-xs">
                {JSON.stringify(data.errorBody, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </SidePanel>
  );
}
