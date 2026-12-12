import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import type { McpConnection } from '../domain/connections';
import { t } from '@octap/shared/i18n';

/** The user's own connections, across organizations: not under an organization's keys. */
export const mcpConnectionKeys = {
  list: ['console', 'mcp-connections'] as const,
};

/** Every MCP host signed in as the user. Core leaves out expired and revoked ones. */
export function useMcpConnections() {
  const { api } = useAuth();
  return useQuery({
    queryKey: mcpConnectionKeys.list,
    queryFn: async () =>
      (await unwrap(api.console.listMcpConnections({}))).items as McpConnection[],
    refetchOnWindowFocus: true,
  });
}

/** Signs one host out: its next tool call fails with 401 and asks it to sign in again. */
export function useSignOutMcpConnection() {
  const { api } = useAuth();
  const cache = useQueryClient();
  return useMutation({
    meta: { invalidates: [mcpConnectionKeys.list] },
    mutationFn: (connection: McpConnection) =>
      unwrap(api.console.signOut({ connectionId: connection.id })),
    onSuccess: (_result, connection) => {
      cache.setQueryData<McpConnection[]>(mcpConnectionKeys.list, (list) =>
        list?.filter((c) => c.id !== connection.id),
      );
      notify.success(
        t('mcp-apps.useMcpConnections.valueIsSignedOut', {
          value: connection.clientName.trim() || t('mcp-apps.useMcpConnections.theApp'),
        }),
      );
    },
    onError: (cause) => notify.error(cause, t('mcp-apps.useMcpConnections.couldNotSignTheAppOut')),
  });
}

/** Signs out every host signed in as the user, in every organization. */
export function useSignOutAllMcpConnections() {
  const { api } = useAuth();
  const cache = useQueryClient();
  return useMutation({
    meta: { invalidates: [mcpConnectionKeys.list] },
    mutationFn: () => unwrap(api.console.signOutAll()),
    onSuccess: ({ signedOut }) => {
      cache.setQueryData<McpConnection[]>(mcpConnectionKeys.list, []);
      notify.success(
        signedOut === 1
          ? t('mcp-apps.useMcpConnections.signedOut1App')
          : t('mcp-apps.useMcpConnections.signedOutSignedoutApps', {
              signedOut: signedOut,
            }),
      );
    },
    onError: (cause) => notify.error(cause, t('mcp-apps.useMcpConnections.couldNotSignTheAppsOut')),
  });
}
