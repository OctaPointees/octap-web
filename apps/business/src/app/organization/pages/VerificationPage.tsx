import { useCallback, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ArrowLeft, CheckCircle, Clock, IdentificationCard, WarningCircle } from 'phosphor-react';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { Loader } from '@/components/shared/Loader';
import { LivenessCapture } from '../components/LivenessCapture';
import { onboardingKey, useVerification } from '../hooks/useOnboarding';
import { organizationRequestsKey, useOrganizationRequests } from '../hooks/useOrganizationRequests';
import {
  reasonText,
  submitVerification,
  type OrganizationVerification,
} from '../data/verification';

type Challenge = { token: string; actions: string[]; expiresAt: string };

/**
 * `/verify/:organizationId`: eKYC for an organization request or an organization you own. The
 * person photographs both sides of the CCCD, then does the camera check. Passing approves a pending
 * request at once; an unclear result, or the last failed try, goes to OctaP for review.
 */
export default function VerificationPage() {
  const { organizationId } = useParams();
  const state = useVerification(organizationId);
  const requests = useOrganizationRequests();
  const request = requests.data?.find((item) => item.organizationId === organizationId);

  return (
    <section className="mx-auto w-full max-w-(--size-article) pt-4 pb-8">
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <Link
          to="/onboarding"
          className="inline-flex w-fit items-center gap-1.5 text-sm opacity-70 hover:opacity-100 hover:underline"
        >
          <ArrowLeft size={14} /> Back to onboarding
        </Link>
        <h1 className="text-2xl font-bold">Verify your identity</h1>
        {request && <p className="-mt-3 opacity-70">For {request.name}</p>}

        {state.isPending ? (
          <Loader label="Loading verification" block />
        ) : state.isError ? (
          <div role="alert" className="alert alert-error">
            {state.error instanceof Error ? state.error.message : 'This could not be loaded.'}
          </div>
        ) : (
          <Verification
            organizationId={organizationId!}
            state={state.data}
            company={request?.organizationType === 'COMPANY'}
          />
        )}
      </div>
    </section>
  );
}

