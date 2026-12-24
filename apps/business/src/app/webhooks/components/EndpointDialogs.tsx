import { useId, useState } from 'react';
import { Warning } from 'phosphor-react';
import { Button, ConfirmDialog, Modal } from '@octap/shared/components';
import { FormField, TextInput } from '@/components/shared/Controls';
import { CopySecret } from '@/app/api-keys/components/CreateKeyDialog';
import { CodeBlock } from '@/components/assistant/CodeBlock';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS } from '@/components/layout/docs';
import { WEBHOOK_BULK_REPLAY_LIMIT, WEBHOOK_SECRET_GRACE_HOURS } from '@octap/contracts';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import {
  checkUrl,
  choiceError,
  choiceOf,
  eventTypesFor,
  type EventChoice,
} from '../domain/webhooks';
import {
  TEST_MESSAGE_MAX_LENGTH,
  useRegisterEndpoint,
  useReplaySince,
  useRotateSecret,
  useSendTestEvent,
  useUpdateEndpoint,
  type WebhookEndpoint,
} from '../hooks/useWebhooks';
import { EventTypePicker } from './EventTypePicker';
import { t } from '@octap/shared/i18n';

/** Checks the signature with the Node SDK; the body must be the raw bytes, not re-serialized JSON. */
const VERIFY_SNIPPET = `import { constructWebhookEvent } from '@octap/sdk';

// rawBody: the request body exactly as received, not parsed JSON.
const event = constructWebhookEvent(
  rawBody,
  req.headers['x-octap-webhook-signature'],
  process.env.OCTAP_WEBHOOK_SECRET,
); // throws if the signature is wrong or older than 5 minutes
`;

/** The signing secret, shown once, with a box to tick before the dialog may close. */
function SecretReveal({
  secret,
  stored,
  onStoredChange,
  warned,
}: {
  secret: string;
  stored: boolean;
  onStoredChange: (stored: boolean) => void;
  warned: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3 rounded-field border border-primary/30 bg-primary/5 p-4">
        <code className="min-w-0 flex-1 font-mono text-sm break-all select-all">{secret}</code>
        <CopySecret value={secret} noun={t('webhooks.endpointDialogs.secretNoun')} />
      </div>
      <p className="flex items-start gap-2 text-sm opacity-75">
        <Warning size={16} className="mt-0.5 shrink-0" aria-hidden />
        {t('webhooks.endpointDialogs.yourServerUsesItToCheck')}
      </p>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium">
            {t('webhooks.endpointDialogs.checkEachEventOnYourServer')}
          </p>
          <DocsLink href={DOCS.verifyWebhooks}>
            {t('webhooks.endpointDialogs.verifyWebhooks')}
          </DocsLink>
        </div>
        <CodeBlock language="ts" code={VERIFY_SNIPPET} />
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          className="checkbox checkbox-primary checkbox-sm"
          checked={stored}
          onChange={(event) => onStoredChange(event.target.checked)}
        />
        {t('webhooks.endpointDialogs.iveStoredThisSecretSomewhereSafe')}
      </label>
      {warned && !stored && (
        <p role="alert" className="text-sm text-error">
          {t('webhooks.endpointDialogs.storeTheSecretBeforeClosingIt')}
        </p>
      )}
    </div>
  );
}

/**
 * Adds an endpoint, then shows its signing secret in the same dialog. The secret can't be shown
 * again, so the dialog stays open until the Owner confirms they stored it.
 */
