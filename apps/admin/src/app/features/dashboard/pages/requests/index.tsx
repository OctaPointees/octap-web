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

import { Button } from '@octap/shared/components';
import { Table } from '@octap/shared/components';

import { ChangeRequestActions } from './components/ChangeRequestActions';
import type { ChangeRequest } from './types';
import { useChangeRequests } from './hooks';
import { inRequestView, oldestFirst, readRequestView, type RequestView } from './queue';
import { appliedWithoutReview, isProgramRequestType, programSummary } from './program';
import { cn } from '@octap/shared/utils';
import type { ColumnDef } from '@tanstack/react-table';
import { ColumnMenu } from '@/components/shared/ColumnMenu';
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
    {
      id: 'actions',
      header: () => 'Actions',
      name: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <ChangeRequestActions
          request={row.original}
          open={row.original.id === openedId}
          onOpenChange={(open) => setOpened(open ? row.original.id : null)}
        />
      ),
      // Wide enough for the "Actions" button.
      maxSize: 120,
      minSize: 120,
    },
  ];

  const FILTER_COLUMNS = COLUMNS.filter((_) => !disabledCols.has(_.name));

  const TOGGLE_COLUMN = (colName: string) => {
    const cols = new Set(disabledCols);
    cols[cols.has(colName) ? 'delete' : 'add'](colName);

    setDisabledCols(cols);
  };

  return (
    <div className="flex gap-4 screen-wrapper">
      <aside className="flex flex-col p-1 overflow-hidden w-80 shrink-0 rounded-box">
        <div className="p-3 font-bold rounded-t-box bg-primary text-primary-content">
          Change Requests
        </div>

        <form onSubmit={applySearch}>
          <label className="w-full rounded-t-none input">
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

        <div className="*:btn-block space-y-2 my-2 flex-1">
          <ColumnMenu
            columns={COLUMNS.map((column) => column.name)}
            hidden={disabledCols}
            onToggle={TOGGLE_COLUMN}
          />

          <Button
            type="button"
            icon={isCompact ? ListBullets : Rows}
            aria-pressed={isCompact}
            title={isCompact ? 'Switch to detailed table' : 'Switch to compact table'}
            onClick={() => setIsCompact((current) => !current)}
          >
            View mode: {isCompact ? 'Compact' : 'Detailed'}
          </Button>
          <Button
            icon={ArrowClockwise}
            loading={requestsQuery.isFetching}
            onClick={() => void requestsQuery.refetch()}
          >
            Reload
          </Button>

          {requestsQuery.dataUpdatedAt > 0 && (
            <div className="py-2 text-sm italic text-center opacity-67">
              Updated {formatDistanceToNow(requestsQuery.dataUpdatedAt, { addSuffix: true })}
            </div>
          )}
        </div>

        <div className="mt-auto flex flex-col divide-y divide-base-300 border-t border-base-300">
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
      </aside>

      <section className="flex-1 min-w-0">
        <Table<ChangeRequest>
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
          className="h-full overflow-y-scroll"
        />
      </section>
    </div>
  );
}
