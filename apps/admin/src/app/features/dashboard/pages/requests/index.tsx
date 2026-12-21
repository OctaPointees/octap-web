import { useState, type FormEvent } from 'react';
import { REQUEST_STATUS_TONES, requestStatusLabel, requestTypeLabel } from './labels';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { formatDistanceToNow } from 'date-fns';
import {
  ArrowClockwise,
  CheckCircle,
  CheckSquareOffset,
  Clock,
  Copy,
  Lightning,
  ListBullets,
  MagnifyingGlass,
  Rows,
  Warning,
  XCircle,
} from 'phosphor-react';

import { Button } from '@octap/shared/components';
import { TableCard } from '@/components/shared/TableCard';

import type { ChangeRequest } from './types';
import { useChangeRequests, usePlatformApplications } from './hooks';
import { VerificationsPage } from '../verifications';
import { useVerificationQueue } from '../verifications/hooks';
import { PriorRejectionMark } from './components/PriorRejectionMark';
import {
  inRequestView,
  oldestFirst,
  readRequestView,
  requestsPath,
  type RequestView,
} from './queue';
import { appliedWithoutReview, isProgramRequestType, programSummaryTerms } from './program';
import { cn } from '@octap/shared/utils';
import type { ColumnDef } from '@tanstack/react-table';
import { ColumnMenu } from '@/components/shared/ColumnMenu';
import { StickyBar } from '@/components/shared/StickyBar';
import { StatFilter } from '@/components/shared/StatFilter';
import { dateFnsLocale, fmt, t } from '@octap/shared/i18n';

/**
 * Waiting applications by where their identity check stands (only passed ones reach the queue,
 * 2026-12-21): `passed` verified by eKYC (and a company's certificate accepted), `documents` a
 * certificate or authorization papers waiting to be checked, or a tax ID or CCCD clash.
 */
type IdentityView = 'all' | 'passed' | 'documents';
const IDENTITY_STATUS: Record<Exclude<IdentityView, 'all'>, string> = {
  passed: 'VERIFIED',
  documents: 'IN_REVIEW',
};

/** A long id cut to its first 8 characters, the rest in the tooltip. */
const shortId = (id: string) => (id.length > 12 ? `${id.slice(0, 8)}…` : id);

/**
 * `/requests`: two tabs. Requests (the default) is the queue of applications and change requests;
 * `?tab=verifications` holds active organizations' identity checks waiting for a decision (the
 * former Identity checks page, merged here 2026-12-21), shown only while one waits.
 */
