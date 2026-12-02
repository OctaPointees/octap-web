import { useState } from 'react';
import { Info } from 'phosphor-react';
import { useNavigate } from 'react-router';
import { unwrap } from '@octap/shared/authentication';
import { Button, Modal } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { SlugHintLine } from '@/app/organization/components/SlugHintLine';
import { useOrganizationAction } from '@/app/organization/hooks/useOrganizationAction';
import { useSlugCheck } from '@/app/organization/hooks/useSlugCheck';
import {
  normalizeSlug,
  slugBlocksContinue,
  slugHint,
  SLUG_CHANGES_PER_WINDOW,
  SLUG_CHANGE_WINDOW_DAYS,
  SLUG_MAX_LENGTH,
  SLUG_REDIRECT_DAYS,
} from '@/app/organization/slug';
import { organizationPath } from '@/app/organization/utils';

/**
 * An Owner changes the slug (OCT-404), applied at once with no review (OCT-367). The console's
 * addresses carry the slug, so afterwards the page moves to the new one. The old slug keeps
 * redirecting for 90 days.
 */
export function SlugChangeDialog({
  open,
  onClose,
  organizationId,
  currentSlug,
}: {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  currentSlug: string;
}) {
  const [value, setValue] = useState('');
  const slug = normalizeSlug(value);
  const { check, failed, rateLimited } = useSlugCheck(open ? slug : '', '');
  const hint = slugHint(slug, check, { failed, rateLimited, current: currentSlug });
  const { run, busy } = useOrganizationAction();
  const navigate = useNavigate();
  const blocked = !slug || slugBlocksContinue(hint);

  const close = () => {
    setValue('');
    onClose();
  };
  const submit = () => {
    if (blocked || busy) return;
    run(
      async (api) => {
        await unwrap(api.console.changeSlug({ organizationId, body: { slug } }));
      },
      `Slug changed to ${slug}`,
      // `run` has read the identity again, so the new slug is known: move this page to it.
      () => {
        close();
        navigate(organizationPath(slug, 'settings'), { replace: true });
      },
    );
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && !busy && close()}
      title="Change slug"
      description={`Now: ${currentSlug}`}
      size="sm"
      footer={
        <>
          <Button className="btn-ghost" disabled={busy} onClick={close}>
            Cancel
          </Button>
          <Button className="btn-primary" loading={busy} disabled={blocked} onClick={submit}>
            Change slug
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          New slug
          <input
            className={cn(
              'input w-full font-normal',
              hint.tone === 'error' && 'input-error',
              hint.tone === 'ok' && 'input-success',
            )}
            autoFocus
            autoComplete="off"
            spellCheck={false}
            maxLength={SLUG_MAX_LENGTH + 10}
            placeholder="your-business"
            aria-describedby="slug-change-hint"
            aria-invalid={hint.tone === 'error' || undefined}
            value={value}
            disabled={busy}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && submit()}
          />
          <SlugHintLine id="slug-change-hint" hint={hint} />
        </label>
        <p className="flex items-start gap-2 text-sm opacity-70">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            The change applies at once. Links with <code className="font-mono">{currentSlug}</code>{' '}
            keep working for {SLUG_REDIRECT_DAYS} days. The slug can change{' '}
            {SLUG_CHANGES_PER_WINDOW} times in {SLUG_CHANGE_WINDOW_DAYS} days.
          </span>
        </p>
      </div>
    </Modal>
  );
}
