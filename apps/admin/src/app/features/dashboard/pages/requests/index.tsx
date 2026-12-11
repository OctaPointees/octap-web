import { useState, type FormEvent } from 'react';
import { requestTypeLabel } from './labels';
import { Link, useSearchParams } from 'react-router';
import { format, formatDistanceToNow } from 'date-fns';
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

import { Button, useExitValue } from '@octap/shared/components';
import { TableCard } from '@/components/shared/TableCard';

import { ChangeRequestActions } from './components/ChangeRequestActions';
import type { ChangeRequest } from './types';
import { useChangeRequests } from './hooks';
import { inRequestView, oldestFirst, readRequestView, type RequestView } from './queue';
import { appliedWithoutReview, isProgramRequestType, programSummary } from './program';
import { cn } from '@octap/shared/utils';
import type { ColumnDef } from '@tanstack/react-table';
import { ColumnMenu } from '@/components/shared/ColumnMenu';
import { StickyBar } from '@/components/shared/StickyBar';
import { StatFilter } from '@/components/shared/StatFilter';

/**
 * The review queue: every change request across organizations. It opens on Pending, oldest first.
 * The view (`?status=pending|approved|rejected|auto|all`) and the request whose dialog is open
 * (`?id=`) live in the URL, so the dashboard and notifications link straight to one request.
 */
