import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle, IdentificationCard, WarningCircle } from 'phosphor-react';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { Loader } from '@/components/shared/Loader';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { ConsentCheck } from '@/app/organization/components/IdentityConsents';
import { LivenessCapture } from '@/app/organization/components/LivenessCapture';
import {
  CONSENT_VERSION,
  checkCardPhotos,
  personCardCheckPath,
  type CardCheck,
} from '@/app/organization/data/verification';
import { CardCheckAlert } from '@/app/organization/components/CardCheckAlert';
import { PhotoInput } from '@/app/organization/components/PhotoInput';
import { Reasons } from '@/app/organization/pages/VerificationPage';
import { submitPersonVerification } from '../data/founderChange';
import type { PersonVerification } from '../domain/founderChange';
import { founderChangeKey } from '../hooks/useFounderChange';
import { teamKeys } from '../hooks/useTeam';

type Challenge = { token: string; actions: string[] };

const personKey = ['console', 'me', 'verification'] as const;

/**
 * `team/verify-identity`: the new founder of a founder change proves who they are with eKYC, when
 * they never did. It checks their CCCD and name, as typed, against the card, then the camera check.
 * A pass applies the founder change OctaP approved. No photos are kept.
 */
export default function VerifyIdentityPage() {
  const { api } = useAuth();
  const state = useQuery({
    queryKey: personKey,
    queryFn: async () => (await unwrap(api.console.personVerification())) as PersonVerification,
  });

  return (
    <section className="mx-auto w-full max-w-(--size-article) pt-4 pb-8">
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <Link
          to=".."
          relative="path"
          className="inline-flex w-fit items-center gap-1.5 text-sm opacity-70 hover:opacity-100 hover:underline"
        >
          <ArrowLeft size={14} /> {t('team.verifyIdentity.backToTeam')}
        </Link>
        <h1 className="text-2xl font-bold">{t('team.verifyIdentity.verifyYourIdentity')}</h1>
        <p className="-mt-3 opacity-70">{t('team.verifyIdentity.why')}</p>
        {state.isPending ? (
          <Loader label={t('team.verifyIdentity.loading')} block />
        ) : state.isError ? (
          <div role="alert" className="alert alert-error">
            {state.error instanceof Error
              ? state.error.message
              : t('team.verifyIdentity.couldNotLoad')}
          </div>
        ) : (
          <Verify state={state.data} />
        )}
      </div>
    </section>
  );
}

function Verify({ state }: { state: PersonVerification }) {
  const { api, apiBaseUrl, getAccessToken } = useAuth();
  const { organizationId } = useOrganization();
  const queryClient = useQueryClient();
  const [nationalId, setNationalId] = useState('');
  const [fullName, setFullName] = useState('');
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);
  // The card check of the photos as they are now; a new photo clears it.
  const [cardCheck, setCardCheck] = useState<CardCheck | null>(null);

  /**
   * Starts the camera check, once the CCCD photos were checked alone (see the organization's page);
   * `anyway` goes on past what the check found.
   */
  const start = async (anyway = false) => {
    setBusy(true);
    try {
      if (!anyway && front && back) {
        const check = await checkCardPhotos({
          apiBaseUrl,
          token: getAccessToken(),
          path: personCardCheckPath,
          front,
          back,
          consentVersion: CONSENT_VERSION,
        }).catch(() => null);
        setCardCheck(check);
        if (check && !check.readable) return;
      }
      setChallenge(
        await unwrap(api.console.personVerificationChallenge({ consentVersion: CONSENT_VERSION })),
      );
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
        const result = await submitPersonVerification({
          apiBaseUrl,
          token: getAccessToken(),
          photos: {
            token: challenge.token,
            nationalId,
            fullName: fullName.trim(),
            front,
            back,
            frames,
          },
        });
        queryClient.setQueryData(personKey, result);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: founderChangeKey(organizationId) }),
          queryClient.invalidateQueries({ queryKey: teamKeys.staff(organizationId) }),
        ]);
        if (result.verified) notify.success(t('team.verifyIdentity.verified'));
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
      back,
      challenge,
      front,
      fullName,
      getAccessToken,
      nationalId,
      organizationId,
      queryClient,
    ],
  );

  if (state.verified)
    return (
      <div className="flex gap-4 rounded-box border border-base-300 p-5 text-sm">
        <CheckCircle size={28} className="text-success" />
        <div>
          <h2 className="mb-1 text-base font-semibold">{t('team.verifyIdentity.verified')}</h2>
          <p>
            {t('organization.verificationPage.verifiedAs', {
              name: state.fullName ?? '',
              last4: state.nationalIdLast4 ?? '',
            })}
          </p>
          <p className="mt-1 opacity-70">{t('team.verifyIdentity.founderChangeApplies')}</p>
          <Link to=".." relative="path" className="btn btn-primary btn-sm mt-3 w-fit">
            {t('team.verifyIdentity.backToTeam')}
          </Link>
        </div>
      </div>
    );

  if (state.attemptsLeft === 0)
    return (
      <div role="alert" className="alert alert-error items-start">
        <WarningCircle size={20} />
        <div>
          <p className="font-medium">{t('team.verifyIdentity.noTriesLeft')}</p>
          <Reasons reasons={state.lastAttempt?.reasons ?? []} />
          {state.reviewEmail && (
            <p className="mt-2">
              {t('team.verifyIdentity.emailDocuments')}{' '}
              <a className="link" href={`mailto:${state.reviewEmail}`}>
                {state.reviewEmail}
              </a>
            </p>
          )}
        </div>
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

  const detailsReady = nationalId.length === 12 && fullName.trim().length >= 2;
  return (
    <div className="grid gap-5">
      {state.lastAttempt && state.lastAttempt.outcome !== 'PASSED' && (
        <div role="alert" className="alert alert-error items-start">
          <WarningCircle size={20} />
          <div>
            <p className="font-medium">{t('organization.verificationPage.theLastTryDidNotPass')}</p>
            <Reasons reasons={state.lastAttempt.reasons} />
          </div>
        </div>
      )}
      <p className="text-sm opacity-70">
        {t('organization.verificationPage.triesLeft', { count: state.attemptsLeft })}
      </p>

      <fieldset disabled={busy} className="grid gap-4 rounded-box border border-base-300 p-5">
        <legend className="px-1 font-semibold">
          {t('organization.verificationPage.step1PersonalInformation')}
        </legend>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('team.verifyIdentity.fullName')}
          <input
            className="input w-full font-normal"
            autoComplete="name"
            required
            maxLength={160}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
          />
        </label>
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
        <ConsentCheck purpose="BIOMETRIC_CHECK" checked={consent} onChange={setConsent} />
        <p className="text-xs opacity-65">{t('team.verifyIdentity.noPhotosKept')}</p>
        <div>
          <Button
            className="btn-primary"
            loading={busy}
            disabled={!front || !back || !detailsReady || !consent}
            onClick={() => void start()}
          >
            {t('organization.verificationPage.startCameraCheck')}
          </Button>
        </div>
      </section>
    </div>
  );
}
