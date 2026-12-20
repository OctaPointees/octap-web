import { useCallback, useState, type ReactNode } from 'react';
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
import { BeforeVerification } from '../components/BeforeVerification';
import { AuthorizedPerson } from '../components/AuthorizedPerson';
import { CertificateStep } from '../components/CertificateStep';
import { UnverifiedOrganization } from '../context/UnverifiedOrganization';
import { ConsentCheck, ConsentList } from '../components/IdentityConsents';
import { useConsents } from '../hooks/useConsents';
import { LivenessCapture } from '../components/LivenessCapture';
import { PhotoInput } from '../components/PhotoInput';
import { CardCheckAlert } from '../components/CardCheckAlert';
import { onboardingKey, useVerification } from '../hooks/useOnboarding';
import { useOnboardingStep } from '../hooks/useOnboardingStep';
import { organizationRequestsKey, useOrganizationRequests } from '../hooks/useOrganizationRequests';
import {
  checkCardPhotos,
  organizationCardCheckPath,
  reasonFix,
  reasonText,
  submitVerification,
  type CardCheck,
  type OrganizationVerification,
} from '../data/verification';

type Challenge = { token: string; actions: string[]; expiresAt: string };

/** Core refuses an id it doesn't know, or one that isn't the person's request: nothing to verify. */
const isUnknownOrganization = (error: unknown) =>
  error instanceof OctapError && [400, 403, 404].includes(error.status ?? 0);

/**
 * `/verify/:organizationId`: the check that makes an organization usable. The person confirms whose
 * CCCD it is, photographs both sides of it, then does the camera check (eKYC). A household is
 * verified by its owner, and passing approves it at once. A company is verified in two steps: eKYC
 * proves the person with their own CCCD, then its business registration certificate, read
 * automatically, must name them as a legal representative; a match verifies it at once. Every failed
 * try counts; with none left, the person emails their papers with the organization's ID and a System
 * Admin decides by hand. Someone a legal representative authorized uploads the papers here instead
 * (the letter, the representative's CCCD), for a System Admin to check by hand; it uses no try.
 */
export default function VerificationPage() {
  const { organizationId } = useParams();
  const { identity } = useAuth();
  // A Business Developer of an active organization made before eKYC: only its Owner can verify it.
  const membership = identity?.organizations.find((org) => org.organizationId === organizationId);
  const developer = membership?.persona === 'BUSINESS_DEVELOPER';
  // An Owner of an organization Core blocks can still change its founder and close it.
  const blocked = !!membership?.verificationRequired && !developer;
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
          <Verification organizationId={organizationId!} state={state.data} />
        )}
        {blocked && (
          <UnverifiedOrganization organizationId={organizationId!}>
            <BeforeVerification organizationId={organizationId!} />
          </UnverifiedOrganization>
        )}
      </div>
    </section>
  );
}