function Verification({
  organizationId,
  state,
  company,
}: {
  organizationId: string;
  state: OrganizationVerification;
  company: boolean;
}) {
  const { api, apiBaseUrl, getAccessToken, refresh } = useAuth();
  const queryClient = useQueryClient();
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [nationalId, setNationalId] = useState('');
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    try {
      setChallenge(await unwrap(api.console.verificationChallenge({ organizationId })));
    } catch (cause) {
      notify.error(cause, 'The camera check could not start');
    } finally {
      setBusy(false);
    }
  };

  const send = useCallback(
    async (frames: Blob[]) => {
      if (!challenge || !front || !back) return;
      setChallenge(null);
      setBusy(true);
      try {
        const result = await submitVerification({
          apiBaseUrl,
          token: getAccessToken(),
          organizationId,
          photos: {
            token: challenge.token,
            front,
            back,
            frames,
            ...(nationalId ? { nationalId } : {}),
          },
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: onboardingKey }),
          queryClient.invalidateQueries({ queryKey: organizationRequestsKey }),
        ]);
        // A pass may have made you the Owner of a new organization.
        if (result.verificationStatus === 'VERIFIED') {
          await refresh();
          notify.success('Identity verified');
        }
      } catch (cause) {
        notify.error(cause, 'The verification could not be sent');
      } finally {
        setBusy(false);
      }
    },
    [
      apiBaseUrl,
      back,
      challenge,
      front,
      getAccessToken,
      nationalId,
      organizationId,
      queryClient,
      refresh,
    ],
  );

  if (state.verificationStatus === 'VERIFIED')
    return (
      <Outcome icon={<CheckCircle size={28} className="text-success" />} title="Identity verified">
        <p>
          {state.organizationStatus === 'ACTIVE'
            ? 'Your organization is approved and you are its Owner.'
            : 'Your identity is verified.'}
        </p>
        <Link to="/organizations" className="btn btn-primary btn-sm mt-3 w-fit">
          Go to your organizations
        </Link>
      </Outcome>
    );
  if (state.verificationStatus === 'IN_REVIEW')
    return (
      <Outcome icon={<Clock size={28} className="text-warning" />} title="OctaP is reviewing it">
        <p>
          The automatic check could not decide, so a person at OctaP will look at your photos. You
          will see the decision in your organization requests.
        </p>
        <Reasons reasons={state.latest?.reasons ?? []} />
      </Outcome>
    );
  if (state.verificationStatus === 'REJECTED')
    return (
      <Outcome icon={<WarningCircle size={28} className="text-error" />} title="Not verified">
        <p>OctaP could not verify this identity.</p>
        {state.reviewReason && <p className="mt-2">Reason: {state.reviewReason}</p>}
      </Outcome>
    );

  if (challenge)
    return (
      <LivenessCapture
        actions={challenge.actions}
        onDone={(frames) => void send(frames)}
        onCancel={() => setChallenge(null)}
      />
    );

  const failed = state.latest?.outcome === 'FAILED';
  return (
    <div className="grid gap-5">
      {failed && (
        <div role="alert" className="alert alert-warning items-start">
          <WarningCircle size={20} />
          <div>
            <p className="font-medium">The last try did not pass.</p>
            <Reasons reasons={state.latest?.reasons ?? []} />
          </div>
        </div>
      )}
      <p className="text-sm opacity-70">
        You have {state.attemptsLeft} {state.attemptsLeft === 1 ? 'try' : 'tries'} left. After the
        last one, OctaP reviews your request by hand.
      </p>

      <fieldset disabled={busy} className="grid gap-4 rounded-box border border-base-300 p-5">
        <legend className="flex items-center gap-2 px-1 font-semibold">
          <IdentificationCard size={18} /> 1. Your CCCD
        </legend>
        <p className="text-sm opacity-70">
          Photos of both sides of a chip CCCD, flat, in good light, with all four corners and no
          glare.
          {company && ' Use the legal representative’s CCCD.'}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <PhotoInput label="Front" file={front} onChange={setFront} />
          <PhotoInput label="Back" file={back} onChange={setBack} />
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          CCCD number {company ? '' : '(if you did not enter it when applying)'}
          <input
            className="input w-full max-w-xs font-normal"
            inputMode="numeric"
            pattern="[0-9]{12}"
            maxLength={12}
            autoComplete="off"
            required={company}
            value={nationalId}
            onChange={(event) => setNationalId(event.target.value.replace(/\D/g, ''))}
          />
        </label>
      </fieldset>

      <section className="grid gap-3 rounded-box border border-base-300 p-5">
        <h2 className="font-semibold">2. Camera check</h2>
        <p className="text-sm opacity-70">
          The camera asks you to do a few things, like turning your head or smiling, and takes a
          photo of each. It takes under a minute. Your photos are kept only if OctaP needs to review
          them, encrypted, and deleted after the decision.
        </p>
        <div>
          <Button
            className="btn-primary"
            loading={busy}
            disabled={!front || !back || (company && nationalId.length !== 12)}
            onClick={() => void start()}
          >
            Start camera check
          </Button>
        </div>
      </section>
    </div>
  );
}

function PhotoInput({
  label,
  file,
  onChange,
}: {
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  return (
    <label className="flex flex-col gap-2 text-sm font-medium">
      {label}
      <span className="flex aspect-8/5 items-center justify-center overflow-hidden rounded-field border border-dashed border-base-300 bg-base-200/60">
        {preview ? (
          <img
            src={preview}
            alt={`CCCD ${label.toLowerCase()}`}
            className="size-full object-cover"
          />
        ) : (
          <span className="font-normal opacity-60">Choose or take a photo</span>
        )}
      </span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="file-input file-input-sm w-full font-normal"
        onChange={(event) => {
          const next = event.target.files?.[0] ?? null;
          if (next && next.size > 8 * 1024 * 1024) {
            notify.error(new Error('Use a photo of 8 MB or less'), 'That photo is too large');
            event.target.value = '';
            return;
          }
          if (preview) URL.revokeObjectURL(preview);
          setPreview(next ? URL.createObjectURL(next) : null);
          onChange(next);
        }}
      />
      {file && <span className="truncate text-xs font-normal opacity-60">{file.name}</span>}
    </label>
  );
}

function Reasons({ reasons }: { reasons: string[] }) {
  if (reasons.length === 0) return null;
  return (
    <ul className="mt-1 list-disc pl-5 text-sm">
      {reasons.map((reason) => (
        <li key={reason}>{reasonText(reason)}</li>
      ))}
    </ul>
  );
}

function Outcome({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-4 rounded-box border border-base-300 p-5">
      {icon}
      <div className="min-w-0 flex-1 text-sm">
        <h2 className="mb-1 text-base font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}
