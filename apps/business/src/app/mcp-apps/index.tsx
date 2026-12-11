import { useSearchParams } from 'react-router';
import { Segmented } from '@/components/shared/Controls';
import { PageHeader } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { ACTIVITY_PARAMS, NO_ACTIVITY_FILTERS, type ActivityFilters } from './domain/activity';
import { yourAccessNotice } from './domain/connections';
import { useMcpSettings } from './hooks/useMcpControls';
import { Activity } from './components/Activity';
import { McpSettingsPanel } from './components/McpSettingsPanel';
import { MyApps } from './components/MyApps';
import { SetupGuide } from './components/SetupGuide';
import { TeamConnections } from './components/TeamConnections';

type Tab = 'mine' | 'team' | 'activity' | 'settings' | 'setup';
const OWNER_TABS: Tab[] = ['team', 'activity', 'settings'];
const TAB_LABELS: Record<Tab, string> = {
  mine: 'My apps',
  team: 'People',
  activity: 'Activity',
  settings: 'Settings',
  setup: 'Set up',
};

/**
 * Connected MCP apps (OCT-401, OCT-438): the user's own AI app connections, how to set one up, and,
 * for the Owner, everyone's connections, the tool-call activity and the organization's MCP settings.
 * The tab and the activity filters live in the URL.
 */
export default function McpAppsPage() {
  const { owner } = useOrganization();
  const settings = useMcpSettings();
  const [params, setParams] = useSearchParams();
  const tabs = (Object.keys(TAB_LABELS) as Tab[]).filter(
    (tab) => owner || !OWNER_TABS.includes(tab),
  );
  const asked = params.get('tab') as Tab | null;
  const tab: Tab = asked && tabs.includes(asked) ? asked : 'mine';
  const filters = ACTIVITY_PARAMS.reduce<ActivityFilters>(
    (picked, key) => ({ ...picked, [key]: params.get(key) ?? '' }),
    NO_ACTIVITY_FILTERS,
  );

  const update = (change: (next: URLSearchParams) => void) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        change(next);
        return next;
      },
      { replace: true },
    );
  const setTab = (value: Tab) => update((next) => next.set('tab', value));
  const setFilters = (value: ActivityFilters) =>
    update((next) => {
      for (const key of ACTIVITY_PARAMS) {
        if (value[key]) next.set(key, value[key]);
        else next.delete(key);
      }
    });

  return (
    <>
      <PageHeader
        title="Connected MCP apps"
        description="AI apps such as Claude, Cursor or VS Code that act as you in OctaP, through its MCP server."
        actions={
          <Segmented
            size="md"
            value={tab}
            onValueChange={setTab}
            options={tabs.map((value) => ({ value, label: TAB_LABELS[value] }))}
          />
        }
      />
      {settings.data && !settings.data.enabled && tab !== 'settings' && (
        <div role="status" className="alert alert-warning alert-soft mb-4 text-sm">
          MCP is off for this organization: nobody can connect an AI app to it.{' '}
          {owner ? 'Turn it on in Settings.' : 'Ask an Owner to turn it on.'}
        </div>
      )}
      {settings.data?.enabled && !settings.data.writesEnabled && tab !== 'settings' && (
        <div role="status" className="alert alert-soft mb-4 text-sm">
          MCP is read only for this organization: AI apps can't make changes.
        </div>
      )}
      {settings.data?.enabled && yourAccessNotice(settings.data.yourAccess) && (
        <div
          role="status"
          className={`alert alert-soft mb-4 text-sm ${settings.data.yourAccess === 'BLOCKED' ? 'alert-warning' : ''}`}
        >
          {yourAccessNotice(settings.data.yourAccess)}
        </div>
      )}
      {tab === 'mine' && <MyApps onSetUp={() => setTab('setup')} />}
      {tab === 'team' && <TeamConnections />}
      {tab === 'activity' && <Activity filters={filters} onChange={setFilters} />}
      {tab === 'settings' && <McpSettingsPanel />}
      {tab === 'setup' && <SetupGuide />}
    </>
  );
}
