import { useEffect, useState } from 'react';
import { Copy, EnvelopeSimple, ChatText, Tray } from 'phosphor-react';
import type { TestMessage } from '@octap/internal-sdk';
import { Button, createColumnHelper, notify, Table } from '@octap/shared/components';
import { fmtLeft, fmtSent, STATUS } from './format';
import { useTestMessages, type MessageFilter } from './hooks';

const column = createColumnHelper<TestMessage>();

function CodeCell({ message }: { message: TestMessage }) {
  const live = message.status === 'WAITING';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.code);
      notify.success('Code copied', message.code);
    } catch {
      notify.warning("Couldn't copy", 'Select the code and copy it by hand.');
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
        aria-label={`Copy code ${message.code}`}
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
        {[left, attempts ? `${attempts} wrong ${attempts === 1 ? 'try' : 'tries'}` : null]
          .filter(Boolean)
          .join(' · ')}
      </span>
    </span>
  );
}

const columns = [
  column.accessor('createdAt', {
    header: 'Sent',
    size: 120,
    cell: ({ getValue }) => (
      <time dateTime={getValue()} className="whitespace-nowrap tabular-nums">
        {fmtSent(getValue())}
      </time>
    ),
  }),
  column.accessor('destination', {
    header: 'To',
    size: 240,
    cell: ({ row }) => (
      <span className="flex items-center gap-2">
        {row.original.channel === 'SMS' ? (
          <ChatText size={16} aria-label="SMS" />
        ) : (
          <EnvelopeSimple size={16} aria-label="Email" />
        )}
        <span className="truncate font-mono text-xs">{row.original.destination}</span>
      </span>
    ),
  }),
  column.accessor('code', {
    header: 'Code',
    size: 150,
    cell: ({ row }) => <CodeCell message={row.original} />,
  }),
  column.accessor('status', {
    header: 'Status',
    size: 150,
    cell: ({ row }) => <StatusCell message={row.original} />,
  }),
  column.accessor('purpose', {
    header: 'For',
    size: 120,
    cell: ({ getValue }) => <span className="font-mono text-xs opacity-70">{getValue()}</span>,
  }),
];

/** The messages mock delivery kept, newest first, with a filter by channel and destination. */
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
              Messages
            </h2>
            <p className="text-sm opacity-70">
              Every code Core would have sent by SMS or email, newest first. Refreshes every 3
              seconds; kept a day.
            </p>
          </div>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setFilter(draft);
            }}
          >
            <label className="flex flex-col gap-1 text-xs">
              Channel
              <select
                className="select select-sm"
                value={draft.channel}
                onChange={(event) =>
                  setDraft({ ...draft, channel: event.target.value as MessageFilter['channel'] })
                }
              >
                <option value="">Both</option>
                <option value="SMS">SMS</option>
                <option value="EMAIL">Email</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              To
              <input
                className="input input-sm w-56"
                placeholder={draft.channel ? 'Phone number or email' : 'Pick a channel first'}
                disabled={!draft.channel}
                value={draft.destination}
                onChange={(event) => setDraft({ ...draft, destination: event.target.value })}
              />
            </label>
            <Button type="submit" className="btn-sm btn-soft">
              Filter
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
                Clear
              </Button>
            )}
          </form>
        </div>

        {messages.error ? (
          <div role="alert" className="alert alert-error alert-soft">
            <span>
              {messages.error instanceof Error
                ? messages.error.message
                : "Couldn't load the messages."}
            </span>
            <Button className="btn-sm" onClick={() => void messages.refetch()}>
              Try again
            </Button>
          </div>
        ) : !messages.data ? (
          <div className="flex justify-center py-16">
            <span className="loading loading-spinner loading-md" aria-label="Loading messages" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <Tray size={40} className="opacity-40" aria-hidden />
            <p className="font-semibold">
              No messages{filter.channel ? ' for this filter' : ' yet'}
            </p>
            <p className="max-w-sm text-sm opacity-70">
              Send a test code, or sign up somewhere that asks for one. Its message shows here
              within a few seconds.
            </p>
          </div>
        ) : (
          <>
            <Table data={items} columns={columns} emptyMessage="No messages." />
            {messages.hasNextPage && (
              <Button
                className="btn-sm self-center"
                loading={messages.isFetchingNextPage}
                onClick={() => void messages.fetchNextPage()}
              >
                Older messages
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
