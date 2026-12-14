import { useState } from 'react';
import { Megaphone, Plus } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { shortAgo, useNow } from '@octap/shared/notifications';
import { cn } from '@octap/shared/utils';
import { AnnouncementForm } from './AnnouncementForm';
import { useSentAnnouncements } from './hooks';
import { dateFormat, t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

/**
 * The Announcements tab's header: what it is for, and a way to send a new one. Each reaches every
 * member of its organizations as a notification.
 */
export function AnnouncementsToolbar() {
  const [creating, setCreating] = useState(false);
  return (
    <>
      <span className="flex-1 text-sm text-base-content/60">
        {t('notifications.announcementsSection.tellOrganizationsSomethingYourselfSuchAs')}
      </span>
      <Button className="btn-primary btn-sm" onClick={() => setCreating(true)}>
        <Plus size={16} aria-hidden /> {t('notifications.announcementsSection.newAnnouncement')}
      </Button>
      <AnnouncementForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

/** What OctaP told organizations, newest first. */
export function AnnouncementList() {
  const sent = useSentAnnouncements();
  const now = useNow();
  const items = sent.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      {sent.isPending ? (
        <div className="flex justify-center py-8">
          <span
            className="loading loading-spinner"
            aria-label={t('notifications.announcementsSection.loading')}
          />
        </div>
      ) : sent.isError ? (
        <div role="alert" className="flex flex-col items-center gap-2 px-4 py-8 text-sm">
          <span className="text-error">
            {sent.error instanceof Error
              ? sent.error.message
              : t('notifications.announcementsSection.announcementsCouldNotBeLoaded')}
          </span>
          <Button className="btn-sm" onClick={() => void sent.refetch()}>
            {t('notifications.announcementsSection.tryAgain')}
          </Button>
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
                    {a.severity === 'WARNING'
                      ? t('notifications.announcementForm.warning')
                      : t('notifications.announcementForm.info')}
                  </span>
                </div>
                {a.body && <p className="truncate text-base-content/70">{a.body}</p>}
                <p className="text-xs text-base-content/60">
                  {a.allOrganizations
                    ? t('notifications.announcementsSection.allOrganizations')
                    : t('notifications.announcementsSection.pickedOrganizations')}{' '}
                  · {countOf(a.targetCount, 'organization')} ·{' '}
                  {a.sentBy.name ?? t('notifications.announcementsSection.aSystemAdmin')}
                </p>
              </div>
              <time
                dateTime={a.sentAt}
                title={dateFormat({ dateStyle: 'medium', timeStyle: 'short' }).format(
                  new Date(a.sentAt),
                )}
                className="shrink-0 text-xs text-base-content/60"
              >
                {shortAgo(a.sentAt, now)}
              </time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-8 text-center text-sm text-base-content/60">
          {t('notifications.announcementsSection.noAnnouncementsSentYet')}
        </p>
      )}
      {sent.hasNextPage && (
        <div className="border-t border-base-300 px-4 py-3 text-center">
          <Button
            className="btn-ghost btn-sm"
            loading={sent.isFetchingNextPage}
            onClick={() => void sent.fetchNextPage()}
          >
            {t('notifications.announcementsSection.loadMore')}
          </Button>
        </div>
      )}
    </>
  );
}
