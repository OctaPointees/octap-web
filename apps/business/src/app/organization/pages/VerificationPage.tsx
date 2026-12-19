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
import { dateFormat, t } from '@octap/shared/i18n';
import { Loader } from '@/components/shared/Loader';
import { EmptyState, ErrorState } from '@/components/shared/Display';
import { OctapError } from '@octap/internal-sdk';
import { useStaff } from '@/app/team/hooks/useStaff';
import { BeforeVerification } from '../components/BeforeVerification';
import { CertificateStep } from '../components/CertificateStep';
import { UnverifiedOrganization } from '../context/UnverifiedOrganization';
import { ConsentCheck, ConsentList } from '../components/IdentityConsents';
import { useConsents } from '../hooks/useConsents';
import { LivenessCapture } from '../components/LivenessCapture';
import { PhotoInput } from '../components/PhotoInput';
import { onboardingKey, useOnboarding, useVerification } from '../hooks/useOnboarding';
import { useOnboardingStep } from '../hooks/useOnboardingStep';
import { organizationRequestsKey, useOrganizationRequests } from '../hooks/useOrganizationRequests';
import {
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
  // An Owner of an organization Core blocks can still change its founder and close it.
  const blocked = !!membership?.verificationRequired && !developer;
  const staff = useStaff(organizationId, blocked);
  const founder = staff.data?.find((member) => member.founder);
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
            founder={founder && founder.id !== identity?.user.id ? founder.fullName : null}
          />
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
  representative,
  founder,
}: {
  organizationId: string;
  state: OrganizationVerification;
  representative: string | null;
  /** The founder's name when it is someone else: only they send a company's papers. */
  founder: string | null;
}) {
  const { api, apiBaseUrl, getAccessToken, refresh } = useAuth();
  const queryClient = useQueryClient();
  const onboarding = useOnboarding();
  const company = state.organizationType === 'COMPANY';
  const certificate = state.certificate;
  // Sent with an authorization letter: the person's own CCCD and face are checked.
  const authorized = company && !!certificate?.authorization;
  // A company's CCCD comes from its certificate, unless the person was authorized; a household's
  // is typed when none is on file.
  const askNationalId = authorized || (!company && !state.nationalIdOnFile);
  const [replacingCertificate, setReplacingCertificate] = useState(false);
  // Sending the next authorization letter while this one is still in force.
  const [renewing, setRenewing] = useState(false);
  // The last try's card was not the representative's: the certificate step starts at the letter.
  const [authorizing, setAuthorizing] = useState(false);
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
    setAuthorizing(false);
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
  // The letter's last day, as Vietnam counts it.
  const letterDay = (value: string) =>
    dateFormat({
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(`${value}T12:00:00+07:00`));
  const untilDay = state.authorizedUntil
    ? dateFormat({
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Ho_Chi_Minh',
      }).format(new Date(state.authorizedUntil))
    : '';
  if (state.verificationStatus === 'VERIFIED' && renewing)
    return (
      <div className="grid gap-5">
        <div role="status" className="alert alert-info items-start">
          <Clock size={20} />
          <p>{t('organization.verificationPage.renewalStaysVerified', { date: untilDay })}</p>
        </div>
        <CertificateStep
          organizationId={organizationId}
          representative={certificate?.representativeName ?? null}
          authorizedFirst
          onDone={() => {
            setRenewing(false);
            void queryClient.invalidateQueries({ queryKey: onboardingKey });
            notify.success(t('organization.verificationPage.renewalSent'));
          }}
          onCancel={() => setRenewing(false)}
        />
      </div>
    );
  if (state.verificationStatus === 'VERIFIED')
    return (
      <Outcome
        icon={<CheckCircle size={28} className="text-success" />}
        title={t('organization.verificationPage.organizationVerified')}
      >
        <p>{t('organization.verificationPage.yourOrganizationIsReady')}</p>
        {state.authorizedUntil && (
          <p className="mt-1 opacity-70">
            {t('organization.verificationPage.authorizedUntil', { date: untilDay })}
          </p>
        )}
        {state.renewal?.authorization && (
          <p role="status" className="mt-2">
            {t('organization.verificationPage.renewalWaiting', {
              date: letterDay(state.renewal.authorization.expiresOn),
            })}
          </p>
        )}
        {!state.renewal && certificate?.status === 'REJECTED' && (
          <p role="alert" className="mt-2 text-error">
            {t('organization.verificationPage.renewalRejected', {
              reason: certificate.reason ?? '',
            })}
          </p>
        )}
        {state.canRenew && (
          <Button
            type="button"
            className="btn-outline btn-sm mt-3 w-fit"
            onClick={() => setRenewing(true)}
          >
            {t('organization.verificationPage.sendTheNextLetter')}
          </Button>
        )}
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
            : authorized
              ? t('organization.authorizationStep.octapIsCheckingTheLetter')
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

  if (company && founder)
    return (
      <Outcome
        icon={<Clock size={28} className="text-warning" />}
        title={t('organization.verificationPage.founderVerifiesTitle')}
      >
        <p>{t('organization.verificationPage.founderVerifiesBody', { name: founder })}</p>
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
          authorizedFirst={authorizing}
          onDone={(result) => void certificateSent(result)}
          onCancel={
            certificate
              ? () => {
                  setReplacingCertificate(false);
                  setAuthorizing(false);
                }
              : undefined
          }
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
            {company && !authorized && reasons.includes('not_legal_representative') ? (
              <Button
                className="btn-sm mt-2"
                disabled={busy}
                onClick={() => {
                  setAuthorizing(true);
                  setReplacingCertificate(true);
                }}
              >
                {t('organization.authorizationStep.sendALetter')}
              </Button>
            ) : (
              <EmailDocuments email={state.reviewEmail} organizationId={organizationId} compact />
            )}
          </div>
        </div>
      )}
      <p className="text-sm opacity-70">
        {t('organization.verificationPage.triesLeft', { count: state.attemptsLeft })}
      </p>

      {certificate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-box bg-base-200 p-4 text-sm">
          <p>
            {t(
              authorized
                ? 'organization.authorizationStep.sent'
                : 'organization.certificateStep.sent',
              {
                name: certificate.representativeName,
                last4: certificate.nationalIdLast4,
              },
            )}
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
          {authorized
            ? t('organization.authorizationStep.yourOwnCccd')
            : company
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
            {authorized
              ? t('organization.authorizationStep.iAmAuthorized')
              : company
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
