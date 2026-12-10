import { useMemo, useState } from 'react';
import { Eye, PencilSimpleLine, PlugsConnected } from 'phosphor-react';
import {
  Button,
  ConfirmDialog,
  createColumnHelper,
  Table,
  useExitValue,
} from '@octap/shared/components';
import { useNow } from '@octap/shared/notifications';
import { CopyButton } from '@/components/shared/Controls';
import { Card, EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS, GUIDE } from '@/components/layout/docs';
import { fmtRelative } from '@/utils/format';
import {
  accessLabel,
  MCP_SERVER_URL,
  PLUGIN_COMMANDS,
  liveConnections,
  roleLabel,
  signOutAllSummary,
  signOutTitle,
  type McpConnection,
} from './domain/connections';
import {
  useMcpConnections,
  useSignOutAllMcpConnections,
  useSignOutMcpConnection,
} from './hooks/useMcpConnections';

const column = createColumnHelper<McpConnection>();

/**
 * Connected MCP apps (OCT-401): every MCP host signed in as the user, such as Claude Code, in any
 * organization, and a way to sign one or all of them out at once. Like GitHub's "Authorized OAuth
 * Apps": the connections are the user's own, so the page lists them across organizations.
 */
export default function McpAppsPage() {
  const connections = useMcpConnections();
  // A connection lasts an hour: drop it from the page once it expires, without a reload.
  const now = useNow();
  const live = useMemo(() => liveConnections(connections.data ?? [], now), [connections.data, now]);
  const [signingOut, setSigningOut] = useState<McpConnection | null>(null);
  const [signingOutAll, setSigningOutAll] = useState(false);

  const columns = useMemo(
    () => [
      column.accessor('clientName', {
        header: 'App',
        size: 260,
        cell: ({ row }) => (
          <span className="block min-w-0">
            {/* The host picks its own name: React renders it as text, never as markup. */}
            <span className="block truncate font-medium">
              {row.original.clientName.trim() || 'Unnamed app'}
            </span>
            <span className="block truncate text-xs opacity-60">
              Signed in {fmtRelative(row.original.signedInAt)}
            </span>
          </span>
        ),
      }),
      column.accessor((c) => c.organization.name, {
        id: 'organization',
        header: 'Organization',
        size: 220,
        cell: ({ row }) => (
          <span className="block min-w-0">
            <span className="block truncate">{row.original.organization.name}</span>
            <span className="block truncate text-xs opacity-60">
              as {roleLabel(row.original.persona)}
            </span>
          </span>
        ),
      }),
      column.accessor(accessLabel, {
        id: 'access',
        header: 'Access',
        size: 180,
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
        size: 140,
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
              aria-label={`Sign out ${row.original.clientName.trim() || 'this app'} from ${row.original.organization.name}`}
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
      <PageHeader
        title="Connected MCP apps"
        description="AI apps such as Claude Code that you signed in to OctaP's MCP server. Each one acts as you, in one organization, for up to an hour."
        actions={
          live.length > 0 && (
            <Button className="btn-outline btn-error" onClick={() => setSigningOutAll(true)}>
              Sign out all
            </Button>
          )
        }
      />

      {connections.error ? (
        <ErrorState error={connections.error} onRetry={() => void connections.refetch()} />
      ) : !connections.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-64" />
      ) : !live.length ? (
        <Card className="animate-reveal">
          <EmptyState
            icon={PlugsConnected}
            title="No apps connected"
            description="MCP lets an AI app read your organization's data and, if you allow it, make changes, with your access. Connect one, then sign in when it asks:"
            action={
              <div className="flex w-full max-w-md flex-col items-stretch gap-3 text-left">
                <ConnectWays />
              </div>
            }
          />
        </Card>
      ) : (
        <div className="flex animate-reveal flex-col gap-4">
          <Table
            data={live}
            columns={columns}
            emptyMessage="No apps connected."
            initialState={{ sorting: [{ id: 'expires', desc: true }] }}
          />
          {/* The ways to connect stay on the page once one app is: a team member may add another. */}
          <Card title="Connect another app">
            <div className="grid gap-4 md:grid-cols-2">
              <ConnectWays />
            </div>
          </Card>
        </div>
      )}

      <SignOutDialog connection={signingOut} onClose={() => setSigningOut(null)} />
      <SignOutAllDialog
        open={signingOutAll}
        count={live.length}
        onClose={() => setSigningOutAll(false)}
      />
    </>
  );
}

/** Both ways to connect, then the guide (for business teams) and the docs (for developers). */
function ConnectWays() {
  return (
    <>
      <ConnectStep
        title="Claude app (web or desktop)"
        hint="Settings → Connectors → Add custom connector, with this URL:"
        value={MCP_SERVER_URL}
      />
      <ConnectStep
        title="Claude Code"
        hint="Install the OctaP plugin, in Claude Code:"
        value={PLUGIN_COMMANDS}
      />
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 md:col-span-2">
        <DocsLink href={GUIDE.useWithClaude}>Use OctaP with Claude</DocsLink>
        <DocsLink href={DOCS.mcp}>Connect an MCP app</DocsLink>
      </div>
    </>
  );
}

/** One way to connect: the app, where to put the value, and the value to copy. */
function ConnectStep({ title, hint, value }: { title: string; hint: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium">{title}</span>
      <span className="text-xs opacity-60">{hint}</span>
      <div className="flex items-start gap-2 rounded-field bg-base-200 px-3 py-2">
        <code className="min-w-0 flex-1 font-mono text-xs break-all whitespace-pre-wrap">
          {value}
        </code>
        <CopyButton value={value} />
      </div>
    </div>
  );
}

function SignOutDialog({
  connection,
  onClose,
}: {
  connection: McpConnection | null;
  onClose: () => void;
}) {
  const signOut = useSignOutMcpConnection();
  const shown = useExitValue(connection);
  return (
    <ConfirmDialog
      open={!!connection}
      title={shown ? signOutTitle(shown) : 'Sign out this app?'}
      description="Its next request fails, and it has to sign in again to keep working. Your other apps stay signed in."
      confirmLabel="Sign out"
      tone="error"
      loading={signOut.isPending}
      onOpenChange={(next) => !next && onClose()}
      onConfirm={() => connection && signOut.mutate(connection, { onSuccess: onClose })}
    />
  );
}

function SignOutAllDialog({
  open,
  count,
  onClose,
}: {
  open: boolean;
  count: number;
  onClose: () => void;
}) {
  const signOutAll = useSignOutAllMcpConnections();
  return (
    <ConfirmDialog
      open={open}
      title="Sign out all apps?"
      description={`${signOutAllSummary(count)}, in every organization, until you sign in again.`}
      confirmLabel="Sign out all"
      tone="error"
      loading={signOutAll.isPending}
      onOpenChange={(next) => !next && onClose()}
      onConfirm={() => signOutAll.mutate(undefined, { onSuccess: onClose })}
    />
  );
}
