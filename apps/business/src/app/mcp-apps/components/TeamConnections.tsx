import { useMemo, useState } from 'react';
import { Eye, PencilSimpleLine, UsersThree } from 'phosphor-react';
import {
  Button,
  ConfirmDialog,
  createColumnHelper,
  Table,
  useExitValue,
} from '@octap/shared/components';
import { useNow } from '@octap/shared/notifications';
import { Card, EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtRelative } from '@/utils/format';
import {
  accessLabel,
  liveConnections,
  personLabel,
  roleLabel,
  type McpTeamConnection,
} from '../domain/connections';
import { useSignOutTeamConnection, useTeamConnections } from '../hooks/useMcpControls';
import { People } from './People';

const column = createColumnHelper<McpTeamConnection>();

/** Team (OCT-438): everyone's MCP connections in this organization, for the Owner to end any of them. */
export function TeamConnections() {
  const connections = useTeamConnections(true);
  const now = useNow();
  const live = useMemo(() => liveConnections(connections.data ?? [], now), [connections.data, now]);
  const [signingOut, setSigningOut] = useState<McpTeamConnection | null>(null);

  const columns = useMemo(
    () => [
      column.accessor(personLabel, {
        id: 'person',
        header: 'Person',
        size: 220,
        cell: ({ row, getValue }) => (
          <span className="block min-w-0">
            <span className="block truncate font-medium">{getValue()}</span>
            <span className="block truncate text-xs opacity-60">
              {roleLabel(row.original.persona)}
            </span>
          </span>
        ),
      }),
      column.accessor('clientName', {
        header: 'App',
        size: 220,
        cell: ({ row }) => (
          <span className="block min-w-0">
            {/* The host picks its own name: React renders it as text, never as markup. */}
            <span className="block truncate">
              {row.original.clientName.trim() || 'Unnamed app'}
            </span>
            <span className="block truncate text-xs opacity-60">
              Signed in {fmtRelative(row.original.signedInAt)}
            </span>
          </span>
        ),
      }),
      column.accessor(accessLabel, {
        id: 'access',
        header: 'Access',
        size: 170,
        cell: ({ row, getValue }) => {
          const AccessIcon = row.original.canMakeChanges ? PencilSimpleLine : Eye;
          return (
            <span className="flex items-center gap-2 text-sm">
              <AccessIcon size={16} className="shrink-0 opacity-60" aria-hidden />
              {getValue()}
            </span>
          );
        },
      }),
      column.accessor((c) => Date.parse(c.expiresAt), {
        id: 'expires',
        header: 'Expires',
        size: 130,
        cell: ({ row }) => <span className="text-sm">{fmtRelative(row.original.expiresAt)}</span>,
      }),
      column.display({
        id: 'actions',
        size: 110,
        enableSorting: false,
        cell: ({ row }) => (
          <span className="flex justify-end">
            <Button
              className="btn-ghost btn-xs min-w-0 text-error"
              aria-label={`Sign out ${personLabel(row.original)}'s ${row.original.clientName.trim() || 'app'}`}
              onClick={() => setSigningOut(row.original)}
            >
              Sign out
            </Button>
          </span>
        ),
      }),
    ],
    [],
  );

  return (
    <>
      <People />
      <h2 className="mb-1 text-base font-semibold">Open connections</h2>
      <p className="mb-3 text-sm opacity-70">
        Every AI app signed in to this organization now. Signing one out stops it on its next
        request; the person can sign in again unless you block them above or turn MCP off in
        Settings.
      </p>
      {connections.error ? (
        <ErrorState error={connections.error} onRetry={() => void connections.refetch()} />
      ) : !connections.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-48" />
      ) : !live.length ? (
        <Card className="animate-reveal">
          <EmptyState
            icon={UsersThree}
            title="Nobody is connected"
            description="When someone on your team signs an AI app in to this organization, it shows here."
          />
        </Card>
      ) : (
        <div className="animate-reveal">
          <Table
            data={live}
            columns={columns}
            emptyMessage="Nobody is connected."
            initialState={{ sorting: [{ id: 'expires', desc: true }] }}
          />
        </div>
      )}
      <SignOutDialog connection={signingOut} onClose={() => setSigningOut(null)} />
    </>
  );
}

function SignOutDialog({
  connection,
  onClose,
}: {
  connection: McpTeamConnection | null;
  onClose: () => void;
}) {
  const signOut = useSignOutTeamConnection();
  const shown = useExitValue(connection);
  return (
    <ConfirmDialog
      open={!!connection}
      title={
        shown
          ? `Sign out ${personLabel(shown)}'s ${shown.clientName.trim() || 'app'}?`
          : 'Sign out this app?'
      }
      description="Its next request fails. They can sign in again unless MCP is off for the organization."
      confirmLabel="Sign out"
      tone="error"
      loading={signOut.isPending}
      onOpenChange={(next) => !next && onClose()}
      onConfirm={() => connection && signOut.mutate(connection, { onSuccess: onClose })}
    />
  );
}
