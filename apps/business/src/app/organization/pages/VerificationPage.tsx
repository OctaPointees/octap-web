import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  EnvelopeSimple,
  IdentificationCard,
  WarningCircle,
} from 'phosphor-react';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { Loader } from '@/components/shared/Loader';
import { EmptyState, ErrorState } from '@/components/shared/Display';
import { OctapError } from '@octap/internal-sdk';
import { CertificateStep } from '../components/CertificateStep';
import { ConsentCheck, ConsentList } from '../components/IdentityConsents';
import { useConsents } from '../hooks/useConsents';
import { LivenessCapture } from '../components/LivenessCapture';
import { onboardingKey, useOnboarding, useVerification } from '../hooks/useOnboarding';
import { useOnboardingStep } from '../hooks/useOnboardingStep';
import { organizationRequestsKey, useOrganizationRequests } from '../hooks/useOrganizationRequests';
import {
  downscalePhoto,
  reasonFix,
  reasonText,
  submitVerification,
  type OrganizationVerification,
} from '../data/verification';

type Challenge = { token: string; actions: string[]; expiresAt: string };

/** Core refuses an id it doesn't know, or one that isn't the person's request: nothing to verify. */
const isUnknownOrganization = (error: unknown) =>
  error instanceof OctapError && [400, 403, 404].includes(error.status ?? 0);

/**
 * `/verify/:organizationId`: the eKYC check that makes an organization usable. The person confirms
 * whose CCCD it is, photographs both sides of it, then does the camera check. A household is
 * verified by its owner, and passing approves it at once. A company uploads its business
 * registration certificate first; eKYC checks the card against the legal representative it names,
 * and OctaP confirms the certificate. An unclear result, a card that isn't the representative's, or
 * the last failed try goes to OctaP, and the person can email documents for that review.
 */
export default function VerificationPage() {
  const { organizationId } = useParams();
  const { identity } = useAuth();
  // A Business Developer of an active organization made before eKYC: only its Owner can verify it.
  const membership = identity?.organizations.find((org) => org.organizationId === organizationId);
  const developer = membership?.persona === 'BUSINESS_DEVELOPER';
  const state = useVerification(developer ? undefined : organizationId);
  const requests = useOrganizationRequests();
  useOnboardingStep(organizationId && !developer ? 'VERIFY' : undefined, organizationId);
  const request = requests.data?.find((item) => item.organizationId === organizationId);
  const name = request?.name ?? membership?.name;

  return (
    <section className="mx-auto w-full max-w-(--size-article) pt-4 pb-8">
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <Link
          to="/organizations"
          className="inline-flex w-fit items-center gap-1.5 text-sm opacity-70 hover:opacity-100 hover:underline"
        >
          <ArrowLeft size={14} /> {t('organization.verificationPage.backToOrganizations')}
        </Link>
        <h1 className="text-2xl font-bold">
          {t('organization.verificationPage.verifyTheOrganization')}
        </h1>
        {name && (
          <p className="-mt-3 opacity-70">{t('organization.verificationPage.forName', { name })}</p>
        )}

        {developer ? (
          <Outcome
            icon={<Clock size={28} className="text-warning" />}
            title={t('organization.verificationPage.ownerVerifiesTitle')}
          >
            <p>{t('organization.verificationPage.ownerVerifiesBody')}</p>
          </Outcome>
        ) : state.isPending ? (
          <Loader label={t('organization.verificationPage.loadingVerification')} block />
        ) : isUnknownOrganization(state.error) ? (
          <EmptyState
            icon={WarningCircle}
            title={t('organization.verificationPage.organizationNotFound')}
            description={t('organization.verificationPage.organizationNotFoundHint')}
          />
        ) : state.isError ? (
          <ErrorState error={state.error} onRetry={() => void state.refetch()} />
        ) : (
          <Verification
            organizationId={organizationId!}
            state={state.data}
            representative={request?.representativeName ?? null}
          />
        )}
      </div>
    </section>
  );
}

