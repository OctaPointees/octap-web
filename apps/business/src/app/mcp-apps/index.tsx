import { useSearchParams } from 'react-router';
import { t } from '@octap/shared/i18n';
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
  get mine() {
    return t('mcp-apps.mcpApps.tabMine');
  },
  get team() {
    return t('mcp-apps.mcpApps.tabTeam');
  },
  get activity() {
    return t('mcp-apps.mcpApps.tabActivity');
  },
  get settings() {
    return t('mcp-apps.mcpApps.tabSettings');
  },
  get setup() {
    return t('mcp-apps.mcpApps.tabSetup');
  },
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
        title={t('mcp-apps.mcpApps.connectedMcpApps')}
        description={t('mcp-apps.mcpApps.pageDescription')}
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
          {owner ? t('mcp-apps.mcpApps.mcpOffOwner') : t('mcp-apps.mcpApps.mcpOffOther')}
        </div>
      )}
      {settings.data?.enabled && !settings.data.writesEnabled && tab !== 'settings' && (
        <div role="status" className="alert alert-soft mb-4 text-sm">
          {t('mcp-apps.mcpApps.mcpReadOnly')}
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
