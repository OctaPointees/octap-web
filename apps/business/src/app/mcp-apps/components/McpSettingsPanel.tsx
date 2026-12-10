import { useState } from 'react';
import { ConfirmDialog } from '@octap/shared/components';
import { Switch } from '@/components/shared/Controls';
import { Card, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { settingsChangeSummary } from '../domain/connections';
import { useMcpSettings, useUpdateMcpSettings } from '../hooks/useMcpControls';

type Change = { enabled?: boolean; writesEnabled?: boolean };

/**
 * Settings (OCT-438): whether AI apps may use the organization, and make changes in it. Turning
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
    <Card className="animate-reveal flex max-w-2xl flex-col gap-5">
      <Switch
        label="Allow AI apps"
        description="People on your team can connect Claude, Cursor or another MCP app to this organization, with their own access."
        checked={enabled}
        disabled={update.isPending}
        onCheckedChange={(next) => change({ enabled: next })}
      />
      <Switch
        label="Allow changes"
        description="Apps may prepare changes, such as a draft voucher, which each person confirms in the chat. Off: every connection only reads."
        checked={enabled && writesEnabled}
        disabled={!enabled || update.isPending}
        onCheckedChange={(next) => change({ writesEnabled: next })}
      />
      <p className="text-xs opacity-60">
        Both apply at once and are in the audit log. The dashboard assistant is part of OctaP, so
        these settings don't apply to it. Apps never earn, redeem or reverse points.
      </p>
      <ConfirmDialog
        open={!!pending}
        title={pending?.enabled === false ? 'Turn MCP off?' : 'Make MCP read only?'}
        description={(pending && settingsChangeSummary(pending)) ?? ''}
        confirmLabel={pending?.enabled === false ? 'Turn off' : 'Make read only'}
        tone="error"
        loading={update.isPending}
        onOpenChange={(next) => !next && setPending(null)}
        onConfirm={() => pending && update.mutate(pending, { onSuccess: () => setPending(null) })}
      />
    </Card>
  );
}
