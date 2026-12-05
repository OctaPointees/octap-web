import type { ReactNode } from 'react';
import { SidePanel } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { CATEGORY_LABELS, fmtLatency, fmtMoment, statusTone } from '../domain';
import { useRequestLog } from '../hooks';
import { ErrorState, Loading, RecordedNotice } from '../components/Bits';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-2 border-b border-base-200 py-2 text-sm last:border-0">
      <dt className="opacity-60">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

/** One call, with Core's error body. Opening it is recorded in the organization that made it. */
export function RequestDetailPanel({
  requestId,
  onClose,
}: {
  requestId: string | null;
  onClose: () => void;
}) {
  const call = useRequestLog(requestId);
  const data = call.data;
  return (
    <SidePanel
      open={!!requestId}
      onOpenChange={(open) => !open && onClose()}
      title={data ? `${data.method} ${data.route}` : 'Request'}
      description={requestId ?? ''}
    >
      {call.error ? (
        <ErrorState error={call.error} what="this request" onRetry={() => void call.refetch()} />
      ) : !data ? (
        <Loading label="Loading the request" />
      ) : (
        <div className="flex flex-col gap-4">
          <RecordedNotice>
            Opening a call is recorded in {data.organizationName}'s audit log.
          </RecordedNotice>
          <dl>
            <Row label="Organization">{data.organizationName}</Row>
            <Row label="When">{fmtMoment(data.createdAt)}</Row>
            <Row label="Status">
              <span className={cn('badge badge-soft badge-sm', statusTone(data.statusCode))}>
                {data.statusCode}
              </span>
            </Row>
            <Row label="Latency">{fmtLatency(data.latencyMs)}</Row>
            <Row label="Path">
              <code className="text-xs">{data.path}</code>
            </Row>
            <Row label="Category">{CATEGORY_LABELS[data.category]}</Row>
            <Row label="API key">
              {data.credential.name}{' '}
              <code className="text-xs opacity-70">{data.credential.keyPrefix}…</code>
            </Row>
            <Row label="User agent">{data.userAgent ?? '—'}</Row>
            {data.errorCode && (
              <Row label="Error code">
                <code className="text-xs">{data.errorCode}</code>
              </Row>
            )}
            {data.errorMessage && <Row label="Error">{data.errorMessage}</Row>}
          </dl>
          {data.errorBody !== null && data.errorBody !== undefined && (
            <div>
              <h3 className="mb-1 text-sm font-semibold">Error body</h3>
              <pre className="max-h-80 overflow-auto rounded-box bg-base-200 p-3 text-xs">
                {JSON.stringify(data.errorBody, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </SidePanel>
  );
}
