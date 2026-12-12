import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { t as translate } from '@octap/shared/i18n';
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
  // Rebuilds the memoized columns below when the language changes.
  const { t } = useTranslation();
  const connections = useTeamConnections(true);
  const now = useNow();
  const live = useMemo(() => liveConnections(connections.data ?? [], now), [connections.data, now]);
  const [signingOut, setSigningOut] = useState<McpTeamConnection | null>(null);

  const columns = useMemo(
    () => [
      column.accessor(personLabel, {
        id: 'person',
        header: t('mcp-apps.team.person'),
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
        header: t('mcp-apps.mcpApps.app'),
        size: 220,
        cell: ({ row }) => (
          <span className="block min-w-0">
            {/* The host picks its own name: React renders it as text, never as markup. */}
            <span className="block truncate">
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
      column.accessor(accessLabel, {
        id: 'access',
        header: t('mcp-apps.mcpApps.access'),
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
        header: t('mcp-apps.mcpApps.expires'),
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
              aria-label={t('mcp-apps.team.signOutPersonsApp', {
                person: personLabel(row.original),
                app: row.original.clientName.trim() || t('mcp-apps.team.app'),
              })}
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
      <People />
      <h2 className="mb-1 text-base font-semibold">{t('mcp-apps.team.openConnections')}</h2>
      <p className="mb-3 text-sm opacity-70">{t('mcp-apps.team.openConnectionsHint')}</p>
      {connections.error ? (
        <ErrorState error={connections.error} onRetry={() => void connections.refetch()} />
      ) : !connections.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-48" />
      ) : !live.length ? (
        <Card className="animate-reveal">
          <EmptyState
            icon={UsersThree}
            title={t('mcp-apps.team.nobodyConnected')}
            description={t('mcp-apps.team.nobodyConnectedHint')}
          />
        </Card>
      ) : (
        <div className="animate-reveal">
          <Table
            data={live}
            columns={columns}
            emptyMessage={t('mcp-apps.team.nobodyConnected2')}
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
          ? translate('mcp-apps.team.signOutPersonsAppTitle', {
              person: personLabel(shown),
              app: shown.clientName.trim() || translate('mcp-apps.team.app'),
            })
          : translate('mcp-apps.mcpApps.signOutThisApp')
      }
      description={translate('mcp-apps.team.signOutHint')}
      confirmLabel={translate('mcp-apps.mcpApps.signOut')}
      tone="error"
      loading={signOut.isPending}
      onOpenChange={(next) => !next && onClose()}
      onConfirm={() => connection && signOut.mutate(connection, { onSuccess: onClose })}
    />
  );
}