export function RequestsPage() {
  const [params, setParams] = useSearchParams();
  const verifications = useVerificationQueue();
  const tab = params.get('tab') === 'verifications' ? 'verifications' : 'requests';
  const waiting = verifications.data?.length ?? 0;
  const open = (next: 'requests' | 'verifications') =>
    setParams(next === 'verifications' ? { tab: next } : {}, { replace: true });
  return (
    <div className="flex flex-col gap-4">
      {/* The second tab shows only while something waits there, or once opened by its link. */}
      {(waiting > 0 || tab === 'verifications') && (
        <div role="tablist" className="tabs tabs-border w-fit">
          {(['requests', 'verifications'] as const).map((of) => (
            <button
              key={of}
              type="button"
              role="tab"
              aria-selected={tab === of}
              className={cn('tab gap-2', tab === of && 'tab-active')}
              onClick={() => open(of)}
            >
              {t(`requests.tabs.${of}`)}
              {of === 'verifications' && waiting > 0 && (
                <span className="badge badge-warning badge-xs tabular-nums">
                  {fmt.number(waiting)}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      {tab === 'verifications' ? (
        <>
          <p className="text-sm opacity-70">{t('requests.tabs.verificationsDescription')}</p>
          <VerificationsPage />
        </>
      ) : (
        <ChangeRequestsList />
      )}
    </div>
  );
}

/**
 * The review queue: every change request across organizations. It opens on Pending, oldest first.
 * The view (`?status=pending|approved|rejected|auto|all`) lives in the URL; a row opens the
 * request's own page (`/requests/:id`), which the dashboard and notifications link to as well.
 */
function ChangeRequestsList() {
  const requestsQuery = useChangeRequests();
  const [params, setParams] = useSearchParams();
  const view = readRequestView(params.get('status'));
  const navigate = useNavigate();
  // An older link to a request's dialog (`?id=`) opens its page.
  const legacyId = params.get('id');
  const setView = (next: RequestView) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        updated.set('status', next);
        updated.delete('id');
        return updated;
      },
      { replace: true },
    );
  const setOpened = (id: string) => void navigate(requestsPath({ id, status: view }));

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [isCompact, setIsCompact] = useState(false);
  const [disabledCols, setDisabledCols] = useState(
    new Set<string>([t('requests.requests.requestDetails')]),
  );

  const [identityView, setIdentityView] = useState<IdentityView>('all');
  // Earlier rejected applications with the same CCCD or tax ID: a red mark, nothing on a first one.
  const applications = usePlatformApplications();
  const priorRejections = new Map(
    (applications.data ?? []).map((application) => [application.id, application.priorRejections]),
  );
  const inIdentityView = (request: ChangeRequest, of: IdentityView) =>
    of === 'all' ||
    (request.requestType === 'CREATE_ORGANIZATION' &&
      request.verificationStatus === IDENTITY_STATUS[of]);

  const requests = requestsQuery.data ?? [];
  const count = (of: RequestView) =>
    fmt.number(requests.filter((request) => inRequestView(request, of)).length);
  const normalizedSearch = appliedSearch.trim().toLocaleLowerCase();
  const filteredRequests = requests.filter((request) => {
    const matchesStatus =
      inRequestView(request, view) && (view !== 'pending' || inIdentityView(request, identityView));
    const searchableText = [
      request.id,
      request.organizationId,
      request.organizationName,
      request.requestType,
      requestTypeLabel(request.requestType),
      request.requesterEmail,
      request.reviewerEmail,
      request.initialOwnerName,
      request.initialOwnerEmail,
      request.status,
      requestStatusLabel(request.status),
      request.reason,
      JSON.stringify(request.payload),
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase();

    return matchesStatus && (!normalizedSearch || searchableText.includes(normalizedSearch));
  });

  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAppliedSearch(searchInput);
  };

  if (legacyId) return <Navigate to={requestsPath({ id: legacyId, status: view })} replace />;
  if (requestsQuery.isPending) {
    return (
      <div className="flex flex-col gap-4 screen-wrapper place-center">
        <span className="loading loading-spinner" />
        {t('requests.requests.loadingChangeRequests')}
      </div>
    );
  }

  if (requestsQuery.isError) {
    return (
      <div className="flex flex-col gap-6 screen-wrapper place-center ring ring-base-300 rounded-box">
        <Warning size={60} className="text-error" />
        <div className="text-center">
          <h1 className="font-bold">{t('requests.requests.couldNotLoadChangeRequests')}</h1>
          <p className="mt-1 text-sm text-base-content/70">
            {requestsQuery.error instanceof Error
              ? requestsQuery.error.message
              : t('requests.requests.anUnexpectedErrorOccurredWhileFetching')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            icon={ArrowClockwise}
            className="btn-primary"
            onClick={() => void requestsQuery.refetch()}
          >
            {t('requests.requests.retry')}
          </Button>
          <Button
            icon={Copy}
            onClick={() =>
              void navigator.clipboard.writeText(JSON.stringify(requestsQuery.error, null, 2))
            }
          >
            {t('requests.requests.copyError')}
          </Button>
        </div>
      </div>
    );
  }

  const COLUMNS: Array<ColumnDef<ChangeRequest> & { name: string }> = [
    {
      enableColumnFilter: true,
      accessorKey: 'requestType',
      header: () => t('requests.features.request'),
      name: t('requests.requests.request'),
      cell: ({ row }) =>
        isCompact ? (
          <div className="flex items-center gap-1.5 py-1 font-semibold truncate">
            {requestTypeLabel(row.original.requestType)}
            <PriorRejectionMark rejections={priorRejections.get(row.original.id)} />
          </div>
        ) : (
          <div className="py-1 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold">
              {requestTypeLabel(row.original.requestType)}
              <PriorRejectionMark rejections={priorRejections.get(row.original.id)} />
            </div>
            {isProgramRequestType(row.original.requestType) && (
              <ul className="space-y-0.5 text-xs font-medium whitespace-normal">
                {programSummaryTerms(row.original.requestType, row.original.payload).map((term) => (
                  <li key={term}>{term}</li>
                ))}
              </ul>
            )}
            <div className="text-xs text-base-content/60" title={row.original.id}>
              {t('requests.requests.idValue', { id: shortId(row.original.id) })}
            </div>
            {row.original.organizationId ? (
              <Link
                className="text-xs text-primary hover:underline"
                to={`/partners/${row.original.organizationId}`}
              >
                {row.original.organizationName ||
                  t('requests.requests.organizationShortId', {
                    id: shortId(row.original.organizationId),
                  })}
              </Link>
            ) : (
              <div className="text-xs text-base-content/60">
                {t('requests.requests.organizationNotAssigned')}
              </div>
            )}
          </div>
        ),
    },
    {
      accessorKey: 'requesterEmail',
      header: () => t('requests.features.requester'),
      name: t('requests.requests.requester'),
      cell: ({ row }) =>
        isCompact ? (
          <div className="py-1 font-medium truncate">
            {row.original.initialOwnerName || row.original.requesterEmail || '—'}
          </div>
        ) : (
          <div className="py-1 space-y-1">
            <div className="font-medium">
              {row.original.initialOwnerName || row.original.requesterEmail || '—'}
            </div>

            {row.original.initialOwnerName && row.original.requesterEmail && (
              <div className="text-xs text-base-content/60">{row.original.requesterEmail}</div>
            )}
            {row.original.initialOwnerEmail && (
              <div className="text-xs text-base-content/60">
                {t('requests.requests.initialOwnerInitialowneremail', {
                  initialOwnerEmail: row.original.initialOwnerEmail,
                })}
              </div>
            )}
          </div>
        ),
    },
    {
      accessorKey: 'payload',
      header: () => t('requests.requests.requestDetails'),
      name: t('requests.requests.requestDetails'),
      cell: ({ getValue }) => {
        const payload = getValue<unknown>();
        const details =
          payload && typeof payload === 'object'
            ? JSON.stringify(payload)
            : String(payload ?? t('requests.requests.noDetailsProvided'));

        return (
          <div
            className={cn('whitespace-normal text-xs truncate font-mono line-clamp-3', {
              'line-clamp-1': isCompact,
            })}
          >
            {details}
          </div>
        );
      },
    },
    {
      accessorKey: 'createdAt',
      header: () => t('requests.features.submitted'),
      name: t('requests.requests.submitted'),
      cell: ({ getValue }) => (
        <time
          dateTime={getValue<string>()}
          className="whitespace-nowrap tabular-nums"
          title={formatDistanceToNow(new Date(getValue<string>()), {
            addSuffix: true,
            locale: dateFnsLocale(),
          })}
        >
          {fmt.dateTime(getValue<string>())}
        </time>
      ),
    },
    {
      accessorKey: 'status',
      header: () => t('requests.requests.statusReason'),
      name: t('requests.requests.statusReason'),
      enableColumnFilter: true,
      cell: ({ row }) => {
        const status = row.original.status;
        const badgeClass = REQUEST_STATUS_TONES[status] ?? 'badge-ghost';
        if (isCompact) {
          return <span className={`badge ${badgeClass}`}>{requestStatusLabel(status)}</span>;
        }

        return (
          <div className="py-1 space-y-1">
            <span className={`badge ${badgeClass} mb-4`}>{requestStatusLabel(status)}</span>
            {/* A pending request has no decision yet, so no reason to miss. */}
            {(row.original.reason || status !== 'PENDING') && (
              <div className="text-xs whitespace-normal text-base-content/70">
                {row.original.reason || t('requests.requests.noReasonProvided')}
              </div>
            )}
            {row.original.reviewerEmail && (
              <div className="text-xs text-base-content/60">
                {t('requests.requests.reviewedByRevieweremail', {
                  reviewerEmail: row.original.reviewerEmail,
                })}
              </div>
            )}
            {appliedWithoutReview(row.original) && (
              <div className="text-xs text-base-content/60">
                {row.original.requestType === 'BUDGET_TOP_UP'
                  ? t('requests.requests.autoApprovedWithinTheApprovedCap')
                  : t('requests.requests.autoApprovedConfirmedByTheOwner')}
              </div>
            )}
          </div>
        );
      },
    },
  ];

  const FILTER_COLUMNS = COLUMNS.filter((_) => !disabledCols.has(_.name));

  const TOGGLE_COLUMN = (colName: string) => {
    const cols = new Set(disabledCols);
    cols[cols.has(colName) ? 'delete' : 'add'](colName);

    setDisabledCols(cols);
  };

  return (
    <div className="flex flex-col gap-3">
      <StickyBar className="flex flex-wrap items-center gap-2">
        <form onSubmit={applySearch} className="flex min-w-0 flex-1 sm:max-w-md">
          <label className="input input-sm w-full">
            <MagnifyingGlass />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={t('requests.requests.searchRequests')}
              autoComplete="off"
              spellCheck={false}
              aria-label={t('requests.requests.searchChangeRequests')}
            />
          </label>
        </form>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {requestsQuery.dataUpdatedAt > 0 && (
            <span className="text-xs text-base-content/60 max-md:hidden">
              {t('requests.requests.updatedDataupdatedat', {
                dataUpdatedAt: formatDistanceToNow(requestsQuery.dataUpdatedAt, {
                  locale: dateFnsLocale(),
                  addSuffix: true,
                }),
              })}
            </span>
          )}
          <ColumnMenu
            columns={COLUMNS.map((column) => column.name)}
            hidden={disabledCols}
            onToggle={TOGGLE_COLUMN}
          />
          <Button
            type="button"
            className="btn-sm"
            icon={isCompact ? ListBullets : Rows}
            aria-pressed={isCompact}
            title={
              isCompact
                ? t('requests.requests.switchToDetailedTable')
                : t('requests.requests.switchToCompactTable')
            }
            onClick={() => setIsCompact((current) => !current)}
          >
            {isCompact ? t('requests.requests.compact') : t('requests.requests.detailed')}
          </Button>
          <Button
            className="btn-sm"
            icon={ArrowClockwise}
            loading={requestsQuery.isFetching}
            onClick={() => void requestsQuery.refetch()}
          >
            {t('requests.requests.reload')}
          </Button>
        </div>
      </StickyBar>

      <div className="grid divide-y divide-base-300 overflow-clip rounded-box border border-base-300 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-5">
        <StatFilter
          icon={Clock}
          title={t('requests.requests.pending')}
          value={count('pending')}
          note={t('requests.features.awaitingReviewOldestFirst')}
          tone="warning"
          active={view === 'pending'}
          onClick={() => setView('pending')}
        />
        <StatFilter
          icon={CheckCircle}
          title={t('requests.requests.approved')}
          value={count('approved')}
          note={t('requests.features.approvedByASystemAdmin')}
          tone="success"
          active={view === 'approved'}
          onClick={() => setView('approved')}
        />
        <StatFilter
          icon={XCircle}
          title={t('requests.requests.rejected')}
          value={count('rejected')}
          note={t('requests.requests.rejectedWithReason')}
          tone="primary"
          active={view === 'rejected'}
          onClick={() => setView('rejected')}
        />
        <StatFilter
          icon={Lightning}
          title={t('requests.requests.appliedWithoutReview')}
          value={count('auto')}
          note={t('requests.requests.autoApplied')}
          tone="primary"
          active={view === 'auto'}
          onClick={() => setView('auto')}
        />
        <StatFilter
          icon={CheckSquareOffset}
          title={t('requests.requests.allRequests')}
          value={count('all')}
          note={t('requests.features.everyOrganizationLessThoseAppliedWithout')}
          tone="primary"
          active={view === 'all'}
          onClick={() => setView('all')}
        />
      </div>

      {view === 'pending' && (
        <div role="tablist" className="tabs tabs-box tabs-sm w-fit">
          {(['all', 'passed', 'documents'] as const).map((of) => (
            <button
              key={of}
              type="button"
              role="tab"
              aria-selected={identityView === of}
              className={cn('tab gap-2', identityView === of && 'tab-active')}
              onClick={() => setIdentityView(of)}
            >
              {t(`requests.identityViews.${of}`)}
              <span className="badge badge-ghost badge-xs tabular-nums">
                {fmt.number(
                  requests.filter(
                    (request) => inRequestView(request, 'pending') && inIdentityView(request, of),
                  ).length,
                )}
              </span>
            </button>
          ))}
        </div>
      )}

      <section className="min-w-0">
        <TableCard<ChangeRequest>
          // Each view starts in its own order: the queue oldest first, history newest first.
          key={view}
          data={filteredRequests}
          initialState={{
            sorting: [{ id: 'createdAt', desc: !oldestFirst(view) }],
          }}
          emptyMessage={
            view === 'pending' && !normalizedSearch
              ? t('requests.requests.nothingIsWaitingForReview')
              : t('requests.requests.noRequestsMatchTheCurrentFilters')
          }
          columns={FILTER_COLUMNS}
          rowProps={(request) => ({
            className: 'cursor-pointer hover:bg-primary/5',
            tabIndex: 0,
            'aria-label': t('requests.requests.openRequestFrom', {
              type: requestTypeLabel(request.requestType),
              org: request.organizationName ?? t('requests.requests.anOrganization'),
            }),
            onClick: (event) => {
              // A link or button inside the row does its own thing.
              if ((event.target as HTMLElement).closest('a, button')) return;
              setOpened(request.id);
            },
            onKeyDown: (event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              setOpened(request.id);
            },
          })}
        />
      </section>
    </div>
  );
}
