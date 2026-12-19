import { useEffect, useState } from 'react';
import { Copy, EnvelopeSimple, ChatText, Tray } from 'phosphor-react';
import type { TestMessage } from '@octap/internal-sdk';
import { Button, createColumnHelper, notify, Table } from '@octap/shared/components';
import { fmtLeft, fmtSent, purposeLabel, STATUS } from './format';
import { useTestMessages, type MessageFilter } from './hooks';
import { t } from '@octap/shared/i18n';

const column = createColumnHelper<TestMessage>();

function CodeCell({ message }: { message: TestMessage }) {
  const live = message.status === 'WAITING';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.code);
      notify.success(t('common.messages.codeCopied'), message.code);
    } catch {
      notify.warning(t('common.messages.couldntCopy'), t('common.messages.selectTheCodeAndCopyIt'));
    }
  };
  return (
    <span className="flex items-center gap-1">
      <code
        className={`font-mono text-lg font-semibold tracking-widest ${live ? '' : 'line-through opacity-40'}`}
        title={message.body}
      >
        {message.code}
      </code>
      <button
        type="button"
        className="btn btn-ghost btn-xs btn-square"
        aria-label={t('common.messages.copyCodeCode', {
          code: message.code,
        })}
        onClick={() => void copy()}
      >
        <Copy size={14} aria-hidden />
      </button>
    </span>
  );
}

/**
 * A message's status, with the time left on a waiting code ticking every second: the list refetches
 * every 3 seconds, but the same data doesn't re-render the row.
 */
function StatusCell({ message }: { message: TestMessage }) {
  const { status, expiresAt, attempts } = message;
  const waiting = status === 'WAITING';
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [waiting]);
  const left = waiting ? fmtLeft(expiresAt, now) : null;
  return (
    <span className="flex flex-col gap-0.5">
      <span
        className={`badge badge-soft badge-sm ${STATUS[status].tone}`}
        title={STATUS[status].hint}
      >
        {STATUS[status].label}
      </span>
      <span className="text-xs opacity-60">
        {[left, attempts ? t('common.messages.wrongTries', { count: attempts }) : null]
          .filter(Boolean)
          .join(' · ')}
      </span>
    </span>
  );
}

const columns = [
  column.accessor('createdAt', {
    header: () => t('common.messages.sentHeader'),
    size: 120,
    cell: ({ getValue }) => (
      <time dateTime={getValue()} className="whitespace-nowrap tabular-nums">
        {fmtSent(getValue())}
      </time>
    ),
  }),
  column.accessor('destination', {
    header: () => t('common.messages.toHeader'),
    size: 240,
    cell: ({ row }) => (
      <span className="flex items-center gap-2">
        {row.original.channel === 'SMS' ? (
          <ChatText size={16} aria-label="SMS" />
        ) : (
          <EnvelopeSimple size={16} aria-label={t('common.messages.email')} />
        )}
        <span className="truncate font-mono text-xs">{row.original.destination}</span>
        {row.original.emailed && (
          <span
            className="badge badge-soft badge-info badge-xs shrink-0"
            title={t('common.messages.emailedHint')}
          >
            {t('common.messages.emailed')}
          </span>
        )}
      </span>
    ),
  }),
  column.accessor('code', {
    header: () => t('common.messages.codeHeader'),
    size: 150,
    cell: ({ row }) => <CodeCell message={row.original} />,
  }),
  column.accessor('status', {
    header: () => t('common.messages.statusHeader'),
    size: 150,
    cell: ({ row }) => <StatusCell message={row.original} />,
  }),
  column.accessor('purpose', {
    header: () => t('common.messages.forHeader'),
    size: 120,
    cell: ({ getValue }) => <span className="text-xs opacity-70">{purposeLabel(getValue())}</span>,
  }),
];

/**
 * Every code Core sent or kept instead of sending, newest first, with a filter by channel and
 * destination. A code really emailed (`smtp`) is marked as such.
 */
export function Messages() {
  const [draft, setDraft] = useState<MessageFilter>({ channel: '', destination: '' });
  const [filter, setFilter] = useState<MessageFilter>(draft);
  const messages = useTestMessages(filter, true);
  const items = messages.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section className="card bg-base-100 shadow-xs min-w-0" aria-labelledby="messages-title">
      <div className="card-body gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="messages-title" className="card-title text-base">
              {t('common.messages.messages')}
            </h2>
            <p className="text-sm opacity-70">{t('common.messages.everyCodeCoreWouldHaveSent')}</p>
          </div>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setFilter(draft);
            }}
          >
            <label className="flex flex-col gap-1 text-xs">
              {t('common.messages.channel')}
              <select
                className="select select-sm"
                value={draft.channel}
                onChange={(event) =>
                  setDraft({ ...draft, channel: event.target.value as MessageFilter['channel'] })
                }
              >
                <option value="">{t('common.messages.both')}</option>
                <option value="SMS">SMS</option>
                <option value="EMAIL">{t('common.messages.email')}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              {t('common.messages.to')}
              <input
                className="input input-sm w-56"
                placeholder={
                  draft.channel
                    ? t('common.messages.phoneNumberOrEmail')
                    : t('common.messages.pickAChannelFirst')
                }
                disabled={!draft.channel}
                value={draft.destination}
                onChange={(event) => setDraft({ ...draft, destination: event.target.value })}
              />
            </label>
            <Button type="submit" className="btn-sm btn-soft">
              {t('common.messages.filter')}
            </Button>
            {(filter.channel || filter.destination) && (
              <Button
                className="btn-sm btn-ghost"
                onClick={() => {
                  const none = { channel: '' as const, destination: '' };
                  setDraft(none);
                  setFilter(none);
                }}
              >
                {t('common.messages.clear')}
              </Button>
            )}
          </form>
        </div>

        {messages.error ? (
          <div role="alert" className="alert alert-error alert-soft">
            <span>
              {messages.error instanceof Error
                ? messages.error.message
                : t('common.messages.couldntLoadTheMessages')}
            </span>
            <Button className="btn-sm" onClick={() => void messages.refetch()}>
              {t('common.messages.tryAgain')}
            </Button>
          </div>
        ) : !messages.data ? (
          <div className="flex justify-center py-16">
            <span
              className="loading loading-spinner loading-md"
              aria-label={t('common.messages.loadingMessages')}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <Tray size={40} className="opacity-40" aria-hidden />
            <p className="font-semibold">
              {filter.channel
                ? t('common.messages.noMessagesForFilter')
                : t('common.messages.noMessagesYet')}
            </p>
            <p className="max-w-sm text-sm opacity-70">
              {t('common.messages.sendATestCodeOrSign')}
            </p>
          </div>
        ) : (
          <>
            <Table data={items} columns={columns} emptyMessage={t('common.messages.noMessages2')} />
            {messages.hasNextPage && (
              <Button
                className="btn-sm self-center"
                loading={messages.isFetchingNextPage}
                onClick={() => void messages.fetchNextPage()}
              >
                {t('common.messages.olderMessages')}
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
