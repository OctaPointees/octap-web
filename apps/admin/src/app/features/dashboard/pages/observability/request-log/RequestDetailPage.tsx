import type { ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ArrowLeft, Path } from 'phosphor-react';
import { cn } from '@octap/shared/utils';
import { CATEGORY_LABELS, fmtLatency, fmtMoment, statusTone } from '../domain';
import { useRequestLog } from '../hooks';
import { ErrorState, Loading, PageTitle, RecordedNotice } from '../components/Bits';
import { t } from '@octap/shared/i18n';
import { partnerTracePath } from '../../partners/trace';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-2 border-b border-base-200 py-2 text-sm last:border-0">
      <dt className="opacity-60">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

/**
 * One call on its own page (`/observability/requests/:requestId`), with Core's error body. Opening
 * it is recorded in the organization that made it. Back finds the request log's period and filters
 * as they were (kept by `RequestLogPage`).
 */
export function RequestDetailPage() {
  const { requestId = '' } = useParams();
  const { search } = useLocation();
  const call = useRequestLog(requestId);
  const data = call.data;
  return (
    <div className="flex flex-col gap-4">
      <Link
        to={{ pathname: '/observability/requests', search }}
        className="btn btn-ghost btn-sm w-fit"
      >
        <ArrowLeft size={16} aria-hidden /> {t('observability.requestDetailPanel.requestLog')}
      </Link>
      <PageTitle
        title={
          data ? (
            <span className="font-mono">{`${data.method} ${data.route}`}</span>
          ) : (
            t('observability.requestDetailPanel.request')
          )
        }
        description={<code className="text-xs">{requestId}</code>}
      />
      {call.error ? (
        <ErrorState
          error={call.error}
          what={t('observability.errorState.thisRequest')}
          onRetry={() => void call.refetch()}
        />
      ) : !data ? (
        <Loading label={t('observability.requestDetailPanel.loadingTheRequest')} />
      ) : (
        <div className="flex max-w-3xl flex-col gap-4">
          <RecordedNotice>
            {t('observability.requestDetailPanel.openingACallIsRecordedIn', {
              organizationName: data.organizationName,
            })}
          </RecordedNotice>
          <Link
            className="btn btn-sm btn-soft w-fit"
            to={partnerTracePath(data.organizationId, requestId)}
          >
            <Path size={16} aria-hidden /> {t('observability.requestDetailPanel.openInTrace')}
          </Link>
          <dl className="rounded-box border border-base-300 bg-base-100 px-4">
            <Row label={t('observability.requestDetailPanel.organization')}>
              {data.organizationName}
            </Row>
            <Row label={t('observability.requestDetailPanel.when')}>
              {fmtMoment(data.createdAt)}
            </Row>
            <Row label={t('observability.requestDetailPanel.status')}>
              <span className={cn('badge badge-soft badge-sm', statusTone(data.statusCode))}>
                {data.statusCode}
              </span>
            </Row>
            <Row label={t('observability.requestDetailPanel.latency')}>
              {fmtLatency(data.latencyMs)}
            </Row>
            <Row label={t('observability.requestDetailPanel.path')}>
              <code className="text-xs">{data.path}</code>
            </Row>
            <Row label={t('observability.requestDetailPanel.category')}>
              {CATEGORY_LABELS[data.category]}
            </Row>
            <Row label={t('observability.requestDetailPanel.apiKey')}>
              {data.credential.name}{' '}
              <code className="text-xs opacity-70">{data.credential.keyPrefix}…</code>
            </Row>
            <Row label={t('observability.requestDetailPanel.userAgent')}>
              {data.userAgent ?? '—'}
            </Row>
            {data.errorCode && (
              <Row label={t('observability.requestDetailPanel.errorCode')}>
                <code className="text-xs">{data.errorCode}</code>
              </Row>
            )}
            {data.errorMessage && (
              <Row label={t('observability.requestDetailPanel.error')}>{data.errorMessage}</Row>
            )}
          </dl>
          {data.errorBody !== null && data.errorBody !== undefined && (
            <div>
              <h3 className="mb-1 text-sm font-semibold">
                {t('observability.requestDetailPanel.errorBody')}
              </h3>
              <pre className="max-h-80 overflow-auto rounded-box bg-base-200 p-3 text-xs">
                {JSON.stringify(data.errorBody, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
