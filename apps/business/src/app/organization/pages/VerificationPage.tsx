import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  Hourglass,
  IdentificationCard,
  WarningCircle,
} from 'phosphor-react';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { useNow } from '@octap/shared/notifications';
import { Loader } from '@/components/shared/Loader';
import { CheckingOverlay } from '@/app/organization/components/CheckingOverlay';
import { EmptyState, ErrorState } from '@/components/shared/Display';
import { OctapError } from '@octap/internal-sdk';
import { BeforeVerification } from '../components/BeforeVerification';
import { AuthorizedPerson } from '../components/AuthorizedPerson';
import { CertificateStep } from '../components/CertificateStep';
import { UnverifiedOrganization } from '../context/UnverifiedOrganization';
import { ConsentCheck, ConsentList } from '../components/IdentityConsents';
import { useConsents } from '../hooks/useConsents';
import { LivenessCapture } from '../components/LivenessCapture';
import { CardPhotos } from '../components/CardPhotos';
import { ApplicationActions } from '../components/ApplicationActions';
import { onboardingKey, useVerification } from '../hooks/useOnboarding';
import { useOnboardingStep } from '../hooks/useOnboardingStep';
import {
  organizationRequestsKey,
  useOrganizationRequests,
  type OwnApplication,
} from '../hooks/useOrganizationRequests';
import { organizationPath } from '../utils';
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
 * `/verify/:organizationId`: the check behind an application. The person confirms whose CCCD it is,
 * photographs both sides of it, then does the camera check (eKYC). A household is verified by its
 * owner. A company is verified in two steps: eKYC proves the person with their own CCCD, then they
 * attach its business registration certificate (kept unread) as its legal representative, or the
 * authorization papers if one authorized them, for a System Admin to check. Either way the
 * application then waits for a System Admin. After 5 failed tries the person waits 30 minutes (at
 * most 3 rounds a day): the page shows the wait, never the tries left (2026-12-21).
 */
/**
 * Opens the organization's Dashboard as soon as OctaP approves the application this page waits on.
 * The requests list is read again every few seconds while it waits; once it says APPROVED, the
 * sign-in identity is read again (the new organization isn't in it yet) and the Dashboard opens.
 * Only a change seen here moves the page: one approved before it opened shows its outcome instead.
 */