export function RequestsPage() {
  const requestsQuery = useChangeRequests();
  const [params, setParams] = useSearchParams();
  const view = readRequestView(params.get('status'));
  const openedId = params.get('id');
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
  // Opening adds to the history, so Back closes the dialog.
  const setOpened = (id: string | null) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        if (id) updated.set('id', id);
        else updated.delete('id');
        return updated;
      },
      { replace: !id },
    );

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [isCompact, setIsCompact] = useState(false);
  const [disabledCols, setDisabledCols] = useState(new Set<string>(['Request Details']));

  const requests = requestsQuery.data ?? [];
  const count = (of: RequestView) =>
    requests.filter((request) => inRequestView(request, of)).length.toLocaleString();
  const normalizedSearch = appliedSearch.trim().toLocaleLowerCase();
  const filteredRequests = requests.filter((request) => {
    const matchesStatus = inRequestView(request, view);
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
      request.reason,
      JSON.stringify(request.payload),
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase();

    return matchesStatus && (!normalizedSearch || searchableText.includes(normalizedSearch));
  });
  // A link can open a request outside the view (an approved one from a partner's page): keep its
  // row, so its dialog has somewhere to open.
  const opened = requests.find((request) => request.id === openedId);
  if (opened && !filteredRequests.includes(opened)) filteredRequests.unshift(opened);
  // The dialog keeps its request while it closes.
  const lastOpened = useExitValue(opened);

  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAppliedSearch(searchInput);
  };

  if (requestsQuery.isPending) {
    return (
      <div className="flex flex-col gap-4 screen-wrapper place-center">
        <span className="loading loading-spinner" />
        Loading change requests
      </div>
    );
  }

  if (requestsQuery.isError) {
    return (
      <div className="flex flex-col gap-6 screen-wrapper place-center ring ring-base-300 rounded-box">
        <Warning size={60} className="text-error" />
        <div className="text-center">
          <h1 className="font-bold">Could not load change requests</h1>
          <p className="mt-1 text-sm text-base-content/70">
            {requestsQuery.error instanceof Error
              ? requestsQuery.error.message
              : 'An unexpected error occurred while fetching requests.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            icon={ArrowClockwise}
            className="btn-primary"
            onClick={() => void requestsQuery.refetch()}
          >
            Retry
          </Button>
          <Button
            icon={Copy}
            onClick={() =>
              void navigator.clipboard.writeText(JSON.stringify(requestsQuery.error, null, 2))
            }
          >
            Copy Error
          </Button>
        </div>
      </div>
    );
  }

  const COLUMNS: Array<ColumnDef<ChangeRequest> & { name: string }> = [
    {
      enableColumnFilter: true,
      accessorKey: 'requestType',
      header: () => 'Request',
      name: 'Request',
      cell: ({ row }) =>
        isCompact ? (
          <div className="py-1 font-semibold truncate">
            {requestTypeLabel(row.original.requestType)}
          </div>
        ) : (
          <div className="py-1 space-y-1">
            <div className="font-semibold">{requestTypeLabel(row.original.requestType)}</div>
            {isProgramRequestType(row.original.requestType) && (
              <div className="text-xs font-medium">
                {programSummary(row.original.requestType, row.original.payload)}
              </div>
            )}
            <div className="text-xs text-base-content/60">ID: {row.original.id}</div>
            {row.original.organizationId ? (
              <Link
                className="text-xs text-primary hover:underline"
                to={`/partners/${row.original.organizationId}`}
              >
                {row.original.organizationName || row.original.organizationId}
              </Link>
            ) : (
              <div className="text-xs text-base-content/60">Organization not assigned</div>
            )}
          </div>
        ),
    },
    {
      accessorKey: 'requesterEmail',
      header: () => 'Requester',
      name: 'Requester',
      cell: ({ row }) =>
        isCompact ? (
          <div className="py-1 font-medium truncate">
            {row.original.initialOwnerName || row.original.requesterEmail}
          </div>
        ) : (
          <div className="py-1 space-y-1">
            <div className="font-medium">
              {row.original.initialOwnerName || row.original.requesterEmail}
            </div>
            <div className="text-xs text-base-content/60">{row.original.requesterEmail}</div>
            {row.original.initialOwnerEmail && (
              <div className="text-xs text-base-content/60">
                Initial owner: {row.original.initialOwnerEmail}
              </div>
            )}
          </div>
        ),
    },
    {
      accessorKey: 'payload',
      header: () => 'Request Details',
      name: 'Request Details',
      cell: ({ getValue }) => {
        const payload = getValue<unknown>();
        const details =
          payload && typeof payload === 'object'
            ? JSON.stringify(payload)
            : String(payload ?? 'No details provided');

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
      header: () => 'Submitted',
      name: 'Submitted',
      cell: ({ getValue }) => format(new Date(getValue<string>()), 'dd/MM/yyyy - hh:mm:ss aa'),
    },
    {
      accessorKey: 'status',
      header: () => 'Status & Reason',
      name: 'Status & Reason',
      enableColumnFilter: true,
      cell: ({ row }) => {
        const status = row.original.status;
        const badgeClass =
          status === 'APPROVED'
            ? 'badge-success'
            : status === 'PENDING'
              ? 'badge-warning'
              : status === 'REJECTED'
                ? 'badge-error'
                : 'badge-ghost';
        if (isCompact) {
          return (
            <span className={`badge capitalize ${badgeClass}`}>
              {status.toLowerCase().replaceAll('_', ' ')}
            </span>
          );
        }

        return (
          <div className="py-1 space-y-1">
            <span className={`badge capitalize ${badgeClass} mb-4`}>
              {status.toLowerCase().replaceAll('_', ' ')}
            </span>
            <div className="text-xs whitespace-normal text-base-content/70">
              {row.original.reason || 'No reason provided'}
            </div>
            {row.original.reviewerEmail && (
              <div className="text-xs text-base-content/60">
                Reviewed by {row.original.reviewerEmail}
              </div>
            )}
            {appliedWithoutReview(row.original) && (
              <div className="text-xs text-base-content/60">
                {row.original.requestType === 'BUDGET_TOP_UP'
                  ? 'Auto-approved: within the approved cap'
                  : 'Auto-approved: confirmed by the Owner'}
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
              placeholder="Search requests"
              autoComplete="off"
              spellCheck={false}
              aria-label="Search change requests"
            />
          </label>
        </form>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {requestsQuery.dataUpdatedAt > 0 && (
            <span className="text-xs text-base-content/60 max-md:hidden">
              Updated {formatDistanceToNow(requestsQuery.dataUpdatedAt, { addSuffix: true })}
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
            title={isCompact ? 'Switch to detailed table' : 'Switch to compact table'}
            onClick={() => setIsCompact((current) => !current)}
          >
            {isCompact ? 'Compact' : 'Detailed'}
          </Button>
          <Button
            className="btn-sm"
            icon={ArrowClockwise}
            loading={requestsQuery.isFetching}
            onClick={() => void requestsQuery.refetch()}
          >
            Reload
          </Button>
        </div>
      </StickyBar>

      <div className="grid divide-y divide-base-300 overflow-clip rounded-box border border-base-300 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-5">
        <StatFilter
          icon={Clock}
          title="Pending"
          value={count('pending')}
          note="Awaiting review, oldest first"
          tone="warning"
          active={view === 'pending'}
          onClick={() => setView('pending')}
        />
        <StatFilter
          icon={CheckCircle}
          title="Approved"
          value={count('approved')}
          note="Approved by a System Admin"
          tone="success"
          active={view === 'approved'}
          onClick={() => setView('approved')}
        />
        <StatFilter
          icon={XCircle}
          title="Rejected"
          value={count('rejected')}
          note="Rejected, with the reason"
          tone="primary"
          active={view === 'rejected'}
          onClick={() => setView('rejected')}
        />
        <StatFilter
          icon={Lightning}
          title="Applied without review"
          value={count('auto')}
          note="Top-ups within the cap, rate changes the Owner confirmed"
          tone="primary"
          active={view === 'auto'}
          onClick={() => setView('auto')}
        />
        <StatFilter
          icon={CheckSquareOffset}
          title="All requests"
          value={count('all')}
          note="Every organization, less those applied without review"
          tone="primary"
          active={view === 'all'}
          onClick={() => setView('all')}
        />
      </div>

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
              ? 'Nothing is waiting for review.'
              : 'No requests match the current filters.'
          }
          columns={FILTER_COLUMNS}
          rowProps={(request) => ({
            className: 'cursor-pointer hover:bg-primary/5',
            tabIndex: 0,
            'aria-label': `Open request ${request.requestType} from ${request.organizationName ?? 'an organization'}`,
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

      {lastOpened && (
        <ChangeRequestActions
          request={lastOpened}
          open={!!opened}
          onOpenChange={(open) => !open && setOpened(null)}
          hideTrigger
        />
      )}
    </div>
  );
}
