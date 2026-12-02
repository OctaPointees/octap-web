import { useState } from 'react';
import { Info } from 'phosphor-react';
import { Button, Modal } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { SlugHintLine } from '@/app/organization/components/SlugHintLine';
import { useSlugCheck } from '@/app/organization/hooks/useSlugCheck';
import {
  normalizeSlug,
  slugBlocksContinue,
  slugHint,
  SLUG_MAX_LENGTH,
} from '@/app/organization/slug';
import { useRequestSlugChange } from '../hooks/useSlugChange';

const REASON_MAX = 1000;

/**
 * An Owner asks for a new slug (OCT-404). OctaP reviews it as an `UPDATE_SLUG` change request; once
 * approved, the old slug keeps redirecting to the new one for 90 days (OCT-367).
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
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const slug = normalizeSlug(value);
  const { check, failed, rateLimited } = useSlugCheck(open ? slug : '', '');
  const hint = slugHint(slug, check, { failed, rateLimited, current: currentSlug });
  const send = useRequestSlugChange(organizationId);
  const reasonMissing = !reason.trim();

  const close = () => {
    setValue('');
    setReason('');
    setTried(false);
    onClose();
  };
  const submit = () => {
    setTried(true);
    if (!slug || slugBlocksContinue(hint) || reasonMissing) return;
    send.mutate({ slug, reason: reason.trim() }, { onSuccess: close });
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && close()}
      title="Change slug"
      description={`Now: ${currentSlug}`}
      size="sm"
      footer={
        <>
          <Button className="btn-ghost" onClick={close}>
            Cancel
          </Button>
          <Button
            className="btn-primary"
            loading={send.isPending}
            disabled={!slug || slugBlocksContinue(hint)}
            onClick={submit}
          >
            Send for review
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
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && submit()}
          />
          <SlugHintLine id="slug-change-hint" hint={hint} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Reason
          <textarea
            className={cn(
              'textarea block min-h-20 w-full font-normal',
              tried && reasonMissing && 'textarea-error',
            )}
            maxLength={REASON_MAX}
            placeholder="Why the organization needs a new address"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          {tried && reasonMissing && (
            <span className="text-xs font-normal text-error">
              Add a reason so OctaP can review the change.
            </span>
          )}
        </label>
        <p className="flex items-start gap-2 text-sm opacity-70">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
          OctaP reviews the change. Once approved, links with the old slug keep working for 90 days,
          then it can be taken by others.
        </p>
      </div>
    </Modal>
  );
}
