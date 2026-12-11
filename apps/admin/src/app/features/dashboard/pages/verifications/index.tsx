import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { consoleCredentials, unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import type { PlatformVerification } from '@octap/internal-sdk';
import { useVerificationQueue, verificationKeys } from './hooks';

const OUTCOME: Record<string, string> = {
  PASSED: 'badge-success',
  REVIEW: 'badge-warning',
  FAILED: 'badge-error',
};

const PHOTO_LABEL = (name: string) =>
  name === 'front'
    ? 'CCCD front'
    : name === 'back'
      ? 'CCCD back'
      : `Camera ${Number(name.replace('frame-', '')) + 1}`;

const score = (value: number | null) => (value === null ? '–' : value.toFixed(2));

/**
 * `/verifications`: identity checks OctaP must decide by hand. Each shows what the eKYC service
 * read from the CCCD, its scores and reasons, and the photos (every photo opened is audited).
 * Approving verifies the organization and approves its pending request; rejecting a pending
 * request rejects it too. The photos are deleted with the decision.
 */
export function VerificationsPage() {
  const queue = useVerificationQueue();
  const [openedId, setOpenedId] = useState<string | null>(null);
  const items = queue.data ?? [];
  const opened = items.find((item) => item.organizationId === openedId) ?? items[0];

  if (queue.isPending) return <p className="p-6 text-sm opacity-70">Loading identity checks…</p>;
  if (queue.isError)
    return (
      <div role="alert" className="alert alert-error m-6">
        {queue.error instanceof Error
          ? queue.error.message
          : 'Identity checks could not be loaded.'}
      </div>
    );
  if (items.length === 0)
    return (
      <p className="m-6 rounded-box border border-dashed border-base-300 p-8 text-center text-sm opacity-70">
        No identity checks are waiting.
      </p>
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <ul aria-label="Identity checks" className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.organizationId}>
            <button
              type="button"
              aria-current={item === opened || undefined}
              onClick={() => setOpenedId(item.organizationId)}
              className="w-full rounded-box border border-base-300 p-3 text-left hover:bg-base-200 aria-current:border-primary"
            >
              <span className="block truncate font-medium">{item.organizationName}</span>
              <span className="block truncate text-xs opacity-65">
                {item.applicantName} ·{' '}
                {formatDistanceToNow(new Date(item.attempt.createdAt), { addSuffix: true })}
              </span>
              <span className={`badge badge-soft badge-xs mt-1 ${OUTCOME[item.attempt.outcome]}`}>
                {item.attempt.outcome === 'FAILED' ? 'Out of tries' : 'Unclear'}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {opened && <Review key={opened.organizationId} item={opened} />}
    </div>
  );
}

