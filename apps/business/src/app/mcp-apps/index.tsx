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
import { DOCS } from '@/components/layout/docs';
import { fmtRelative } from '@/utils/format';
import {
  accessLabel,
  CONNECT_COMMAND,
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
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

const column = createColumnHelper<McpConnection>();

/**
 * Connected MCP apps (OCT-401): every MCP host signed in as the user, such as Claude Code, in any
 * organization, and a way to sign one or all of them out at once. Like GitHub's "Authorized OAuth
 * Apps": the connections are the user's own, so the page lists them across organizations.
 */
export default function McpAppsPage() {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const connections = useMcpConnections();
  // A connection lasts an hour: drop it from the page once it expires, without a reload.
  const now = useNow();
  const live = useMemo(() => liveConnections(connections.data ?? [], now), [connections.data, now]);
  const [signingOut, setSigningOut] = useState<McpConnection | null>(null);
  const [signingOutAll, setSigningOutAll] = useState(false);

  const columns = useMemo(
    () => [
      column.accessor('clientName', {
        header: t('mcp-apps.mcpApps.app'),
        size: 260,
        cell: ({ row }) => (
          <span className="block min-w-0">
            {/* The host picks its own name: React renders it as text, never as markup. */}
            <span className="block truncate font-medium">
              {row.original.clientName.trim() || t('mcp-apps.mcpApps.unnamedApp')}
            </span>
            <span className="block truncate text-xs opacity-60">
              {t('mcp-apps.mcpApps.signedInSignedinat', {
                signedInAt: fmtRelative(row.original.signedInAt),
              })}
            </span>
          </span>
        ),
      }),
      column.accessor((c) => c.organization.name, {
        id: 'organization',
        header: t('mcp-apps.mcpApps.organization'),
        size: 220,
        cell: ({ row }) => (
          <span className="block min-w-0">
            <span className="block truncate">{row.original.organization.name}</span>
            <span className="block truncate text-xs opacity-60">
              {t('mcp-apps.mcpApps.asPersona', {
                persona: roleLabel(row.original.persona),
              })}
            </span>
          </span>
        ),
      }),
      column.accessor(accessLabel, {
        id: 'access',
        header: t('mcp-apps.mcpApps.access'),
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
        header: t('mcp-apps.mcpApps.expires'),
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
              aria-label={
                row.original.clientName.trim()
                  ? t('mcp-apps.mcpApps.signOutAppFrom', {
                      app: row.original.clientName.trim(),
                      name: row.original.organization.name,
                    })
                  : t('mcp-apps.mcpApps.signOutThisAppFrom', {
                      name: row.original.organization.name,
                    })
              }
              onClick={() => setSigningOut(row.original)}
            >
              {t('mcp-apps.mcpApps.signOut')}
            </Button>
          </span>
        ),
      }),
    ],
    [t],
  );

  return (
    <>
      <PageHeader
        title={t('mcp-apps.mcpApps.connectedMcpApps')}
        description={t('mcp-apps.mcpApps.aiAppsSuchAsClaudeCode')}
        actions={
          live.length > 0 && (
            <Button className="btn-outline btn-error" onClick={() => setSigningOutAll(true)}>
              {t('mcp-apps.mcpApps.signOutAll')}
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
            title={t('mcp-apps.mcpApps.noAppsConnected')}
            description={t('mcp-apps.mcpApps.mcpLetsAnAiAppRead')}
            action={
              <div className="flex flex-col items-center gap-2">
                <div className="flex max-w-full items-center gap-2 rounded-field bg-base-200 px-3 py-2">
                  <code className="truncate font-mono text-xs">{CONNECT_COMMAND}</code>
                  <CopyButton value={CONNECT_COMMAND} />
                </div>
                <DocsLink href={DOCS.mcp}>{t('mcp-apps.mcpApps.connectAnMcpApp')}</DocsLink>
              </div>
            }
          />
        </Card>
      ) : (
        <div className="animate-reveal">
          <Table
            data={live}
            columns={columns}
            emptyMessage={t('mcp-apps.mcpApps.noAppsConnected2')}
            initialState={{ sorting: [{ id: 'expires', desc: true }] }}
          />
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
      title={shown ? signOutTitle(shown) : t('mcp-apps.mcpApps.signOutThisApp')}
      description={t('mcp-apps.mcpApps.itsNextRequestFailsAndIt')}
      confirmLabel={t('mcp-apps.mcpApps.signOut')}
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
      title={t('mcp-apps.mcpApps.signOutAllApps')}
      description={t('mcp-apps.mcpApps.countInEveryOrganizationUntilYou', {
        count: signOutAllSummary(count),
      })}
      confirmLabel={t('mcp-apps.mcpApps.signOutAll')}
      tone="error"
      loading={signOutAll.isPending}
      onOpenChange={(next) => !next && onClose()}
      onConfirm={() => signOutAll.mutate(undefined, { onSuccess: onClose })}
    />
  );
}
