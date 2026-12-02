import { useMemo, useState } from 'react';
import { MagnifyingGlass } from 'phosphor-react';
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
      ? 'Send to all organizations'
      : picked.length === 1
        ? 'Send to 1 organization'
        : picked.length
          ? `Send to ${picked.length} organizations`
          : 'Send';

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
        title="New announcement"
        description="Every member of the organizations you pick sees it in their notifications. It can't be edited or taken back once sent."
        size="lg"
        footer={
          <>
            <Button className="btn-ghost" onClick={close}>
              Cancel
            </Button>
            <Button className="btn-primary" loading={send.isPending} onClick={submit}>
              {sendLabel}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field
            label="Title"
            error={shown.title}
            count={[draft.title.trim().length, ANNOUNCEMENT_LIMITS.title]}
          >
            <input
              className={cn('input w-full', shown.title && 'input-error')}
              value={draft.title}
              maxLength={ANNOUNCEMENT_LIMITS.title + 20}
              placeholder="Staging maintenance tonight at 22:00"
              onChange={(e) => set({ title: e.target.value })}
            />
          </Field>
          <Field
            label="Details (optional)"
            error={shown.body}
            count={[draft.body.trim().length, ANNOUNCEMENT_LIMITS.body]}
          >
            <textarea
              className={cn('textarea block min-h-24 w-full', shown.body && 'textarea-error')}
              value={draft.body}
              onChange={(e) => set({ body: e.target.value })}
            />
          </Field>
          <Field label="Link (optional)" error={shown.link}>
            <input
              className={cn('input w-full', shown.link && 'input-error')}
              value={draft.link}
              type="url"
              placeholder="https://"
              onChange={(e) => set({ link: e.target.value })}
            />
          </Field>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-sm font-medium">How urgent</legend>
            <div className="join">
              {(['INFO', 'WARNING'] as const).map((severity) => (
                <button
                  key={severity}
                  type="button"
                  aria-pressed={draft.severity === severity}
                  className={cn(
                    'btn join-item btn-sm',
                    draft.severity === severity && 'btn-active',
                  )}
                  onClick={() => set({ severity })}
                >
                  {severity === 'INFO' ? 'Info' : 'Warning'}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">Send to</legend>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                className="radio radio-sm"
                checked={draft.target === 'ALL'}
                onChange={() => set({ target: 'ALL' })}
              />
              All organizations{allCount ? ` (${allCount} active)` : ''}
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                className="radio radio-sm"
                checked={draft.target !== 'ALL'}
                onChange={() => set({ target: picked })}
              />
              Pick organizations
            </label>
            {draft.target !== 'ALL' && (
              <div className="rounded-box border border-base-300">
                <label className="input input-sm m-2 flex w-auto items-center gap-2">
                  <MagnifyingGlass size={14} aria-hidden />
                  <input
                    className="grow"
                    placeholder="Find an organization"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <ul className="max-h-48 overflow-y-auto border-t border-base-300 py-1">
                  {organizations.isPending ? (
                    <li className="px-3 py-2 text-sm text-base-content/60">
                      Loading organizations…
                    </li>
                  ) : organizations.isError ? (
                    <li className="px-3 py-2 text-sm text-error">
                      Organizations could not be loaded.
                    </li>
                  ) : matches.length ? (
                    matches.map((o) => (
                      <li key={o.id}>
                        <label className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm hover:bg-base-200">
                          <input
                            type="checkbox"
                            className="checkbox checkbox-sm"
                            checked={picked.includes(o.id)}
                            onChange={() => toggle(o.id)}
                          />
                          <span className="truncate">{o.name}</span>
                        </label>
                      </li>
                    ))
                  ) : (
                    <li className="px-3 py-2 text-sm text-base-content/60">
                      No active organization matches.
                    </li>
                  )}
                </ul>
              </div>
            )}
            {shown.target && <span className="text-xs text-error">{shown.target}</span>}
          </fieldset>

          <section aria-label="Preview">
            <h3 className="mb-1 text-sm font-medium">Preview</h3>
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
        title={`Send to ${allCount || 'all'} organizations?`}
        description="Every member of every active organization gets it. There is no undo."
        confirmLabel="Send to all"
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

function Field({
  label,
  error,
  count,
  children,
}: {
  label: string;
  error?: string;
  /** Characters used and allowed. */
  count?: [number, number];
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="flex items-baseline justify-between text-sm font-medium">
        {label}
        {count && (
          <span
            className={cn(
              'text-xs font-normal',
              count[0] > count[1] ? 'text-error' : 'text-base-content/50',
            )}
          >
            {count[0]}/{count[1]}
          </span>
        )}
      </span>
      {children}
      {error && <span className="text-xs text-error">{error}</span>}
    </label>
  );
}
