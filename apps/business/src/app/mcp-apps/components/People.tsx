import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { t as translate } from '@octap/shared/i18n';
import { UsersThree, LockSimple } from 'phosphor-react';
import {
  ConfirmDialog,
  createColumnHelper,
  Table,
  useExitValue,
  Select,
} from '@octap/shared/components';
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
  // Rebuilds the memoized columns below when the language changes.
  const { t } = useTranslation();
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
        header: t('mcp-apps.team.person'),
        size: 240,
        cell: ({ row, getValue }) => (
          <span className="block min-w-0">
            <span className="block truncate font-medium">
              {getValue()}
              {row.original.user.id === me && (
                <span className="ml-1 opacity-60">{t('mcp-apps.people.you')}</span>
              )}
            </span>
            <span className="block truncate text-xs opacity-60">
              {roleLabel(row.original.persona)}
            </span>
          </span>
        ),
      }),
      column.accessor('connections', {
        header: t('mcp-apps.team.openConnections'),
        size: 150,
        cell: ({ getValue }) => <span className="text-sm tabular-nums">{getValue()}</span>,
      }),
      column.accessor((p) => effectiveAccess(settings.data, p.access), {
        id: 'can',
        header: t('mcp-apps.people.throughMcp'),
        size: 170,
        cell: ({ getValue }) => <span className="text-sm">{getValue()}</span>,
      }),
      column.accessor('access', {
        header: t('mcp-apps.people.theirAccess'),
        size: 170,
        enableSorting: false,
        cell: ({ row }) =>
          row.original.user.id === me ? (
            // Your own access, which you can't change: the reason is on hover, not spelled out.
            <span
              className="flex items-center gap-1.5 text-sm opacity-60"
              title={t('mcp-apps.people.youCantChangeYourOwn')}
            >
              <LockSimple size={14} aria-hidden />
              {personAccessLabel(row.original.access)}
              <span className="sr-only">{t('mcp-apps.people.youCantChangeYourOwn')}</span>
            </span>
          ) : (
            <Select
              size="sm"
              className="w-full font-normal"
              label={t('mcp-apps.people.accessOf', { name: row.original.user.label })}
              value={row.original.access}
              disabled={setAccess.isPending}
              options={PERSON_ACCESS_OPTIONS}
              onValueChange={(access: McpPersonAccess) => choose(row.original, access)}
            />
          ),
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `choose` reads only stable setters.
    [t, me, settings.data, setAccess.isPending],
  );

  return (
    <section className="mb-6">
      <h2 className="mb-1 text-base font-semibold">{t('mcp-apps.mcpApps.tabTeam')}</h2>
      <p className="mb-3 text-sm opacity-70">{t('mcp-apps.people.hint')}</p>
      {people.error ? (
        <ErrorState error={people.error} onRetry={() => void people.refetch()} />
      ) : !people.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-32" />
      ) : !people.data.length ? (
        <Card className="animate-reveal">
          <EmptyState
            icon={UsersThree}
            title={t('mcp-apps.people.nobody')}
            description={t('mcp-apps.people.nobodyHint')}
          />
        </Card>
      ) : (
        <div className="animate-reveal">
          <Table data={people.data} columns={columns} emptyMessage={t('mcp-apps.people.nobody2')} />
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
            ? translate('mcp-apps.people.blockTitle', { name: shown.person.user.label })
            : translate('mcp-apps.people.readOnlyTitle', {
                name: shown.person.user.label,
              })
          : translate('mcp-apps.people.changeTitle')
      }
      description={shown ? (personAccessChangeSummary(shown.person, shown.access) ?? '') : ''}
      confirmLabel={
        blocking ? translate('mcp-apps.people.block') : translate('mcp-apps.settings.makeReadOnly')
      }
      tone={blocking ? 'error' : undefined}
      loading={loading}
      onOpenChange={(next) => !next && onClose()}
      onConfirm={onConfirm}
    />
  );
}
