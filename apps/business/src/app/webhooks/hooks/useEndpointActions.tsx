import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  ArrowsClockwise,
  ClockCounterClockwise,
  PaperPlaneTilt,
  PencilSimple,
  Power,
  Trash,
} from 'phosphor-react';
import { ConfirmDialog, type MenuAction } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { historyPath, webhookPath } from '@/app/organization/utils';
import {
  EditEndpointDialog,
  ReplayFailedDialog,
  RotateSecretDialog,
  SendTestDialog,
} from '../components/EndpointDialogs';
import { useDeleteEndpoint, useSetEndpointActive, type WebhookEndpoint } from './useWebhooks';
import { t } from '@octap/shared/i18n';

/**
 * What can be done to an endpoint, the same on the list and its own page: a test event and sending
 * failed deliveries again while it is on, its history, and for the Owner editing, a new signing
 * secret, turning it off or on, and deleting it. Holds the dialogs those open; render `dialogs` once.
 * `onDeleted` runs after a delete, such as to leave the endpoint's own page.
 */
export function useEndpointActions({ onDeleted }: { onDeleted?: () => void } = {}) {
  const { owner, slug } = useOrganization();
  const navigate = useNavigate();
  const setActive = useSetEndpointActive();
  const remove = useDeleteEndpoint();
  const [deleting, setDeleting] = useState<WebhookEndpoint | null>(null);
  const [rotating, setRotating] = useState<WebhookEndpoint | null>(null);
  const [turningOff, setTurningOff] = useState<WebhookEndpoint | null>(null);
  const [testing, setTesting] = useState<WebhookEndpoint | null>(null);
  const [editing, setEditing] = useState<WebhookEndpoint | null>(null);
  const [replaying, setReplaying] = useState<{
    endpoint: WebhookEndpoint;
    openedAt: number;
  } | null>(null);

  const toggle = (endpoint: WebhookEndpoint) => {
    // Turning off stops events, so it asks first. Turning on needs no second look.
    if (endpoint.status === 'ACTIVE') setTurningOff(endpoint);
    else setActive.mutate({ id: endpoint.id, active: true });
  };

  const actionsFor = (endpoint: WebhookEndpoint): MenuAction[] => {
    const active = endpoint.status === 'ACTIVE';
    const all: (MenuAction | false)[] = [
      {
        id: 'open',
        label: t('webhooks.endpointActions.open'),
        icon: ArrowSquareOut,
        group: 'open',
        onSelect: () => void navigate(webhookPath(slug, endpoint.id)),
      },
      active && {
        id: 'test',
        label: t('webhooks.endpointList.sendTest'),
        icon: PaperPlaneTilt,
        group: 'send',
        onSelect: () => setTesting(endpoint),
      },
      active && {
        id: 'replay',
        label: t('webhooks.endpointList.resendFailed'),
        icon: ArrowCounterClockwise,
        group: 'send',
        onSelect: () => setReplaying({ endpoint, openedAt: Date.now() }),
      },
      // A Business Developer reads an endpoint's history too: it is the integration's.
      {
        id: 'history',
        label: t('audit.historyLink.viewHistory'),
        icon: ClockCounterClockwise,
        group: 'read',
        onSelect: () => void navigate(historyPath(slug, 'webhook_endpoint', endpoint.id)),
      },
      owner && {
        id: 'edit',
        label: t('webhooks.endpointList.edit'),
        icon: PencilSimple,
        group: 'change',
        onSelect: () => setEditing(endpoint),
      },
      owner && {
        id: 'rotate',
        label: t('webhooks.endpointList.newSecret'),
        icon: ArrowsClockwise,
        group: 'change',
        onSelect: () => setRotating(endpoint),
      },
      owner && {
        id: 'power',
        label: active ? t('webhooks.endpointList.turnOff') : t('webhooks.endpointList.turnOn'),
        icon: Power,
        tone: active ? 'text-error' : undefined,
        group: 'power',
        onSelect: () => toggle(endpoint),
      },
      owner && {
        id: 'delete',
        label: t('webhooks.endpointActions.delete'),
        icon: Trash,
        tone: 'text-error',
        group: 'delete',
        onSelect: () => setDeleting(endpoint),
      },
    ];
    return all.filter((action): action is MenuAction => !!action);
  };

  const dialogs = (
    <>
      <RotateSecretDialog endpoint={rotating} onClose={() => setRotating(null)} />
      <SendTestDialog endpoint={testing} onClose={() => setTesting(null)} />
      <EditEndpointDialog endpoint={editing} onClose={() => setEditing(null)} />
      <ReplayFailedDialog
        endpoint={replaying?.endpoint ?? null}
        openedAt={replaying?.openedAt ?? 0}
        onClose={() => setReplaying(null)}
      />
      <ConfirmDialog
        open={!!turningOff}
        onOpenChange={(open) => !open && setTurningOff(null)}
        title={t('webhooks.webhooks.turnOffThisEndpoint')}
        description={t('webhooks.webhooks.octapStopsSendingItEventsUntil')}
        confirmLabel={t('webhooks.webhooks.turnOff')}
        tone="warning"
        loading={setActive.isPending}
        onConfirm={() =>
          turningOff &&
          setActive.mutate(
            { id: turningOff.id, active: false },
            { onSuccess: () => setTurningOff(null) },
          )
        }
      >
        {turningOff && <code className="font-mono text-sm break-all">{turningOff.url}</code>}
      </ConfirmDialog>
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && !remove.isPending && setDeleting(null)}
        title={t('webhooks.endpointActions.deleteThisEndpoint')}
        description={t('webhooks.endpointActions.octapStopsSendingItEventsAnd')}
        confirmLabel={t('webhooks.endpointActions.delete')}
        tone="error"
        loading={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              setDeleting(null);
              onDeleted?.();
            },
          })
        }
      >
        {deleting && <code className="font-mono text-sm break-all">{deleting.url}</code>}
      </ConfirmDialog>
    </>
  );

  return {
    actionsFor,
    dialogs,
    /** The endpoint being turned on or off. */
    busyId: setActive.isPending ? setActive.variables.id : null,
  };
}
