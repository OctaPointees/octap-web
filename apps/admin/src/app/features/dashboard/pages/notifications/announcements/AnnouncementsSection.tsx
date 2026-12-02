import { useState } from 'react';
import { Megaphone, Plus } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { shortAgo, useNow } from '@octap/shared/notifications';
import { cn } from '@octap/shared/utils';
import { AnnouncementForm } from './AnnouncementForm';
import { useSentAnnouncements } from './hooks';

/**
 * Announcements (OCT-397): what OctaP told organizations, newest first, and a way to send a new one.
 * Each reaches every member of its organizations as a notification (Core's OCT-396).
 */
export function AnnouncementsSection() {
  const sent = useSentAnnouncements();
  const [creating, setCreating] = useState(false);
  const now = useNow();
  const items = sent.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section className="flex flex-col gap-3" aria-labelledby="announcements-heading">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h2 id="announcements-heading" className="text-lg font-bold">
            Announcements
          </h2>
          <p className="text-sm text-base-content/60">
            Tell organizations something yourself, such as planned maintenance or new prices.
          </p>
        </div>
        <Button className="btn-primary btn-sm" onClick={() => setCreating(true)}>
          <Plus size={16} aria-hidden /> New announcement
        </Button>
      </header>

      <div className="overflow-hidden rounded-box border border-base-300 bg-base-100">
        {sent.isPending ? (
          <div className="flex justify-center py-8">
            <span className="loading loading-spinner" aria-label="Loading" />
          </div>
        ) : sent.isError ? (
          <div role="alert" className="flex flex-col items-center gap-2 px-4 py-8 text-sm">
            <span className="text-error">
              {sent.error instanceof Error
                ? sent.error.message
                : 'Announcements could not be loaded.'}
            </span>
            <button type="button" className="btn btn-sm" onClick={() => void sent.refetch()}>
              Try again
            </button>
          </div>
        ) : items.length ? (
          <ul className="divide-y divide-base-300">
            {items.map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-4 py-3 text-sm">
                <Megaphone size={18} className="mt-0.5 shrink-0 opacity-70" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{a.title}</span>
                    <span
                      className={cn(
                        'badge badge-xs shrink-0 font-semibold',
                        a.severity === 'WARNING' ? 'badge-warning' : 'badge-info',
                      )}
                    >
                      {a.severity}
                    </span>
                  </div>
                  {a.body && <p className="truncate text-base-content/70">{a.body}</p>}
                  <p className="text-xs text-base-content/60">
                    {a.allOrganizations ? 'All organizations' : 'Picked organizations'} ·{' '}
                    {a.targetCount === 1 ? '1 organization' : `${a.targetCount} organizations`} ·{' '}
                    {a.sentBy.name ?? 'A System Admin'}
                  </p>
                </div>
                <time
                  dateTime={a.sentAt}
                  title={new Date(a.sentAt).toLocaleString('en-GB')}
                  className="shrink-0 text-xs text-base-content/60"
                >
                  {shortAgo(a.sentAt, now)}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-base-content/60">
            No announcements sent yet.
          </p>
        )}
        {sent.hasNextPage && (
          <div className="border-t border-base-300 px-4 py-3 text-center">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={sent.isFetchingNextPage}
              onClick={() => void sent.fetchNextPage()}
            >
              {sent.isFetchingNextPage ? 'Loading…' : 'Load more'}
            </button>
          </div>
        )}
      </div>

      <AnnouncementForm open={creating} onClose={() => setCreating(false)} />
    </section>
  );
}