function Verification({
  organizationId,
  state,
}: {
  organizationId: string;
  state: OrganizationVerification;
}) {
  const { api, apiBaseUrl, getAccessToken, refresh } = useAuth();
  const queryClient = useQueryClient();
  const company = state.organizationType === 'COMPANY';
  const certificate = state.certificate;
  // A company's eKYC proves the person with their own CCCD; a household's is typed when none is on file.
  const askNationalId = company || !state.nationalIdOnFile;
  // Someone the legal representative authorized: they upload the papers for a System Admin. Papers
  // sent back open on the form again, with the reason.
  const [authorizedView, setAuthorizedView] = useState(state.authorization?.status === 'REJECTED');
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [nationalId, setNationalId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);
  // The card check of the photos as they are now; a new photo clears it.
  const [cardCheck, setCardCheck] = useState<CardCheck | null>(null);
  const saveConsents = useConsents(organizationId);
  const [biometric, setBiometric] = useState(!!state.consents.BIOMETRIC_CHECK);

  const reload = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: onboardingKey }),
        queryClient.invalidateQueries({ queryKey: organizationRequestsKey }),
      ]),
    [queryClient],
  );

  /**
   * Starts the camera check. The CCCD photos are checked alone first, so photos that would send the
   * attempt to review are taken again before a try is used; `anyway` goes on past what it found. A
   * check that can't run (Core busy, the hourly limit) doesn't hold the person up.
   */
  const start = async (anyway = false) => {
    setBusy(true);
    try {
      if (!state.consents.BIOMETRIC_CHECK) await saveConsents({ BIOMETRIC_CHECK: true });
      if (!anyway && front && back) {
        const check = await checkCardPhotos({
          apiBaseUrl,
          token: getAccessToken(),
          path: organizationCardCheckPath(organizationId),
          front,
          back,
        }).catch(() => null);
        setCardCheck(check);
        if (check && !check.readable) return;
      }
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
        await reload();
        if (result.verificationStatus === 'VERIFIED') {
          // A pass made the organization usable, and you its Owner.
          await refresh();
          notify.success(t('organization.verificationPage.organizationVerified'));
        } else if (result.latest?.outcome === 'PASSED')
          // A company: the person is proven, and the certificate is next.
          notify.success(t('organization.verificationPage.identityVerifiedNowCertificate'));
        else if (result.verificationStatus === 'IN_REVIEW')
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
      refresh,
      reload,
    ],
  );

  const certificateChecked = async (result: OrganizationVerification) => {
    await reload();
    if (result.verificationStatus === 'VERIFIED') {
      await refresh();
      notify.success(t('organization.verificationPage.organizationVerified'));
    } else if (result.verificationStatus === 'IN_REVIEW')
      // It names the person but gives no CCCD to compare (an old CMND): a System Admin checks it.
      notify.success(t('organization.verificationPage.sentToOctapForReview'));
    else
      notify.error(
        new Error(t('organization.verificationPage.seeWhyBelow')),
        t('organization.certificateStep.didNotVerify'),
      );
  };

  const papersSent = async (result: OrganizationVerification) => {
    await reload();
    setAuthorizedView(false);
    if (result.verificationStatus === 'IN_REVIEW')
      notify.success(t('organization.authorizedPerson.sentForReview'));
  };

  // A household of a person verified already: it needs no new check.
  const verifyWithIdentity = async () => {
    setBusy(true);
    try {
      await unwrap(api.console.verifyWithIdentity({ organizationId }));
      await reload();
      await refresh();
      notify.success(t('organization.verificationPage.organizationVerified'));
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
  // An authorized person's papers, waiting for a System Admin.
  if (state.verificationStatus === 'IN_REVIEW' && state.authorization?.status === 'PENDING')
    return (
      <Outcome
        icon={<Clock size={28} className="text-warning" />}
        title={t('organization.verificationPage.octapIsReviewingIt')}
      >
        <p>{t('organization.authorizedPerson.octapIsCheckingThePapers')}</p>
        <p className="mt-2 opacity-70">
          {t('organization.authorizedPerson.sentFor', {
            name: state.authorization.representativeName,
            last4: state.authorization.representativeNationalIdLast4,
          })}
        </p>
        <div className="mt-4">
          <ConsentList organizationId={organizationId} state={state} />
        </div>
      </Outcome>
    );
  // Otherwise, a certificate that gives no CCCD to compare, a check sent before reviews ended, or one
  // whose tax ID or CCCD clashes.
  if (state.verificationStatus === 'IN_REVIEW')
    return (
      <Outcome
        icon={<Clock size={28} className="text-warning" />}
        title={t('organization.verificationPage.octapIsReviewingIt')}
      >
        <p>
          {company && certificate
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

  if (company && authorizedView)
    return (
      <AuthorizedPerson
        organizationId={organizationId}
        state={state}
        onSent={(result) => void papersSent(result)}
        onBack={() => setAuthorizedView(false)}
      />
    );

  const failed = state.latest?.outcome === 'FAILED';
  const lastTry = failed && (
    <div role="alert" className="alert alert-error items-start">
      <WarningCircle size={20} />
      <div>
        <p className="font-medium">{t('organization.verificationPage.theLastTryDidNotPass')}</p>
        <Reasons reasons={reasons} />
        {company && reasons.includes('not_legal_representative') && (
          <Button className="btn-sm mt-2" onClick={() => setAuthorizedView(true)}>
            {t('organization.certificateStep.notTheRepresentative')}
          </Button>
        )}
      </div>
    </div>
  );

  // No tries left: OctaP decides by hand, from the documents the person emails.
  if (state.attemptsLeft === 0)
    return (
      <div className="grid gap-5">
        {lastTry}
        <Outcome
          icon={<EnvelopeSimple size={28} className="text-warning" />}
          title={t('organization.verificationPage.noTriesLeft')}
        >
          <p>{t('organization.verificationPage.noTriesLeftBody')}</p>
          <EmailDocuments email={state.reviewEmail} organizationId={organizationId} />
          {/* Papers from an authorized person use no try. */}
          {company && state.verifiedIdentity && (
            <Button className="btn-sm mt-3" onClick={() => setAuthorizedView(true)}>
              {t('organization.certificateStep.notTheRepresentative')}
            </Button>
          )}
        </Outcome>
        <ConsentList organizationId={organizationId} state={state} />
      </div>
    );

  const triesLeft = (
    <p className="text-sm opacity-70">
      {t('organization.verificationPage.triesLeft', { count: state.attemptsLeft })}
    </p>
  );
  const notVerifiedYet = (
    <div role="status" className="alert alert-warning items-start">
      <WarningCircle size={20} />
      <p>{t('organization.verificationPage.notVerifiedYetVerifyToUse')}</p>
    </div>
  );

  // A company, once the person is proven: its certificate must name them.
  if (company && state.verifiedIdentity)
    return (
      <div className="grid gap-5">
        {notVerifiedYet}
        {lastTry}
        {triesLeft}
        <div className="flex items-start gap-3 rounded-box bg-base-200 p-4 text-sm">
          <IdentificationCard size={20} className="shrink-0 text-success" />
          <p>
            {t('organization.verificationPage.step1Done', {
              name: state.verifiedIdentity.fullName ?? '',
              last4: state.verifiedIdentity.nationalIdLast4,
            })}
          </p>
        </div>
        <CertificateStep
          organizationId={organizationId}
          name={state.verifiedIdentity.fullName}
          sentBack={certificate?.status === 'REJECTED' ? certificate.reason : null}
          onDone={(result) => void certificateChecked(result)}
          onAuthorized={() => setAuthorizedView(true)}
        />
        <ConsentList organizationId={organizationId} state={state} />
      </div>
    );

  if (state.verifiedIdentity)
    return (
      <div className="grid gap-5">
        {notVerifiedYet}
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
          <p className="mt-1 opacity-70">{t('organization.verificationPage.noNewCheckNeeded')}</p>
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
        onRetry={() => void start(true)}
      />
    );

  const detailsReady = (!askNationalId || nationalId.length === 12) && confirmed;
  return (
    <div className="grid gap-5">
      {notVerifiedYet}
      {lastTry}
      {triesLeft}
      {company && (
        <p className="text-sm opacity-80">{t('organization.verificationPage.companyTwoSteps')}</p>
      )}
      <fieldset disabled={busy} className="grid gap-4 rounded-box border border-base-300 p-5">
        <legend className="px-1 font-semibold">
          {t('organization.verificationPage.step1PersonalInformation')}
        </legend>
        <p className="text-sm opacity-80">
          {company
            ? t('organization.verificationPage.companyStartsWithYou')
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
              ? t('organization.verificationPage.theCccdIsMine')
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
            onChange={(file) => {
              setFront(file);
              setCardCheck(null);
            }}
          />
          <PhotoInput
            label={t('organization.verificationPage.back')}
            file={back}
            onChange={(file) => {
              setBack(file);
              setCardCheck(null);
            }}
          />
        </div>
        {cardCheck && !cardCheck.readable && (
          <CardCheckAlert check={cardCheck} busy={busy} onContinue={() => void start(true)} />
        )}
      </fieldset>

      <section className="grid gap-3 rounded-box border border-base-300 p-5">
        <h2 className="font-semibold">{t('organization.verificationPage.step3CameraCheck')}</h2>
        <p className="text-sm opacity-70">{t('organization.verificationPage.theCameraAsksYou')}</p>
        <ConsentCheck purpose="BIOMETRIC_CHECK" checked={biometric} onChange={setBiometric} />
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
 * When the automatic check can't verify the organization (no tries left, or a decision to contest):
 * email documents (the CCCD, the business registration) with the organization's ID, for OctaP to
 * review by hand. Shown only when Core has the address.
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
