import type { ReactNode } from 'react';
import { Path } from 'phosphor-react';
import { Link } from 'react-router';
import { SidePanel } from '@octap/shared/components';
import { traceableCall } from '@/app/trace/domain/trace';
import { useTraceLink, useTrailState } from '@/app/trace/hooks/useTraceLink';
import {
  CATEGORY_LABELS,
  fmtLatency,
  statusTone,
  useRequestLog,
  type RequestLogSource,
} from '@octap/shared/request-log';
import { cn } from '@/utils/cn';
import { Loader } from '@/components/shared/Loader';
import { StatusBadge } from '@/components/shared/Display';
import { TX_LABEL } from '@/app/transactions/domain/transactions';
import { transactionNowReason } from '@octap/shared/evidence';
import { DOCS } from '@/components/layout/docs';
import { fmtMoment } from '../domain/requestLog';
import { LogError } from './LogError';
import { t } from '@octap/shared/i18n';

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
  const trailState = useTrailState();
  const data = call.data;
  return (
    <SidePanel
      open={!!requestId}
      onOpenChange={(open) => !open && onClose()}
      title={data ? `${data.method} ${data.route}` : t('request-log.callPanel.apiCall')}
      description={
        requestId
          ? t('request-log.callPanel.requestIdRequestid', {
              requestId: requestId,
            })
          : ''
      }
    >
      {call.error ? (
        <LogError
          error={call.error}
          what={t('request-log.logError.thisCall')}
          onRetry={() => void call.refetch()}
        />
      ) : !data ? (
        <Loader variant="loading2" size="md" block className="min-h-40" />
      ) : (
        <div className="flex flex-col gap-4">
          {/* The call's main action: follow it to verification and its webhooks. */}
          {traceableCall(data) && (
            <Link
              className="btn btn-primary btn-sm self-start"
              to={traceTo(data.requestId)}
              state={trailState}
            >
              <Path size={16} aria-hidden /> {t('request-log.callPanel.traceThisCall')}
            </Link>
          )}
          <dl>
            <Row label={t('request-log.callPanel.when')}>{fmtMoment(data.createdAt)}</Row>
            <Row label={t('request-log.callPanel.status')}>
              <span className={cn('badge badge-soft badge-sm', statusTone(data.statusCode))}>
                {data.statusCode}
              </span>
            </Row>
            <Row label={t('request-log.callPanel.latency')}>{fmtLatency(data.latencyMs)}</Row>
            <Row label={t('request-log.callPanel.path')}>
              <code className="font-mono text-xs">{data.path}</code>
            </Row>
            <Row label={t('request-log.callPanel.area')}>{CATEGORY_LABELS[data.category]}</Row>
            <Row label={t('request-log.callPanel.apiKey')}>
              {data.credential.name}{' '}
              <code className="font-mono text-xs opacity-70">{data.credential.keyPrefix}…</code>
            </Row>
            <Row label={t('request-log.callPanel.userAgent')}>{data.userAgent ?? '—'}</Row>
            {data.errorCode && (
              <Row label={t('request-log.callPanel.errorCode')}>
                <code className="font-mono text-xs">{data.errorCode}</code>
              </Row>
            )}
            {data.errorMessage && (
              <Row label={t('request-log.callPanel.error')}>{data.errorMessage}</Row>
            )}
            {data.statusCode >= 400 && (
              <Row label={t('request-log.callPanel.whatToDo')}>
                <a className="link" href={DOCS.errors} target="_blank" rel="noreferrer">
                  {t('request-log.callPanel.whatStatuscodeMeansAndHowTo', {
                    statusCode: data.statusCode,
                  })}
                </a>
              </Row>
            )}
          </dl>
          {/* The transactions the call made, read live: a reserve still waiting for the customer says so here. */}
          {data.transactions?.length ? (
            <div>
              <h3 className="mb-1 text-sm font-semibold">
                {t('request-log.callPanel.whatThisCallMade')}
              </h3>
              <ul className="divide-y divide-base-300 rounded-box border border-base-300">
                {data.transactions.map((tx) => {
                  const reason = transactionNowReason(tx);
                  return (
                    <li key={tx.transactionId} className="flex items-start gap-3 px-3 py-2 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 font-medium">
                          {TX_LABEL[tx.transactionType] ?? tx.transactionType}
                          <StatusBadge status={tx.status.toLowerCase()} />
                        </p>
                        {reason && (
                          <p className={cn('text-xs', reason.failed ? 'text-error' : 'opacity-70')}>
                            {reason.detail}
                          </p>
                        )}
                      </div>
                      <Link
                        className="btn btn-ghost btn-xs"
                        to={traceTo(tx.transactionId)}
                        state={trailState}
                      >
                        <Path size={14} aria-hidden /> {t('request-log.callPanel.traceIt')}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
          {data.errorBody !== null && data.errorBody !== undefined && (
            <div>
              <h3 className="mb-1 text-sm font-semibold">
                {t('request-log.callPanel.whatOctapAnswered')}
              </h3>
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
