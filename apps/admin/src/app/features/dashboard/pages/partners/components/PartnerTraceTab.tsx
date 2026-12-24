import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowClockwise, MagnifyingGlass, Path } from 'phosphor-react';
import type { Trace, TraceWrite } from '@octap/internal-sdk';
import { Button } from '@octap/shared/components';
import {
  EvidenceStateBadge,
  failureReason,
  stateOfRecord,
  waitingReason,
  type EvidenceState,
} from '@octap/shared/evidence';
import { fmt, t } from '@octap/shared/i18n';

import {
  EmptyState,
  ErrorState,
  Loading,
  RecordedNotice,
} from '../../observability/components/Bits';
import { transactionTypeLabel } from '../members';
import {
  TRACE_KEY_MAX,
  deliveryStatusLabel,
  requestAbsentLabel,
  sealAbsentLabel,
  traceStepLabel,
} from '../trace';
import { usePartnerMember } from '../usePartnerMembers';
import { usePartnerTrace } from '../usePartnerTrace';

/**
 * Trace for a System Admin (`/partners/:id/trace?key=`): paste a request ID, transaction ID, serial,
 * record digest or order reference and read what happened to it in this organization, read only.
 * Each read is recorded in the organization's audit log.
 */
export function PartnerTraceTab({ organizationId }: { organizationId: string }) {
  const [params, setParams] = useSearchParams();
  const key = params.get('key')?.trim() || null;
  const [draft, setDraft] = useState(key ?? '');
  const trace = usePartnerTrace(organizationId, key);
  const look = (next: string) => {
    const value = next.trim();
    setDraft(value);
    setParams(value ? { key: value } : {});
  };

  return (
    <div className="flex flex-col gap-3">
      <RecordedNotice>
        {t('partners.trace.recorded')} <code>{t('partners.trace.auditAction')}</code>
      </RecordedNotice>
      <form
        className="flex flex-wrap items-end gap-2 rounded-box border border-base-300 bg-base-100 p-3"
        onSubmit={(event) => {
          event.preventDefault();
          look(draft);
        }}
      >
        <label className="flex min-w-64 flex-1 flex-col gap-1">
          <span className="text-xs font-medium opacity-70">{t('partners.trace.keyLabel')}</span>
          <input
            className="input input-sm w-full font-mono"
            value={draft}
            maxLength={TRACE_KEY_MAX}
            placeholder={t('partners.trace.keyPlaceholder')}
            spellCheck={false}
            autoCapitalize="off"
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        <Button
          type="submit"
          icon={MagnifyingGlass}
          className="btn-sm btn-primary"
          disabled={!draft.trim()}
        >
          {t('partners.trace.trace')}
        </Button>
        {key && (
          <Button
            icon={ArrowClockwise}
            className="btn-sm btn-ghost"
            loading={trace.isFetching}
            onClick={() => void trace.refetch()}
          >
            {t('partners.trace.reload')}
          </Button>
        )}
      </form>

      {!key ? (
        <EmptyState icon={Path} title={t('partners.trace.pasteAKey')}>
          {t('partners.trace.pasteAKeyHint')}
        </EmptyState>
      ) : trace.error ? (
        <ErrorState
          error={trace.error}
          what={t('partners.trace.thisTrace')}
          onRetry={() => void trace.refetch()}
        />
      ) : !trace.data ? (
        <Loading label={t('partners.trace.tracing')} />
      ) : trace.data.status === 'NOT_FOUND' ? (
        <EmptyState icon={Path} title={t('partners.trace.nothingMatches')}>
          {t('partners.trace.pasteAKeyHint')}
        </EmptyState>
      ) : trace.data.status === 'CHOOSE' ? (
        <div className="rounded-box border border-base-300 bg-base-100 p-3 text-sm">
          <p className="mb-2">{t('partners.trace.severalMatch')}</p>
          <ul className="flex flex-col gap-1">
            {trace.data.choices.map((choice) => (
              <li key={`${choice.subject.type}:${choice.subject.id}`}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm h-auto w-full justify-between py-2 text-left font-normal"
                  onClick={() => look(choice.subject.id)}
                >
                  <span>{choice.summary}</span>
                  <span className="opacity-60">{fmt.dateTime(choice.at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <TraceView organizationId={organizationId} trace={trace.data.trace} />
      )}
    </div>
  );
}

/** A transaction's status as the verification badge; REVERSED is a later fact, said in words. */
function headState(trace: Trace): EvidenceState | null {
  const status = trace.transaction?.status;
  if (status === 'CONFIRMED') return 'confirmed';
  if (status === 'PENDING' || status === 'AWAITING_BUDGET') return 'pending';
  if (status === 'FAILED') return 'failed';
  const last = trace.ledger.at(-1)?.record;
  return !trace.transaction && last ? stateOfRecord(last) : null;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="opacity-60">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

/** The fact, who it belongs to, then each write: who asked, is it verified, where it is kept. */
function TraceView({ organizationId, trace }: { organizationId: string; trace: Trace }) {
  const { transaction, voucherCopy } = trace;
  const memberId = transaction?.organizationEndUserId ?? voucherCopy?.organizationEndUserId ?? '';
  const member = usePartnerMember(organizationId, memberId).data;
  const state = headState(trace);
  const memberName = member?.displayName ?? member?.email ?? null;

  return (
    <div className="flex flex-col gap-3">
      <section className="rounded-box border border-base-300 bg-base-100 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold">
            {transaction
              ? `${transactionTypeLabel(transaction.transactionType)} · ${t(
                  'partners.trace.points',
                  {
                    points: fmt.number(transaction.pointsAmount),
                  },
                )}`
              : voucherCopy?.voucherTitle}
          </h2>
          {state && <EvidenceStateBadge state={state} className="badge-sm" />}
          {transaction?.status === 'REVERSED' && (
            <span className="badge badge-ghost badge-sm">{t('partners.trace.reversed')}</span>
          )}
        </div>
        <dl className="mt-3 grid grid-cols-[8rem_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
          <Fact label={t('partners.trace.member')}>
            {memberId ? (
              <Link
                className="link-hover link"
                to={`/partners/${organizationId}/members/${memberId}`}
              >
                {memberName ?? <span className="font-mono text-xs">{memberId}</span>}
              </Link>
            ) : (
              '—'
            )}
          </Fact>
          {transaction?.receiptReference && (
            <Fact label={t('partners.trace.order')}>
              <span className="font-mono">{transaction.receiptReference}</span>
            </Fact>
          )}
          {voucherCopy && (
            <Fact label={t('partners.trace.serial')}>
              <span className="font-mono">{voucherCopy.serialCode}</span>
            </Fact>
          )}
          <Fact label={t('partners.trace.id')}>
            <span className="font-mono text-xs">{transaction?.id ?? voucherCopy?.id}</span>
          </Fact>
          <Fact label={t('partners.trace.at')}>
            {fmt.dateTime(transaction?.createdAt ?? voucherCopy?.claimedAt ?? '')}
          </Fact>
        </dl>
      </section>

      {trace.ledger.map((write, index) => (
        <WriteCard
          key={index}
          write={write}
          // A voucher copy's writes spend points, so a failure reads as a refused spend.
          transactionType={transaction?.transactionType ?? 'REDEEM'}
        />
      ))}

      <section className="rounded-box border border-base-300 bg-base-100 p-4 text-sm">
        <h3 className="mb-2 font-semibold">{t('partners.trace.webhooks')}</h3>
        {trace.deliveries.length === 0 ? (
          <p className="opacity-70">{t('partners.trace.noWebhook')}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {trace.deliveries.map((delivery) => (
              <li key={delivery.id}>
                <span className="font-mono">{delivery.eventType}</span> ·{' '}
                {deliveryStatusLabel(delivery.status)}
                {delivery.lastResponseStatus !== null &&
                  ` · HTTP ${delivery.lastResponseStatus}`} ·{' '}
                {t('partners.trace.attempts', { n: delivery.attemptCount })} ·{' '}
                {fmt.dateTime(delivery.createdAt)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** One write: the call that asked for it, its verification, and the daily record it is kept in. */
function WriteCard({ write, transactionType }: { write: TraceWrite; transactionType: string }) {
  const record = write.record;
  const state = record ? stateOfRecord(record) : null;
  const why =
    state === 'failed'
      ? failureReason({
          status: 'FAILED',
          transactionType: transactionType as never,
          failureCode: write.failureCode,
        })?.detail
      : state === 'pending'
        ? waitingReason(record?.waiting)?.detail
        : null;

  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-4">
      <h3 className="mb-2 font-semibold">{traceStepLabel(write.step)}</h3>
      <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
        <Fact label={t('partners.trace.request')}>
          {write.request ? (
            <span>
              <span className="font-mono">
                {write.request.method} {write.request.path}
              </span>{' '}
              {t('partners.trace.requestLine', {
                statusCode: write.request.statusCode,
                latencyMs: fmt.number(write.request.latencyMs),
                name: write.request.credential.name,
                createdAt: fmt.dateTime(write.request.createdAt),
              })}
            </span>
          ) : write.via ? (
            t('partners.trace.via', {
              name: write.via.user.label ?? write.via.user.id,
              app: write.via.clientName,
            })
          ) : write.actor && write.requestAbsent === 'CONSOLE' ? (
            t('partners.trace.byConsole', { name: write.actor.label ?? write.actor.id })
          ) : (
            requestAbsentLabel(write.requestAbsent ?? 'NOT_LOGGED')
          )}
        </Fact>
        <Fact label={t('partners.trace.verification')}>
          {state ? (
            <span className="flex flex-col items-start gap-1">
              <EvidenceStateBadge state={state} className="badge-sm" />
              {why && <span className="opacity-70">{why}</span>}
              {record?.confirmedAt && (
                <span className="opacity-70">{fmt.dateTime(record.confirmedAt)}</span>
              )}
              {record?.digest && (
                <code className="text-xs break-all opacity-70">{record.digest}</code>
              )}
            </span>
          ) : (
            <span className="opacity-70">{t('partners.trace.nothingToVerify')}</span>
          )}
        </Fact>
        <Fact label={t('partners.trace.kept')}>
          {write.sealedIn ? (
            t(
              write.sealedIn.status === 'SEALED'
                ? 'partners.trace.keptInDay'
                : 'partners.trace.keepingInDay',
              { day: fmt.date(write.sealedIn.periodStart) },
            )
          ) : write.sealedAbsent ? (
            <span className="opacity-70">{sealAbsentLabel(write.sealedAbsent)}</span>
          ) : (
            '—'
          )}
        </Fact>
      </dl>
    </section>
  );
}