function Review({ item }: { item: PlatformVerification }) {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const decide = useMutation({
    mutationFn: (approve: boolean) =>
      unwrap(
        approve
          ? api.platform.approveVerifications({
              organizationId: item.organizationId,
              body: { reason },
            })
          : api.platform.rejectVerifications({
              organizationId: item.organizationId,
              body: { reason },
            }),
      ),
    onSuccess: (result) => {
      notify.success(
        result.verificationStatus === 'VERIFIED' ? 'Identity approved' : 'Identity rejected',
      );
      setReason('');
      void queryClient.invalidateQueries({ queryKey: verificationKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
    onError: (cause) => notify.error(cause, 'The decision could not be saved'),
  });
  const card = item.attempt.idCard;
  const expected =
    item.organizationType === 'COMPANY'
      ? `${item.legalName ?? '–'} (tax ID ${item.taxId ?? '–'}), represented by ${item.representativeName ?? '–'}`
      : (item.representativeName ?? '–');

  return (
    <article className="grid gap-5">
      <header>
        <h2 className="text-lg font-semibold">{item.organizationName}</h2>
        <p className="text-sm opacity-70">
          {item.organizationSlug} ·{' '}
          {item.organizationStatus === 'PENDING_APPROVAL'
            ? 'Request pending'
            : 'Active organization'}{' '}
          · applied by {item.applicantName} ({item.applicantEmail}) · {item.attempts}{' '}
          {item.attempts === 1 ? 'try' : 'tries'}
        </p>
      </header>

      <dl className="grid gap-x-6 gap-y-2 rounded-box border border-base-300 p-4 text-sm sm:grid-cols-[12rem_1fr]">
        <dt className="opacity-65">Registered as</dt>
        <dd>{expected}</dd>
        <dt className="opacity-65">CCCD on file</dt>
        <dd>{item.nationalIdLast4 ? `••••••••${item.nationalIdLast4}` : 'None'}</dd>
        <dt className="opacity-65">Read from the CCCD</dt>
        <dd>
          {card
            ? [
                card.fullName ?? 'name unreadable',
                card.nationalIdLast4 ? `••••••••${card.nationalIdLast4}` : 'number unreadable',
                card.dateOfBirth && `born ${card.dateOfBirth}`,
                card.expiryDate && `expires ${card.expiryDate}`,
              ]
                .filter(Boolean)
                .join(' · ')
            : 'Nothing could be read'}
          {card && card.conflicts.length > 0 && (
            <span className="block text-warning">Disagrees on: {card.conflicts.join(', ')}</span>
          )}
        </dd>
        <dt className="opacity-65">Face match / liveness</dt>
        <dd>
          {score(item.attempt.faceMatchScore)} / {score(item.attempt.liveScore)}
        </dd>
        <dt className="opacity-65">Reasons</dt>
        <dd>{item.attempt.reasons.join(', ') || '–'}</dd>
        <dt className="opacity-65">Actions asked</dt>
        <dd>{item.actions.join(', ') || '–'}</dd>
      </dl>

      {item.photos.length > 0 ? (
        <section aria-label="Photos" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {item.photos.map((name) => (
            <Photo key={name} organizationId={item.organizationId} name={name} />
          ))}
        </section>
      ) : (
        <p className="text-sm opacity-70">The photos were deleted.</p>
      )}
      {item.photosExpireAt && (
        <p className="-mt-3 text-xs opacity-60">
          Photos are deleted{' '}
          {formatDistanceToNow(new Date(item.photosExpireAt), { addSuffix: true })} if no decision
          is made. Every photo you open is recorded in the audit log.
        </p>
      )}

      <section className="grid gap-3 rounded-box border border-base-300 p-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Reason (shown to the applicant)
          <textarea
            className="textarea w-full font-normal"
            rows={2}
            maxLength={1000}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <div className="flex justify-end gap-3">
          <Button
            className="btn-error btn-outline"
            loading={decide.isPending && decide.variables === false}
            disabled={!reason.trim() || decide.isPending}
            onClick={() => decide.mutate(false)}
          >
            Reject
          </Button>
          <Button
            className="btn-primary"
            loading={decide.isPending && decide.variables === true}
            disabled={!reason.trim() || decide.isPending}
            onClick={() => decide.mutate(true)}
          >
            Approve
          </Button>
        </div>
      </section>
    </article>
  );
}

/** One photo, fetched only when the System Admin asks for it: each read is audited. */
function Photo({ organizationId, name }: { organizationId: string; name: string }) {
  const { apiBaseUrl, getAccessToken } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  async function load() {
    setState('loading');
    try {
      const credentials = consoleCredentials(getAccessToken());
      const base = (apiBaseUrl.trim() || window.location.origin).replace(/\/+$/, '');
      const response = await fetch(
        `${base}/v1/platform/verifications/${encodeURIComponent(organizationId)}/photos/${encodeURIComponent(name)}`,
        { cache: 'no-store', credentials: credentials.credentials, headers: credentials.headers },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setUrl(URL.createObjectURL(await response.blob()));
      setState('idle');
    } catch {
      setState('error');
    }
  }

  return (
    <figure className="grid gap-1">
      <div className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-field border border-base-300 bg-base-200/60">
        {url ? (
          <img src={url} alt={PHOTO_LABEL(name)} className="size-full object-contain" />
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={state === 'loading'}
            onClick={() => void load()}
          >
            {state === 'error'
              ? 'Could not load. Retry'
              : state === 'loading'
                ? 'Loading…'
                : 'Show photo'}
          </button>
        )}
      </div>
      <figcaption className="text-xs opacity-65">{PHOTO_LABEL(name)}</figcaption>
    </figure>
  );
}