function Verification({
  organizationId,
  state,
  representative,
}: {
  organizationId: string;
  state: OrganizationVerification;
  representative: string | null;
}) {
  const { api, apiBaseUrl, getAccessToken, refresh } = useAuth();
  const queryClient = useQueryClient();
  const onboarding = useOnboarding();
  const company = state.organizationType === 'COMPANY';
  // A company's CCCD comes from its certificate; a household's is typed when none is on file.
  const askNationalId = !company && !state.nationalIdOnFile;
  const certificate = state.certificate;
  const [replacingCertificate, setReplacingCertificate] = useState(false);
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [nationalId, setNationalId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);
  const saveConsents = useConsents(organizationId);
  const [biometric, setBiometric] = useState(!!state.consents.BIOMETRIC_CHECK);
  // Off unless given before: keeping photos is a choice, never a default.
  const [keepPhotos, setKeepPhotos] = useState(!!state.consents.REVIEW_PHOTOS);

  const start = async () => {
    setBusy(true);
    try {
      if (!state.consents.BIOMETRIC_CHECK || !!state.consents.REVIEW_PHOTOS !== keepPhotos)
        await saveConsents({ BIOMETRIC_CHECK: true, REVIEW_PHOTOS: keepPhotos });
      setChallenge(await unwrap(api.console.verificationChallenge({ organizationId })));
    } catch (cause) {
      notify.error(cause, t('organization.verificationPage.theCameraCheckCouldNotStart'));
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
            ...(askNationalId ? { nationalId } : {}),
          },
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: onboardingKey }),
          queryClient.invalidateQueries({ queryKey: organizationRequestsKey }),
        ]);
        if (result.verificationStatus === 'VERIFIED') {
          // A pass made the organization usable, and you its Owner.
          await refresh();
          notify.success(t('organization.verificationPage.organizationVerified'));
        } else if (result.verificationStatus === 'IN_REVIEW')
          notify.success(t('organization.verificationPage.sentToOctapForReview'));
        else
          notify.error(
            new Error(t('organization.verificationPage.seeWhyBelow')),
            t('organization.verificationPage.thatTryDidNotPass'),
          );
      } catch (cause) {
        notify.error(cause, t('organization.verificationPage.theVerificationCouldNotBeSent'));
      } finally {
        setBusy(false);
      }
    },
    [
      apiBaseUrl,
      askNationalId,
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

  const certificateSent = async (result: OrganizationVerification) => {
    setReplacingCertificate(false);
    await queryClient.invalidateQueries({ queryKey: onboardingKey });
    notify.success(
      result.verificationStatus === 'IN_REVIEW'
        ? t('organization.certificateStep.sentToOctap')
        : t('organization.certificateStep.nowTheCameraCheck'),
    );
  };

  // Verified for another organization already: this one needs no new check.
  const verifyWithIdentity = async () => {
    setBusy(true);
    try {
      const result = await unwrap(api.console.verifyWithIdentity({ organizationId }));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: onboardingKey }),
        queryClient.invalidateQueries({ queryKey: organizationRequestsKey }),
      ]);
      await refresh();
      notify.success(
        result.verificationStatus === 'IN_REVIEW'
          ? t('organization.certificateStep.sentToOctap')
          : t('organization.verificationPage.organizationVerified'),
      );
    } catch (cause) {
      notify.error(cause, t('organization.verificationPage.thatDidNotWork'));
    } finally {
      setBusy(false);
    }
  };

  const reasons = state.latest?.reasons ?? [];
  if (state.verificationStatus === 'VERIFIED')
    return (
      <Outcome
        icon={<CheckCircle size={28} className="text-success" />}
        title={t('organization.verificationPage.organizationVerified')}
      >
        <p>{t('organization.verificationPage.yourOrganizationIsReady')}</p>
        <Link to="/organizations" className="btn btn-primary btn-sm mt-3 w-fit">
          {t('organization.verificationPage.goToYourOrganizations')}
        </Link>
      </Outcome>
    );
  if (state.verificationStatus === 'IN_REVIEW')
    return (
      <Outcome
        icon={<Clock size={28} className="text-warning" />}
        title={t('organization.verificationPage.octapIsReviewingIt')}
      >
        <p>
          {reasons.includes('not_legal_representative')
            ? t('organization.verificationPage.notTheLegalRepresentative')
            : company && certificate
              ? t('organization.certificateStep.octapIsCheckingTheCertificate')
              : t('organization.verificationPage.theAutomaticCheckCouldNotDecide')}
        </p>
        <Reasons reasons={reasons} />
        <EmailDocuments email={state.reviewEmail} organizationId={organizationId} />
        <div className="mt-4">
          <ConsentList organizationId={organizationId} state={state} />
        </div>
      </Outcome>
    );
  if (state.verificationStatus === 'REJECTED')
    return (
      <Outcome
        icon={<WarningCircle size={28} className="text-error" />}
        title={t('organization.verificationPage.notVerified')}
      >
        <p>{t('organization.verificationPage.octapCouldNotVerifyThis')}</p>
        {state.reviewReason && (
          <p className="mt-2">
            {t('organization.verificationPage.reason', { reason: state.reviewReason })}
          </p>
        )}
        <EmailDocuments email={state.reviewEmail} organizationId={organizationId} />
      </Outcome>
    );

  // A company starts with its certificate: it names the legal representative eKYC checks.
  if (company && (!certificate || replacingCertificate))
    return (
      <div className="grid gap-5">
        <div role="status" className="alert alert-warning items-start">
          <WarningCircle size={20} />
          <p>{t('organization.verificationPage.notVerifiedYetVerifyToUse')}</p>
        </div>
        <CertificateStep
          organizationId={organizationId}
          representative={
            onboarding.data?.verifiedIdentity?.fullName ?? certificate?.representativeName ?? null
          }
          onDone={(result) => void certificateSent(result)}
          onCancel={certificate ? () => setReplacingCertificate(false) : undefined}
        />
      </div>
    );

  if (state.verifiedIdentity)
    return (
      <div className="grid gap-5">
        <div role="status" className="alert alert-warning items-start">
          <WarningCircle size={20} />
          <p>{t('organization.verificationPage.notVerifiedYetVerifyToUse')}</p>
        </div>
        <Outcome
          icon={<IdentificationCard size={28} className="text-success" />}
          title={t('organization.verificationPage.yourIdentityIsVerified')}
        >
          <p>
            {t('organization.verificationPage.verifiedAs', {
              name: state.verifiedIdentity.fullName ?? '',
              last4: state.verifiedIdentity.nationalIdLast4,
            })}
          </p>
          <p className="mt-1 opacity-70">
            {company
              ? t('organization.verificationPage.youBecomeTheLegalRepresentative')
              : t('organization.verificationPage.noNewCheckNeeded')}
          </p>
          <Button
            className="btn-primary btn-sm mt-3 w-fit"
            loading={busy}
            onClick={() => void verifyWithIdentity()}
          >
            {t('organization.verificationPage.verifyWithMyIdentity')}
          </Button>
        </Outcome>
      </div>
    );

  if (challenge)
    return (
      <LivenessCapture
        // A fresh challenge starts the camera step over.
        key={challenge.token}
        actions={challenge.actions}
        onDone={(frames) => void send(frames)}
        onCancel={() => setChallenge(null)}
        onRetry={() => void start()}
      />
    );

  const failed = state.latest?.outcome === 'FAILED';
  const detailsReady = (!askNationalId || nationalId.length === 12) && confirmed;
  return (
    <div className="grid gap-5">
      <div role="status" className="alert alert-warning items-start">
        <WarningCircle size={20} />
        <p>{t('organization.verificationPage.notVerifiedYetVerifyToUse')}</p>
      </div>
      {failed && (
        <div role="alert" className="alert alert-error items-start">
          <WarningCircle size={20} />
          <div>
            <p className="font-medium">{t('organization.verificationPage.theLastTryDidNotPass')}</p>
            <Reasons reasons={reasons} />
            <EmailDocuments email={state.reviewEmail} organizationId={organizationId} compact />
          </div>
        </div>
      )}
      <p className="text-sm opacity-70">
        {t('organization.verificationPage.triesLeft', { count: state.attemptsLeft })}
      </p>

      {certificate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-box bg-base-200 p-4 text-sm">
          <p>
            {t('organization.certificateStep.sent', {
              name: certificate.representativeName,
              last4: certificate.nationalIdLast4,
            })}
          </p>
          <Button
            className="btn-ghost btn-sm"
            disabled={busy}
            onClick={() => setReplacingCertificate(true)}
          >
            {t('organization.certificateStep.sendAnother')}
          </Button>
        </div>
      )}
      <fieldset disabled={busy} className="grid gap-4 rounded-box border border-base-300 p-5">
        <legend className="px-1 font-semibold">
          {t('organization.verificationPage.step1PersonalInformation')}
        </legend>
        <p className="text-sm opacity-80">
          {company
            ? t('organization.verificationPage.companyIsVerifiedByItsRepresentative', {
                name:
                  certificate?.representativeName ??
                  representative ??
                  t('organization.verificationPage.theLegalRepresentative'),
              })
            : t('organization.verificationPage.householdIsVerifiedByItsOwner')}
        </p>
        {askNationalId && (
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t('organization.verificationPage.yourCccdNumber')}
            <input
              className="input w-full max-w-xs font-normal"
              inputMode="numeric"
              pattern="[0-9]{12}"
              maxLength={12}
              autoComplete="off"
              required
              value={nationalId}
              onChange={(event) => setNationalId(event.target.value.replace(/\D/g, ''))}
            />
          </label>
        )}
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="checkbox checkbox-sm mt-0.5"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          <span>
            {company
              ? t('organization.verificationPage.iAmTheLegalRepresentative')
              : t('organization.verificationPage.iAmTheOwner')}
          </span>
        </label>
      </fieldset>

      <fieldset disabled={busy} className="grid gap-4 rounded-box border border-base-300 p-5">
        <legend className="flex items-center gap-2 px-1 font-semibold">
          <IdentificationCard size={18} /> {t('organization.verificationPage.step2YourCccd')}
        </legend>
        <p className="text-sm opacity-70">{t('organization.verificationPage.photosOfBothSides')}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <PhotoInput
            label={t('organization.verificationPage.front')}
            file={front}
            onChange={setFront}
          />
          <PhotoInput
            label={t('organization.verificationPage.back')}
            file={back}
            onChange={setBack}
          />
        </div>
      </fieldset>

      <section className="grid gap-3 rounded-box border border-base-300 p-5">
        <h2 className="font-semibold">{t('organization.verificationPage.step3CameraCheck')}</h2>
        <p className="text-sm opacity-70">{t('organization.verificationPage.theCameraAsksYou')}</p>
        <ConsentCheck purpose="BIOMETRIC_CHECK" checked={biometric} onChange={setBiometric} />
        <ConsentCheck purpose="REVIEW_PHOTOS" checked={keepPhotos} onChange={setKeepPhotos} />
        <div>
          <Button
            className="btn-primary"
            loading={busy}
            disabled={!front || !back || !detailsReady || !biometric}
            onClick={() => void start()}
          >
            {t('organization.verificationPage.startCameraCheck')}
          </Button>
        </div>
      </section>
      <ConsentList organizationId={organizationId} state={state} />
    </div>
  );
}