function useOpenWhenApproved(application: OwnApplication | undefined) {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const waited = useRef(false);
  const status = application?.status;
  useEffect(() => {
    if (!application) return;
    if (status === 'PENDING') {
      waited.current = true;
      return;
    }
    if (status !== 'APPROVED' || !waited.current) return;
    waited.current = false;
    notify.success(
      t('organization.organizationPicker.applicationApprovedToast', { name: application.name }),
    );
    void refresh()
      .then((identity) => {
        const org = identity.organizations.find(
          (each) => each.organizationId === application.organizationId,
        );
        void navigate(org ? organizationPath(org.slug) : '/organizations', { replace: true });
      })
      .catch(() => void navigate('/organizations', { replace: true }));
  }, [application, status, refresh, navigate]);
}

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
  useOpenWhenApproved(request);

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
        {request && !developer && <ApplicationActions application={request} />}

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
            editable={!developer && !!request?.editable}
            application={!!request}
            slug={membership?.slug}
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
  editable = false,
  application = false,
  slug,
}: {
  organizationId: string;
  state: OrganizationVerification;
  /** The application still waits and its details can change ("Sửa thông tin đơn" above). */
  editable?: boolean;
  /** Made for an application of the person's, not an organization that was active already. */
  application?: boolean;
  /** Its Dashboard's slug, once the organization is in the sign-in identity (approved and active). */
  slug?: string;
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
  // From the last camera frame until Core answers: the whole screen waits.
  const [sending, setSending] = useState(false);
  // The card check of the photos as they are now; a new photo clears it.
  const [cardCheck, setCardCheck] = useState<CardCheck | null>(null);
  const saveConsents = useConsents(organizationId);
  const [biometric, setBiometric] = useState(!!state.consents.BIOMETRIC_CHECK);
  const now = useNow(5_000);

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
      if (!state.consents.BIOMETRIC_CHECK || !state.consents.REVIEW_PHOTOS)
        await saveConsents({ BIOMETRIC_CHECK: true, REVIEW_PHOTOS: true });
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
      setSending(true);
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
        if (
          result.verificationStatus === 'VERIFIED' &&
          result.organizationStatus === 'PENDING_APPROVAL'
        )
          // Passed: the application now waits for a System Admin.
          notify.success(t('organization.verificationPage.identityPassedWaiting'));
        else if (result.verificationStatus === 'VERIFIED') {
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
        setSending(false);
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
      // Kept unread: a System Admin checks it with the person's eKYC.
      notify.success(t('organization.certificateStep.sentForReview'));
    else
      notify.error(
        new Error(t('organization.verificationPage.seeWhyBelow')),
        t('organization.certificateStep.theCertificateCouldNotBeSent'),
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
      const result = await unwrap(api.console.verifyWithIdentity({ organizationId }));
      await reload();
      if (result.organizationStatus === 'PENDING_APPROVAL')
        notify.success(t('organization.verificationPage.identityPassedWaiting'));
      else {
        await refresh();
        notify.success(t('organization.verificationPage.organizationVerified'));
      }
    } catch (cause) {
      notify.error(cause, t('organization.verificationPage.thatDidNotWork'));
    } finally {
      setBusy(false);
    }
  };

  const reasons = state.latest?.reasons ?? [];
  // A rejected application is archived; its verification can still read VERIFIED (the check passed,
  // OctaP said no), so the organization's status decides here.
  if (state.organizationStatus === 'ARCHIVED')
    return (
      <Outcome
        icon={<WarningCircle size={28} className="text-error" />}
        title={t('organization.verificationPage.notVerified')}
      >
        <p>
          {application
            ? t('organization.organizationPicker.applicationRejected')
            : t('organization.verificationPage.organizationRejected')}
        </p>
      </Outcome>
    );
  // Verified, and the application waits for a System Admin: nothing more to do here.
  if (state.verificationStatus === 'VERIFIED' && state.organizationStatus === 'PENDING_APPROVAL')
    return (
      <Outcome
        icon={<Clock size={28} className="text-warning" />}
        title={t('organization.verificationPage.waitingForOctap')}
      >
        <p>{t('organization.verificationPage.waitingForOctapBody')}</p>
        <p className="mt-2 opacity-70">{t('organization.verificationPage.weWillTellYou')}</p>
        <Link to="/organizations" className="btn btn-sm mt-3 w-fit">
          {t('organization.verificationPage.goToYourOrganizations')}
        </Link>
        <div className="mt-4">
          <ConsentList organizationId={organizationId} state={state} />
        </div>
      </Outcome>
    );
  if (state.verificationStatus === 'VERIFIED')
    return (
      <Outcome
        icon={<CheckCircle size={28} className="text-success" />}
        title={t('organization.verificationPage.organizationVerified')}
      >
        <p>{t('organization.verificationPage.yourOrganizationIsReady')}</p>
        <Link
          to={slug ? organizationPath(slug) : '/organizations'}
          className="btn btn-primary btn-sm mt-3 w-fit"
        >
          {slug
            ? t('organization.verificationPage.openTheDashboard')
            : t('organization.verificationPage.goToYourOrganizations')}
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
            : t('organization.verificationPage.octapIsCheckingYourCheck')}
        </p>
        <p className="mt-2 opacity-70">{t('organization.verificationPage.weWillTellYou')}</p>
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
        {/* In general words: the System Admin's reason stays with OctaP. An organization that was
            active already (a tax ID or CCCD another account holds) has no application to send again. */}
        <p>
          {application
            ? t('organization.organizationPicker.applicationRejected')
            : t('organization.verificationPage.organizationRejected')}
        </p>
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

  // eKYC's unsure outcome (`REVIEW`) is a failed try too (2026-12-19): the person sees why, as for
  // `FAILED`, and nothing goes to a System Admin.
  const failed = state.latest?.outcome === 'FAILED' || state.latest?.outcome === 'REVIEW';
  // What was typed may be what's wrong: the details can be changed while the application waits.
  const typedWrong = reasons.some((reason) => DETAIL_REASONS.has(reason));
  const lastTry = failed && (
    <div role="alert" className="alert alert-error items-start">
      <WarningCircle size={20} />
      <div>
        <p className="font-medium">{t('organization.verificationPage.theLastTryDidNotPass')}</p>
        {reasons.length ? (
          <Reasons reasons={reasons} />
        ) : (
          <p className="mt-1 text-sm">{t('organization.verificationPage.noReasonGiven')}</p>
        )}
        {typedWrong && editable && (
          <p className="mt-2 text-sm">{t('organization.verificationPage.fixTheDetails')}</p>
        )}
      </div>
    </div>
  );

  // Too many failed tries: wait until `retryAt`. The tries left are never shown.
  if (state.retryAt && new Date(state.retryAt).getTime() > now)
    return (
      <div className="grid gap-5">
        {lastTry}
        <RetryWait retryAt={state.retryAt} onOver={() => void reload()} />
        <ConsentList organizationId={organizationId} state={state} />
      </div>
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
      {sending && <CheckingOverlay />}
      {notVerifiedYet}
      {lastTry}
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
        <CardPhotos
          front={front}
          back={back}
          onChange={(photos) => {
            if (photos.front !== undefined) setFront(photos.front);
            if (photos.back !== undefined) setBack(photos.back);
            setCardCheck(null);
          }}
          cardCheck={cardCheck}
          busy={busy}
          onContinue={() => void start(true)}
        />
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
 * The wait after a round of failed tries, counting down to `retryAt`; `onOver` reads the state again
 * when it ends.
 */
export function RetryWait({ retryAt, onOver }: { retryAt: string; onOver: () => void }) {
  const until = new Date(retryAt).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const left = Math.max(0, until - now);
  const over = useRef(false);
  useEffect(() => {
    if (left > 0 || over.current) return;
    over.current = true;
    onOver();
  }, [left, onOver]);
  const hours = Math.floor(left / 3_600_000);
  const minutes = Math.floor((left % 3_600_000) / 60_000);
  const seconds = Math.floor((left % 60_000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const clock =
    hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
  return (
    <Outcome
      icon={<Hourglass size={28} className="text-warning" />}
      title={t('organization.verificationPage.tryAgainLater')}
    >
      <p>{t('organization.verificationPage.tryAgainLaterBody')}</p>
      <p
        className="mt-3 font-mono text-2xl font-semibold tabular-nums"
        role="timer"
        aria-live="off"
      >
        {clock}
      </p>
      <p className="mt-1 opacity-70">
        {t('organization.verificationPage.tryAgainAt', {
          time: new Date(until).toLocaleString(undefined, {
            hour: '2-digit',
            minute: '2-digit',
            day: '2-digit',
            month: '2-digit',
          }),
        })}
      </p>
    </Outcome>
  );
}

/** Reasons that can come from what was typed in the application, not from the photos. */
const DETAIL_REASONS = new Set([
  'national_id_mismatch',
  'name_mismatch',
  'not_legal_representative',
]);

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