export function AddEndpointDialog({
  open,
  onAdded,
  onClose,
}: {
  open: boolean;
  onAdded: (id: string) => void;
  onClose: () => void;
}) {
  const register = useRegisterEndpoint();
  const formId = useId();
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [events, setEvents] = useState<EventChoice>(choiceOf(null));
  const [touched, setTouched] = useState(false);
  const [stored, setStored] = useState(false);
  const [warned, setWarned] = useState(false);
  const added = register.data;
  const check = checkUrl(url);
  const eventsError = choiceError(events);

  const finish = () => {
    if (added) onAdded(added.id);
    onClose();
  };
  const requestClose = () => {
    if (register.isPending) return;
    if (added && !stored) setWarned(true);
    else finish();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && requestClose()}
      onExited={() => {
        setUrl('');
        setDescription('');
        setEvents(choiceOf(null));
        setTouched(false);
        setStored(false);
        setWarned(false);
        register.reset();
      }}
      title={
        added
          ? t('webhooks.endpointDialogs.copyYourSigningSecret')
          : t('webhooks.endpointDialogs.addEndpoint')
      }
      description={
        added
          ? t('webhooks.endpointDialogs.theEndpointIsOnThisIs')
          : t('webhooks.endpointDialogs.octapSendsEventsToThisUrl')
      }
      footer={
        added ? (
          <Button className="btn-primary" disabled={!stored} onClick={finish}>
            {t('webhooks.endpointDialogs.done')}
          </Button>
        ) : (
          <>
            <Button className="btn-ghost" disabled={register.isPending} onClick={onClose}>
              {t('webhooks.endpointDialogs.cancel')}
            </Button>
            <Button
              type="submit"
              form={formId}
              className="btn-primary"
              loading={register.isPending}
            >
              {t('webhooks.endpointDialogs.addEndpoint')}
            </Button>
          </>
        )
      }
    >
      {added ? (
        <SecretReveal
          secret={added.secret}
          stored={stored}
          onStoredChange={setStored}
          warned={warned}
        />
      ) : (
        <form
          id={formId}
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            setTouched(true);
            if (check.error || eventsError || register.isPending) return;
            register.mutate({
              url: url.trim(),
              ...(description.trim() && { description: description.trim() }),
              eventTypes: eventTypesFor(events.all, events.chosen),
            });
          }}
        >
          <FormField
            label={t('webhooks.endpointDialogs.endpointUrl')}
            hint={check.warning}
            error={touched ? check.error : undefined}
          >
            <TextInput
              value={url}
              invalid={touched && !!check.error}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://api.example.com/octap/webhooks"
              inputMode="url"
              autoComplete="off"
              autoFocus
            />
          </FormField>
          <FormField
            label={t('webhooks.endpointDialogs.description')}
            hint={t('webhooks.endpointDialogs.optionalWhatThisEndpointIsFor')}
          >
            <TextInput
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t('webhooks.endpointDialogs.eGProductionOrderService')}
              maxLength={200}
            />
          </FormField>
          <EventTypePicker
            value={events}
            onChange={setEvents}
            error={touched ? eventsError : undefined}
          />
        </form>
      )}
    </Modal>
  );
}

/**
 * Replaces an endpoint's signing secret after a warning, then shows the new one. For a day OctaP
 * signs with both, so the server has that long to switch.
 */
export function RotateSecretDialog({
  endpoint,
  onClose,
}: {
  endpoint: WebhookEndpoint | null;
  onClose: () => void;
}) {
  const rotate = useRotateSecret();
  const [stored, setStored] = useState(false);
  const [warned, setWarned] = useState(false);
  const rotated = rotate.data;

  if (!rotated)
    return (
      <ConfirmDialog
        open={!!endpoint}
        onOpenChange={(open) => !open && !rotate.isPending && onClose()}
        title={t('webhooks.endpointDialogs.createANewSigningSecret')}
        description={t('webhooks.endpointDialogs.eventsAreSignedWithTheNew', {
          WEBHOOK_SECRET_GRACE_HOURS: WEBHOOK_SECRET_GRACE_HOURS,
        })}
        confirmLabel={t('webhooks.endpointDialogs.createNewSecret')}
        tone="warning"
        loading={rotate.isPending}
        onConfirm={() => endpoint && rotate.mutate(endpoint.id)}
      >
        {endpoint && <code className="font-mono text-sm break-all">{endpoint.url}</code>}
      </ConfirmDialog>
    );

  return (
    <Modal
      open={!!endpoint}
      onOpenChange={(next) => {
        if (next) return;
        if (!stored) setWarned(true);
        else onClose();
      }}
      onExited={() => {
        setStored(false);
        setWarned(false);
        rotate.reset();
      }}
      title={t('webhooks.endpointDialogs.copyYourNewSigningSecret')}
      description={
        rotated.previousSecretExpiresAt
          ? t('webhooks.endpointDialogs.thisIsTheOnlyTimeIt2', {
              previousSecretExpiresAt: fmtDateTime(rotated.previousSecretExpiresAt),
            })
          : t('webhooks.endpointDialogs.thisIsTheOnlyTimeIt')
      }
      footer={
        <Button className="btn-primary" disabled={!stored} onClick={onClose}>
          {t('webhooks.endpointDialogs.done')}
        </Button>
      }
    >
      <SecretReveal
        secret={rotated.secret}
        stored={stored}
        onStoredChange={setStored}
        warned={warned}
      />
    </Modal>
  );
}

