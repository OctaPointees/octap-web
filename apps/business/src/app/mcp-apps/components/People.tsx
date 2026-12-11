import { useMemo, useState } from 'react';
import { UsersThree } from 'phosphor-react';
import { ConfirmDialog, createColumnHelper, Table, useExitValue } from '@octap/shared/components';
import { useAuth } from '@octap/shared/authentication';
import { Card, EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import {
  effectiveAccess,
  PERSON_ACCESS_OPTIONS,
  personAccessChangeSummary,
  personAccessLabel,
  roleLabel,
  type McpPerson,
  type McpPersonAccess,
} from '../domain/connections';
import { useMcpPeople, useMcpSettings, useSetMcpPersonAccess } from '../hooks/useMcpControls';

const column = createColumnHelper<McpPerson>();

/**
 * People (OCT-438): everyone who could use MCP here, and each one's own access, which the Owner
 * sets on top of the organization's settings. Blocking someone stops only their MCP, never their
 * dashboard. An Owner can't change their own.
 */
export function People() {
  const people = useMcpPeople(true);
  const settings = useMcpSettings();
  const { identity } = useAuth();
  const me = identity?.user.id;
  const setAccess = useSetMcpPersonAccess();
  const [pending, setPending] = useState<{ person: McpPerson; access: McpPersonAccess } | null>(
    null,
  );

  const choose = (person: McpPerson, access: McpPersonAccess) => {
    if (access === person.access) return;
    // Loosening needs no confirmation; blocking or making read only says what happens first.
    if (personAccessChangeSummary(person, access)) setPending({ person, access });
    else setAccess.mutate({ person, access });
  };

  const columns = useMemo(
    () => [
      column.accessor((p) => p.user.label, {
        id: 'person',
        header: 'Person',
        size: 240,
        cell: ({ row, getValue }) => (
          <span className="block min-w-0">
            <span className="block truncate font-medium">
              {getValue()}
              {row.original.user.id === me && <span className="ml-1 opacity-60">(you)</span>}
            </span>
            <span className="block truncate text-xs opacity-60">
              {roleLabel(row.original.persona)}
            </span>
          </span>
        ),
      }),
      column.accessor('connections', {
        header: 'Open connections',
        size: 150,
        cell: ({ getValue }) => <span className="text-sm tabular-nums">{getValue()}</span>,
      }),
      column.accessor((p) => effectiveAccess(settings.data, p.access), {
        id: 'can',
        header: 'Through MCP',
        size: 170,
        cell: ({ getValue }) => <span className="text-sm">{getValue()}</span>,
      }),
      column.accessor('access', {
        header: 'Their access',
        size: 170,
        enableSorting: false,
        cell: ({ row }) =>
          row.original.user.id === me ? (
            <span className="text-sm opacity-60" title="You can't change your own MCP access">
              {personAccessLabel(row.original.access)}
            </span>
          ) : (
            <select
              className="select select-sm w-full font-normal"
              aria-label={`${row.original.user.label}'s MCP access`}
              value={row.original.access}
              disabled={setAccess.isPending}
              onChange={(event) => choose(row.original, event.target.value as McpPersonAccess)}
            >
              {PERSON_ACCESS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ),
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `choose` reads only stable setters.
    [me, settings.data, setAccess.isPending],
  );

  return (
    <section className="mb-6">
      <h2 className="mb-1 text-base font-semibold">People</h2>
      <p className="mb-3 text-sm opacity-70">
        Each person's own MCP access, on top of the organization's settings: the stricter one
        applies. Blocking someone signs their AI apps out and stops them signing in again; they keep
        using the dashboard.
      </p>
      {people.error ? (
        <ErrorState error={people.error} onRetry={() => void people.refetch()} />
      ) : !people.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-32" />
      ) : !people.data.length ? (
        <Card className="animate-reveal">
          <EmptyState
            icon={UsersThree}
            title="Nobody could use MCP yet"
            description="Owners and Business Developers of this organization show here."
          />
        </Card>
      ) : (
        <div className="animate-reveal">
          <Table data={people.data} columns={columns} emptyMessage="Nobody could use MCP yet." />
        </div>
      )}
      <AccessDialog
        pending={pending}
        loading={setAccess.isPending}
        onClose={() => setPending(null)}
        onConfirm={() =>
          pending && setAccess.mutate(pending, { onSettled: () => setPending(null) })
        }
      />
    </section>
  );
}

function AccessDialog({
  pending,
  loading,
  onClose,
  onConfirm,
}: {
  pending: { person: McpPerson; access: McpPersonAccess } | null;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const shown = useExitValue(pending);
  const blocking = shown?.access === 'BLOCKED';
  return (
    <ConfirmDialog
      open={!!pending}
      title={
        shown
          ? blocking
            ? `Block ${shown.person.user.label} from MCP?`
            : `Make ${shown.person.user.label}'s MCP read only?`
          : 'Change their MCP access?'
      }
      description={shown ? (personAccessChangeSummary(shown.person, shown.access) ?? '') : ''}
      confirmLabel={blocking ? 'Block' : 'Make read only'}
      tone={blocking ? 'error' : undefined}
      loading={loading}
      onOpenChange={(next) => !next && onClose()}
      onConfirm={onConfirm}
    />
  );
}
