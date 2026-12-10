import { useMemo, useState, type ReactNode } from 'react';
import { ArrowSquareOut, Eye, PencilSimpleLine, PlugsConnected } from 'phosphor-react';
import {
  Button,
  ConfirmDialog,
  createColumnHelper,
  Table,
  useExitValue,
} from '@octap/shared/components';
import { useNow } from '@octap/shared/notifications';
import { Card, EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { GUIDE } from '@/components/layout/docs';
import { fmtRelative } from '@/utils/format';
import {
  accessLabel,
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
        description="AI apps, such as Claude, that you signed in to OctaP. Each one acts as you, in one organization, for up to an hour."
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
            description="Connect Claude to ask about your program and prepare changes you confirm. It works with your access, in one organization."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <GuideLink href={GUIDE.setUpClaudeApp} primary>
                  Set up the Claude app
                </GuideLink>
                <GuideLink href={GUIDE.setUpClaudeCode}>Set up Claude Code</GuideLink>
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
          {/* The way to connect stays on the page once one app is: a team member may add another. */}
          <p className="flex flex-wrap items-center gap-x-1 text-sm opacity-70">
            Connect another app:
            <GuideLink href={GUIDE.setUpClaudeApp} quiet>
              Claude app
            </GuideLink>
            <GuideLink href={GUIDE.setUpClaudeCode} quiet>
              Claude Code
            </GuideLink>
          </p>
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

/** A how-to in OctaP's guide, opened in a new tab: a button, or a quiet link in a line of text. */
function GuideLink({
  href,
  primary,
  quiet,
  children,
}: {
  href: string;
  primary?: boolean;
  quiet?: boolean;
  children: ReactNode;
}) {
  const style = quiet
    ? 'link link-primary'
    : primary
      ? 'btn btn-primary btn-sm'
      : 'btn btn-outline btn-sm';
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`${style} inline-flex items-center gap-1`}
    >
      {children}
      <ArrowSquareOut size={quiet ? 12 : 14} aria-hidden />
    </a>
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
