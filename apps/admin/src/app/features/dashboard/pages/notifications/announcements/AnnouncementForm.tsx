import { useMemo, useState } from 'react';
import { Info, MagnifyingGlass, PaperPlaneRight, Warning } from 'phosphor-react';
import { Button, ConfirmDialog, Modal } from '@octap/shared/components';
import {
  ANNOUNCEMENT_LIMITS,
  announcementPreview,
  announcementProblems,
  NotificationList,
  type AnnouncementDraft,
} from '@octap/shared/notifications';
import { cn } from '@octap/shared/utils';
import { useActiveOrganizations, useSendAnnouncement } from './hooks';
import { t } from '@octap/shared/i18n';

const EMPTY: AnnouncementDraft = { title: '', body: '', link: '', severity: 'INFO', target: [] };

/**
 * A new announcement (OCT-397): what it says, how urgent it is, and who gets it, with a preview of
 * the row members will see. Sending to every organization asks once more, since there is no undo.
 */
export function AnnouncementForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [draft, setDraft] = useState<AnnouncementDraft>(EMPTY);
  const [touched, setTouched] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [search, setSearch] = useState('');
  const organizations = useActiveOrganizations(open);
  const send = useSendAnnouncement();
  const problems = announcementProblems(draft);
  const valid = Object.keys(problems).length === 0;
  const shown = touched ? problems : {};
  const set = (patch: Partial<AnnouncementDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const picked = draft.target === 'ALL' ? [] : draft.target;
  const allCount = organizations.data?.length ?? 0;
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (organizations.data ?? []).filter((o) => !q || o.name.toLowerCase().includes(q));
  }, [organizations.data, search]);
  const preview = useMemo(() => announcementPreview(draft, new Date().toISOString()), [draft]);
  const sendLabel =
    draft.target === 'ALL'
      ? t('notifications.announcementForm.sendToAll')
      : picked.length === 1
        ? t('notifications.announcementForm.sendTo1Org')
        : picked.length
          ? t('notifications.announcementForm.sendToLengthOrgs', {
              length: picked.length,
            })
          : t('notifications.announcementForm.send');

  const close = () => {
    setDraft(EMPTY);
    setTouched(false);
    setSearch('');
    onClose();
  };
  const submit = () => {
    setTouched(true);
    if (!valid) return;
    if (draft.target === 'ALL') setConfirming(true);
    else send.mutate(draft, { onSuccess: close });
  };
  const toggle = (id: string) =>
    set({ target: picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id] });

  return (
    <>
      <Modal
        open={open}
        onOpenChange={(next) => !next && close()}
        title={t('notifications.announcementForm.newAnnouncement')}
        description={t('notifications.announcementForm.everyMemberOfTheSelectedOrganizations')}
        size="lg"
        footer={
          <>
            <span className="mr-auto self-center text-sm text-base-content/60">
              {draft.target === 'ALL'
                ? allCount
                  ? t('notifications.announcementForm.allNActive', { n: allCount })
                  : t('notifications.announcementForm.allActiveOrganizations')
                : picked.length === 1
                  ? t('notifications.announcementForm.s1OrganizationSelected')
                  : t('notifications.announcementForm.nSelected', { n: picked.length })}
            </span>
            <Button className="btn-ghost" onClick={close}>
              {t('notifications.announcementForm.cancel')}
            </Button>
            <Button className="btn-primary" loading={send.isPending} onClick={submit}>
              <PaperPlaneRight size={16} weight="fill" aria-hidden />
              {sendLabel}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field
            label={t('notifications.announcementForm.title')}
            error={shown.title}
            count={[draft.title.trim().length, ANNOUNCEMENT_LIMITS.title]}
          >
            <input
              className={cn('input w-full', shown.title && 'input-error')}
              value={draft.title}
              maxLength={ANNOUNCEMENT_LIMITS.title + 20}
              placeholder={t('notifications.announcementForm.stagingMaintenanceTonightAt2200')}
              onChange={(e) => set({ title: e.target.value })}
            />
          </Field>
          <Field
            label={t('notifications.announcementForm.details')}
            optional
            error={shown.body}
            count={[draft.body.trim().length, ANNOUNCEMENT_LIMITS.body]}
          >
            <textarea
              className={cn('textarea block min-h-20 w-full', shown.body && 'textarea-error')}
              value={draft.body}
              placeholder={t('notifications.announcementForm.shareWhatsChangingExpectedDowntimeOr')}
              onChange={(e) => set({ body: e.target.value })}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-[1fr_15rem]">
            <Field label={t('notifications.announcementForm.link')} optional error={shown.link}>
              <input
                className={cn('input w-full', shown.link && 'input-error')}
                value={draft.link}
                type="url"
                placeholder="https://octap.biz/status"
                onChange={(e) => set({ link: e.target.value })}
              />
            </Field>
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1.5 text-sm font-semibold">
                {t('notifications.announcementForm.urgency')}
              </legend>
              <div className="grid grid-cols-2 gap-1 rounded-field border border-base-300 bg-base-200 p-1">
                {URGENCIES.map(({ value, label, icon: UrgencyIcon, tone }) => {
                  const active = draft.severity === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      className={cn(
                        'flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-field text-sm transition-colors',
                        active
                          ? 'border border-base-300 bg-base-100 font-semibold shadow-xs'
                          : 'text-base-content/60 hover:text-base-content',
                      )}
                      onClick={() => set({ severity: value })}
                    >
                      <UrgencyIcon size={15} weight="bold" className={tone} aria-hidden />
                      {label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-semibold">
              {t('notifications.announcementForm.sendTo')}
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <TargetCard checked={draft.target === 'ALL'} onSelect={() => set({ target: 'ALL' })}>
                {t('notifications.announcementForm.allOrganizations')}
                {allCount ? t('notifications.announcementForm.nActive', { n: allCount }) : ''}
              </TargetCard>
              <TargetCard checked={draft.target !== 'ALL'} onSelect={() => set({ target: picked })}>
                {t('notifications.announcementForm.pickOrganizations')}
              </TargetCard>
            </div>
            {draft.target !== 'ALL' && (
              <div className="overflow-hidden rounded-box border border-base-300">
                <label className="flex items-center gap-2 border-b border-base-300 bg-base-200/60 px-3 py-2 text-sm">
                  <MagnifyingGlass size={14} aria-hidden className="opacity-60" />
                  <input
                    className="grow bg-transparent outline-none"
                    aria-label={t('notifications.announcementForm.findAnOrganization')}
                    placeholder={t('notifications.announcementForm.findAnOrganization2')}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <ul className="max-h-48 divide-y divide-base-300 overflow-y-auto">
                  {organizations.isPending ? (
                    <li className="px-3 py-2.5 text-sm text-base-content/60">
                      {t('notifications.announcementForm.loadingOrganizations')}
                    </li>
                  ) : organizations.isError ? (
                    <li className="px-3 py-2.5 text-sm text-error">
                      {t('notifications.announcementForm.organizationsCouldNotBeLoaded')}
                    </li>
                  ) : matches.length ? (
                    matches.map((o) => (
                      <li key={o.id}>
                        <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-base-200/60">
                          <input
                            type="checkbox"
                            className="checkbox checkbox-primary checkbox-sm"
                            checked={picked.includes(o.id)}
                            onChange={() => toggle(o.id)}
                          />
                          <span className="min-w-0 flex-1 truncate">{o.name}</span>
                          <span className="shrink-0 font-mono text-xs text-base-content/60">
                            {o.slug}
                          </span>
                        </label>
                      </li>
                    ))
                  ) : (
                    <li className="px-3 py-2.5 text-sm text-base-content/60">
                      {t('notifications.announcementForm.noActiveOrganizationMatches')}
                    </li>
                  )}
                </ul>
              </div>
            )}
            {shown.target && <span className="text-xs text-error">{shown.target}</span>}
          </fieldset>

          <section
            aria-label={t('notifications.announcementForm.inboxPreview')}
            className="flex flex-col gap-1.5"
          >
            <h3 className="text-xs font-medium text-base-content/60">
              {t('notifications.announcementForm.inboxPreview')}
            </h3>
            <div className="overflow-hidden rounded-box border border-base-300">
              <NotificationList
                items={[preview]}
                hrefOf={() => null}
                now={Date.parse(preview.lastAt)}
              />
            </div>
          </section>
        </div>
      </Modal>
      <ConfirmDialog
        open={confirming}
        title={t('notifications.announcementForm.sendToValueOrganizations', {
          value: allCount || 'all',
        })}
        description={t('notifications.announcementForm.everyMemberOfEveryActiveOrganization')}
        confirmLabel={t('notifications.announcementForm.sendToAll')}
        loading={send.isPending}
        onOpenChange={(next) => !next && setConfirming(false)}
        onConfirm={() =>
          send.mutate(draft, {
            onSuccess: () => {
              setConfirming(false);
              close();
            },
          })
        }
      />
    </>
  );
}

const URGENCIES = [
  {
    value: 'INFO',
    get label() {
      return t('notifications.announcementForm.info');
    },

    icon: Info,
    tone: 'text-info',
  },
  {
    value: 'WARNING',
    get label() {
      return t('notifications.announcementForm.warning');
    },

    icon: Warning,
    tone: 'text-warning',
  },
] as const;

/** One choice of who gets it, as a card with a radio. */
function TargetCard({
  checked,
  onSelect,
  children,
}: {
  checked: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-3 rounded-box border px-4 py-3 text-sm transition-colors',
        checked
          ? 'border-2 border-primary bg-primary/5 font-semibold'
          : 'border-base-300 hover:border-base-content/30',
      )}
    >
      <input
        type="radio"
        name="announcement-target"
        className="radio radio-primary radio-sm"
        checked={checked}
        onChange={onSelect}
      />
      {children}
    </label>
  );
}

function Field({
  label,
  optional = false,
  error,
  count,
  children,
}: {
  label: string;
  optional?: boolean;
  error?: string;
  /** Characters used and allowed. */
  count?: [number, number];
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between text-sm font-semibold">
        <span>
          {label}
          {optional && (
            <span className="ml-1 font-normal text-base-content/60">
              {t('notifications.announcementForm.optional')}
            </span>
          )}
        </span>
        {count && (
          <span
            className={cn(
              'text-xs font-normal tabular-nums',
              count[0] > count[1] ? 'text-error' : 'text-base-content/50',
            )}
          >
            {count[0]} / {count[1]}
          </span>
        )}
      </span>
      {children}
      {error && <span className="text-xs text-error">{error}</span>}
    </label>
  );
}
