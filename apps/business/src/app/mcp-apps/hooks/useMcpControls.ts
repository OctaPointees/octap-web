import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { activityParams, summaryParams, type ActivityFilters } from '../domain/activity';
import type { McpTeamConnection } from '../domain/connections';
import { mcpConnectionKeys } from './useMcpConnections';

const PAGE_SIZE = 50;

/** The organization's MCP controls (OCT-437): under the organization's keys, unlike the user's own list. */
export const mcpControlKeys = {
  all: (organizationId: string) => ['console', 'organization', organizationId, 'mcp'] as const,
  settings: (organizationId: string) =>
    [...mcpControlKeys.all(organizationId), 'settings'] as const,
  team: (organizationId: string) => [...mcpControlKeys.all(organizationId), 'team'] as const,
  calls: (organizationId: string, filters: ActivityFilters) =>
    [...mcpControlKeys.all(organizationId), 'calls', filters] as const,
  summary: (organizationId: string, from: string, to: string) =>
    [...mcpControlKeys.all(organizationId), 'summary', from, to] as const,
};

/** Whether MCP hosts may use the organization, and make changes. Owners and Developers read it. */
export function useMcpSettings() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: mcpControlKeys.settings(organizationId),
    queryFn: () => unwrap(api.console.getMcpSettings({ organizationId })),
  });
}

/** Owner only. Turning MCP off signs everyone out, so the connection lists are read again. */
export function useUpdateMcpSettings() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    meta: { invalidates: [mcpControlKeys.all(organizationId), mcpConnectionKeys.list] },
    mutationFn: (body: { enabled?: boolean; writesEnabled?: boolean }) =>
      unwrap(api.console.updateMcpSettings({ organizationId, body })),
    onSuccess: ({ enabled, writesEnabled, signedOut }) => {
      cache.setQueryData(mcpControlKeys.settings(organizationId), { enabled, writesEnabled });
      notify.success(
        !enabled
          ? `MCP is off${signedOut ? `: ${signedOut === 1 ? '1 app' : `${signedOut} apps`} signed out` : ''}`
          : writesEnabled
            ? 'MCP is on, and apps can make changes'
            : 'MCP is on, read only',
      );
    },
    onError: (cause) => notify.error(cause, 'Could not change the MCP settings'),
  });
}

/** Every live connection in the organization, whoever signed in. Owner only. */
export function useTeamConnections(enabled: boolean) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: mcpControlKeys.team(organizationId),
    queryFn: async () =>
      (await unwrap(api.console.listTeamMcpConnections({ organizationId })))
        .items as McpTeamConnection[],
    refetchOnWindowFocus: true,
    enabled,
  });
}

/** An Owner signs out anyone's connection in the organization. */
export function useSignOutTeamConnection() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    meta: { invalidates: [mcpControlKeys.team(organizationId), mcpConnectionKeys.list] },
    mutationFn: (connection: McpTeamConnection) =>
      unwrap(api.console.signOutTeamMcpConnection({ organizationId, connectionId: connection.id })),
    onSuccess: (_result, connection) => {
      cache.setQueryData<McpTeamConnection[]>(mcpControlKeys.team(organizationId), (list) =>
        list?.filter((c) => c.id !== connection.id),
      );
      notify.success(`${connection.clientName.trim() || 'The app'} is signed out`);
    },
    onError: (cause) => notify.error(cause, 'Could not sign the app out'),
  });
}

/** The tool calls, newest first, a page at a time. Owner only. */
export function useMcpToolCalls(filters: ActivityFilters, enabled: boolean) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useInfiniteQuery({
    queryKey: mcpControlKeys.calls(organizationId, filters),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.console.listMcpToolCalls({
          organizationId,
          ...activityParams(filters),
          cursor: pageParam,
          limit: PAGE_SIZE,
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
  });
}

/** Calls per day, per tool and per person, by outcome. Owner only. */
export function useMcpToolCallSummary(
  filters: Pick<ActivityFilters, 'from' | 'to'>,
  enabled: boolean,
) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: mcpControlKeys.summary(organizationId, filters.from, filters.to),
    queryFn: () =>
      unwrap(api.console.mcpToolCallSummary({ organizationId, ...summaryParams(filters) })),
    enabled,
  });
}
