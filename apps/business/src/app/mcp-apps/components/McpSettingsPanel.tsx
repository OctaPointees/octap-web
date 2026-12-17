import { useState } from 'react';
import { t } from '@octap/shared/i18n';
import { ConfirmDialog } from '@octap/shared/components';
import { Switch } from '@/components/shared/Controls';
import { Card, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { settingsChangeSummary } from '../domain/connections';
import { useMcpSettings, useUpdateMcpSettings } from '../hooks/useMcpControls';

type Change = { enabled?: boolean; writesEnabled?: boolean };

/**
 * Settings: whether AI apps may use the organization, and make changes in it. Turning
 * either off asks first, because it acts at once on everyone's connections.
 */
export function McpSettingsPanel() {
  const settings = useMcpSettings();
  const update = useUpdateMcpSettings();
  const [pending, setPending] = useState<Change | null>(null);

  const change = (next: Change) => {
    if (settingsChangeSummary(next)) setPending(next);
    else update.mutate(next);
  };

  if (settings.error)
    return <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />;
  if (!settings.data) return <Loader variant="loading2" size="lg" block className="min-h-48" />;
  const { enabled, writesEnabled } = settings.data;

  return (
    <Card className="animate-reveal max-w-2xl" bodyClassName="flex flex-col gap-5">
      <Switch
        label={t('mcp-apps.settings.allowAiApps')}
        description={t('mcp-apps.settings.allowAiAppsHint')}
        checked={enabled}
        disabled={update.isPending}
        onCheckedChange={(next) => change({ enabled: next })}
      />
      <Switch
        label={t('mcp-apps.settings.allowChanges')}
        description={t('mcp-apps.settings.allowChangesHint')}
        checked={enabled && writesEnabled}
        disabled={!enabled || update.isPending}
        onCheckedChange={(next) => change({ writesEnabled: next })}
      />
      <p className="text-xs opacity-60">{t('mcp-apps.settings.footnote')}</p>
      <ConfirmDialog
        open={!!pending}
        title={
          pending?.enabled === false
            ? t('mcp-apps.settings.turnOffTitle')
            : t('mcp-apps.settings.readOnlyTitle')
        }
        description={(pending && settingsChangeSummary(pending)) ?? ''}
        confirmLabel={
          pending?.enabled === false
            ? t('mcp-apps.settings.turnOff')
            : t('mcp-apps.settings.makeReadOnly')
        }
        tone="error"
        loading={update.isPending}
        onOpenChange={(next) => !next && setPending(null)}
        onConfirm={() => pending && update.mutate(pending, { onSuccess: () => setPending(null) })}
      />
    </Card>
  );
}
