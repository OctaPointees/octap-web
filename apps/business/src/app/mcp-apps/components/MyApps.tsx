import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { t as translate } from '@octap/shared/i18n';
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
import { Card, EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS } from '@/components/layout/docs';
import { fmtRelative } from '@/utils/format';
import {
  accessLabel,
  liveConnections,
  roleLabel,
  signOutAllSummary,
  signOutTitle,
  type McpConnection,
} from '../domain/connections';
import { MCP_URL } from '../domain/setup';
import {
  useMcpConnections,
  useSignOutAllMcpConnections,
  useSignOutMcpConnection,
} from '../hooks/useMcpConnections';

const column = createColumnHelper<McpConnection>();

/**
 * My apps: every MCP host signed in as the user, such as Claude Code, in any organization,
 * and a way to sign one or all of them out at once. Like GitHub's "Authorized OAuth Apps": the
 * connections are the user's own, so the tab lists them across organizations.
 */
export function MyApps({ onSetUp }: { onSetUp: () => void }) {
  // Rebuilds the memoized columns below when the language changes.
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
              {t('mcp-apps.mcpApps.asPersona', { persona: roleLabel(row.original.persona) })}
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
      {live.length > 0 && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-sm opacity-70">{t('mcp-apps.mcpApps.eachAppActsAsYou')}</p>
          <Button className="btn-outline btn-error btn-sm" onClick={() => setSigningOutAll(true)}>
            {t('mcp-apps.mcpApps.signOutAll')}
          </Button>
        </div>
      )}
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
                  <code className="truncate font-mono text-xs">{MCP_URL}</code>
                  <CopyButton value={MCP_URL} />
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button className="btn-ghost btn-sm" onClick={onSetUp}>
                    {t('mcp-apps.mcpApps.otherApps')}
                  </Button>
                  <DocsLink href={DOCS.mcpGuide}>
                    {t('components.helpMenu.useOctapWithClaude')}
                  </DocsLink>
                </div>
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
      title={shown ? signOutTitle(shown) : translate('mcp-apps.mcpApps.signOutThisApp')}
      description={translate('mcp-apps.mcpApps.itsNextRequestFailsAndIt')}
      confirmLabel={translate('mcp-apps.mcpApps.signOut')}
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
      title={translate('mcp-apps.mcpApps.signOutAllApps')}
      description={translate('mcp-apps.mcpApps.countInEveryOrganizationUntilYou', {
        count: signOutAllSummary(count),
      })}
      confirmLabel={translate('mcp-apps.mcpApps.signOutAll')}
      tone="error"
      loading={signOutAll.isPending}
      onOpenChange={(next) => !next && onClose()}
      onConfirm={() => signOutAll.mutate(undefined, { onSuccess: onClose })}
    />
  );
}