const DEFAULT_TEST_MESSAGE = () => t('webhooks.endpointDialogs.testEventFromTheOctapConsole');

/**
 * Sends a test event with a message the receiver gets in the event's data. Stays open on failure
 * (for example Core's 10-second limit per endpoint), so the message can be sent again.
 */
export function SendTestDialog({
  endpoint,
  onClose,
}: {
  endpoint: WebhookEndpoint | null;
  onClose: () => void;
}) {
  const send = useSendTestEvent();
  const formId = useId();
  const [message, setMessage] = useState(DEFAULT_TEST_MESSAGE());
  const trimmed = message.trim();

  return (
    <Modal
      open={!!endpoint}
      onOpenChange={(next) => !next && !send.isPending && onClose()}
      onExited={() => setMessage(DEFAULT_TEST_MESSAGE())}
      title={t('webhooks.endpointDialogs.sendATestEvent')}
      description={t('webhooks.endpointDialogs.octapSignsItLikeAReal')}
      size="sm"
      footer={
        <>
          <Button className="btn-ghost" disabled={send.isPending} onClick={onClose}>
            {t('webhooks.endpointDialogs.cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            className="btn-primary"
            disabled={!trimmed}
            loading={send.isPending}
          >
            {t('webhooks.endpointDialogs.sendTest')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (endpoint && trimmed && !send.isPending)
            send.mutate({ id: endpoint.id, message: trimmed }, { onSuccess: onClose });
        }}
      >
        {endpoint && <code className="font-mono text-sm break-all opacity-70">{endpoint.url}</code>}
        <label className="flex flex-col gap-1 text-sm">
          {t('webhooks.endpointDialogs.message')}
          <textarea
            className="textarea w-full"
            rows={3}
            maxLength={TEST_MESSAGE_MAX_LENGTH}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <span className="self-end text-xs opacity-60 tabular-nums">
            {message.length} / {TEST_MESSAGE_MAX_LENGTH}
          </span>
        </label>
      </form>
    </Modal>
  );
}

/**
 * Changes an endpoint's URL, description and which events it receives. Owner only. A new URL keeps
 * the endpoint's signing secret, and deliveries still pending go there on their next try.
 */
export function EditEndpointDialog({
  endpoint,
  onClose,
}: {
  endpoint: WebhookEndpoint | null;
  onClose: () => void;
}) {
  const update = useUpdateEndpoint();
  const formId = useId();
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [events, setEvents] = useState<EventChoice>(choiceOf(null));
  const [touched, setTouched] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  // Starts from the endpoint each time the dialog opens for one.
  if (endpoint && loadedFor !== endpoint.id) {
    setLoadedFor(endpoint.id);
    setUrl(endpoint.url);
    setDescription(endpoint.description ?? '');
    setEvents(choiceOf(endpoint.eventTypes));
    setTouched(false);
  }
  const eventsError = choiceError(events);
  const check = checkUrl(url);
  const urlChanged = !!endpoint && url.trim() !== endpoint.url;

  return (
    <Modal
      open={!!endpoint}
      onOpenChange={(next) => !next && !update.isPending && onClose()}
      onExited={() => {
        setLoadedFor(null);
        update.reset();
      }}
      title={t('webhooks.endpointDialogs.editEndpoint')}
      description={t('webhooks.endpointDialogs.whichEventsOctapSendsToThis')}
      footer={
        <>
          <Button className="btn-ghost" disabled={update.isPending} onClick={onClose}>
            {t('webhooks.endpointDialogs.cancel')}
          </Button>
          <Button type="submit" form={formId} className="btn-primary" loading={update.isPending}>
            {t('webhooks.endpointDialogs.save')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          setTouched(true);
          if (!endpoint || check.error || eventsError || update.isPending) return;
          update.mutate(
            {
              id: endpoint.id,
              ...(urlChanged && { url: url.trim() }),
              description: description.trim() || null,
              eventTypes: eventTypesFor(events.all, events.chosen),
            },
            { onSuccess: onClose },
          );
        }}
      >
        <FormField
          label={t('webhooks.endpointDialogs.endpointUrl')}
          hint={
            check.warning ??
            (urlChanged ? t('webhooks.endpointDialogs.theSecretStaysAndPending') : undefined)
          }
          error={touched ? check.error : undefined}
        >
          <TextInput
            value={url}
            invalid={touched && !!check.error}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://api.example.com/octap/webhooks"
            inputMode="url"
            autoComplete="off"
          />
        </FormField>
        <FormField
          label={t('webhooks.endpointDialogs.description')}
          hint={t('webhooks.endpointDialogs.optionalWhatThisEndpointIsFor')}
        >
          <TextInput
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t('webhooks.endpointDialogs.eGProductionOrderService')}
            maxLength={200}
          />
        </FormField>
        <EventTypePicker
          value={events}
          onChange={setEvents}
          error={touched ? eventsError : undefined}
        />
      </form>
    </Modal>
  );
}

const HOUR_MS = 60 * 60 * 1000;

/** A time as a `datetime-local` input's value, in the viewer's time zone. */
const toLocalInput = (time: number) => {
  const date = new Date(time - new Date(time).getTimezoneOffset() * 60_000);
  return date.toISOString().slice(0, 16);
};

/**
 * Sends again every failed delivery of one endpoint since a time, each with its event ID, so the
 * receiver skips any it already handled. Starts from when its deliveries began failing, or a day
 * before it was opened. Core queues at most 1000 at a time, so the dialog offers to go on while
 * more are left.
 */
export function ReplayFailedDialog({
  endpoint,
  openedAt,
  onClose,
}: {
  endpoint: WebhookEndpoint | null;
  /** When it was opened, for its default and latest time. */
  openedAt: number;
  onClose: () => void;
}) {
  const replay = useReplaySince();
  const formId = useId();
  const [since, setSince] = useState('');
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  // Starts afresh each time it opens.
  if (endpoint && loadedAt !== openedAt) {
    setLoadedAt(openedAt);
    setSince(
      toLocalInput(
        endpoint.failingSince ? Date.parse(endpoint.failingSince) : openedAt - 24 * HOUR_MS,
      ),
    );
  }
  const sinceTime = since ? new Date(since).getTime() : NaN;
  const invalid = Number.isNaN(sinceTime) || sinceTime > openedAt;
  const result = replay.data;

  return (
    <Modal
      open={!!endpoint}
      onOpenChange={(next) => !next && !replay.isPending && onClose()}
      onExited={() => {
        setLoadedAt(null);
        replay.reset();
      }}
      title={t('webhooks.endpointDialogs.sendFailedDeliveriesAgain')}
      description={t('webhooks.endpointDialogs.everyDeliveryToThisEndpointThat')}
      size="sm"
      footer={
        result && !result.more ? (
          <Button className="btn-primary" onClick={onClose}>
            {t('webhooks.endpointDialogs.done')}
          </Button>
        ) : (
          <>
            <Button className="btn-ghost" disabled={replay.isPending} onClick={onClose}>
              {result ? t('webhooks.endpointDialogs.close') : t('webhooks.endpointDialogs.cancel')}
            </Button>
            <Button
              type="submit"
              form={formId}
              className="btn-primary"
              disabled={invalid}
              loading={replay.isPending}
            >
              {result?.more
                ? t('webhooks.endpointDialogs.sendTheRest')
                : t('webhooks.endpointDialogs.sendAgain')}
            </Button>
          </>
        )
      }
    >
      <form
        id={formId}
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (endpoint && !invalid && !replay.isPending)
            replay.mutate({ id: endpoint.id, since: new Date(sinceTime).toISOString() });
        }}
      >
        {endpoint && <code className="font-mono text-sm break-all opacity-70">{endpoint.url}</code>}
        <FormField
          label={t('webhooks.endpointDialogs.failedSince')}
          error={since && invalid ? t('webhooks.endpointDialogs.chooseATimeInThePast') : undefined}
        >
          <input
            type="datetime-local"
            className="input w-full"
            value={since}
            max={toLocalInput(openedAt)}
            disabled={!!result}
            onChange={(event) => setSince(event.target.value)}
          />
        </FormField>
        {result && (
          <p role="status" className="text-sm">
            {result.replayed === 0
              ? t('webhooks.endpointDialogs.noFailedDeliveriesSinceThen')
              : t('webhooks.endpointDialogs.queuedAgain', {
                  count: result.replayed,
                  n: fmtNumber(result.replayed),
                })}
            {result.more && ' '}
            {result.more &&
              t('webhooks.endpointDialogs.moreAreLeft', {
                limit: fmtNumber(WEBHOOK_BULK_REPLAY_LIMIT),
              })}
          </p>
        )}
      </form>
    </Modal>
  );
}