/**
 * When the automatic check can't verify the organization: email documents (business registration,
 * the CCCD, an authorization letter) for OctaP to review by hand. Shown only when Core has the address.
 */
function EmailDocuments({
  email,
  organizationId,
  compact = false,
}: {
  email: string | null;
  organizationId: string;
  compact?: boolean;
}) {
  if (!email) return null;
  const subject = encodeURIComponent(
    t('organization.verificationPage.emailSubject', { id: organizationId }),
  );
  return (
    <div className={compact ? 'mt-2 text-sm' : 'mt-3 rounded-box bg-base-200 p-3 text-sm'}>
      <p>{t('organization.verificationPage.emailYourDocuments')}</p>
      <a
        href={`mailto:${email}?subject=${subject}`}
        className="link mt-1 inline-flex items-center gap-1.5"
      >
        <EnvelopeSimple size={16} /> {email}
      </a>
      <p className="mt-1 text-xs opacity-70">
        {t('organization.verificationPage.includeTheOrganizationId', { id: organizationId })}
      </p>
    </div>
  );
}

export function PhotoInput({
  label,
  file,
  onChange,
}: {
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  // The preview goes when it is replaced and when the page closes.
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  return (
    <label className="flex flex-col gap-2 text-sm font-medium">
      {label}
      <span className="flex aspect-8/5 items-center justify-center overflow-hidden rounded-field border border-dashed border-base-300 bg-base-200/60">
        {preview ? (
          <img
            src={preview}
            alt={t('organization.verificationPage.cccdSide', { side: label })}
            className="size-full object-cover"
          />
        ) : (
          <span className="font-normal opacity-60">
            {t('organization.verificationPage.chooseOrTakeAPhoto')}
          </span>
        )}
      </span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="file-input file-input-sm w-full font-normal"
        disabled={preparing}
        onChange={async (event) => {
          const input = event.target;
          const chosen = input.files?.[0] ?? null;
          if (!chosen) {
            setPreview(null);
            onChange(null);
            return;
          }
          setPreparing(true);
          try {
            // A phone photo is shrunk to what eKYC reads, so it fits the 8 MB and 40 MP limits.
            const next = await downscalePhoto(chosen);
            if (next.size > 8 * 1024 * 1024) {
              notify.error(
                new Error(t('organization.verificationPage.useAPhotoOf8MbOrLess')),
                t('organization.verificationPage.thatPhotoIsTooLarge'),
              );
              input.value = '';
              return;
            }
            setPreview(URL.createObjectURL(next));
            onChange(next);
          } catch (cause) {
            notify.error(cause, t('organization.verificationPage.thePhotoCouldNotBeRead'));
            input.value = '';
          } finally {
            setPreparing(false);
          }
        }}
      />
      {file && <span className="truncate text-xs font-normal opacity-60">{file.name}</span>}
    </label>
  );
}

export function Reasons({ reasons }: { reasons: string[] }) {
  if (reasons.length === 0) return null;
  return (
    <ul className="mt-1 list-disc pl-5 text-sm">
      {reasons.map((reason) => {
        const fix = reasonFix(reason);
        return (
          <li key={reason}>
            {reasonText(reason)}
            {fix && <span className="block text-xs opacity-70">{fix}</span>}
          </li>
        );
      })}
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
