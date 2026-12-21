import { Check, MagnifyingGlass } from 'phosphor-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { cn } from '@/utils/cn';
import { organizationRequestsKey, type OwnApplication } from '../hooks/useOrganizationRequests';
import { useAuth } from '@octap/shared/authentication';
import { useOrganizationAction } from '../hooks/useOrganizationAction';
import { OctapError, type OrganizationType } from '@octap/internal-sdk';
import { unwrap } from '@octap/shared/authentication';
import { organizationTypeLabel } from '../utils';
import { useSlugCheck } from '../hooks/useSlugCheck';
import { onboardingKey, useOnboarding } from '../hooks/useOnboarding';
import { useOnboardingStep, type OnboardingPage } from '../hooks/useOnboardingStep';
import {
  normalizeSlug,
  slugBlocksContinue,
  slugFromName,
  slugHint,
  slugSuggestions,
  SLUG_MAX_LENGTH,
  type SlugHint,
} from '../slug';
import { SlugHintLine } from './SlugHintLine';
import { PhoneVerification } from './PhoneVerification';
import { Button, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';

const TAX_ID = /^[A-Za-z0-9][A-Za-z0-9-]{1,30}[A-Za-z0-9]$/;
/** A whole MST: 10 digits, or 10-3 for a branch. */
const FULL_TAX_ID = /^\d{10}(-\d{3})?$/;
/** How long typing pauses before a whole MST is looked up. */
const TAX_ID_LOOKUP_DELAY_MS = 400;

const initialDetails = (fullName: string) => ({
  name: '',
  slug: '',
  representativeName: fullName,
  legalName: '',
  taxId: '',
  address: '',
  website: '',
  nationalId: '',
  termsUrl: '',
  description: '',
});

/** A waiting application's details, to change them: its CCCD is never sent back, only kept. */
const detailsOf = (application: OwnApplication) => ({
  name: application.name,
  slug: application.slug,
  representativeName: application.representativeName ?? '',
  legalName: application.legalName ?? '',
  taxId: application.taxId ?? '',
  address: application.address ?? '',
  website: application.website ?? '',
  nationalId: '',
  termsUrl: application.termsUrl ?? '',
  description: application.description ?? '',
});

type StepKey = 'type' | 'details' | 'phone' | 'profile' | 'review';

const STEP_TITLES: Record<StepKey, () => string> = {
  type: () => t('organization.organizationSetup.stepType'),
  details: () => t('organization.organizationSetup.stepDetails'),
  phone: () => t('organization.organizationSetup.stepPhone'),
  profile: () => t('organization.organizationSetup.stepProfile'),
  review: () => t('organization.organizationSetup.stepReview'),
};

const field = 'flex flex-col gap-1.5 text-sm font-medium';
const input = 'input w-full font-normal';

/**
 * The first setup after Google sign-in, on a vertical step bar: the organization's type, its
 * details (a company's name and address come from the tax register by its MST), the person's
 * phone number (a 6-digit code), their own name when it isn't set yet, then the review. Finishing
 * creates the organization, not yet verified, and opens its eKYC check. Only the current step is
 * open; finished steps collapse to a summary and reopen from their header.
 *
 * With `editing`, the same form changes that waiting application instead (2026-12-21): it opens on
 * its details, filled in; the type stays; a CCCD left empty keeps the one sent; the phone and name
 * steps are done already. Finishing saves it in place and goes back to its verification.
 */
export function OrganizationSetup({ editing }: { editing?: OwnApplication } = {}) {
  const { identity, api } = useAuth();
  const { run, busy } = useOrganizationAction();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const onboarding = useOnboarding();
  const [type, setType] = useState<OrganizationType | undefined>(
    editing?.organizationType ?? undefined,
  );
  const [step, setStep] = useState<StepKey>(editing ? 'details' : 'type');
  // The wizard's pages, for the System Admin's onboarding monitor (the phone and name steps are
  // known to Core already).
  const pages: Partial<Record<StepKey, OnboardingPage>> = {
    type: 'TYPE',
    details: 'DETAILS',
    review: 'REVIEW',
  };
  useOnboardingStep(editing ? undefined : pages[step]);
  const [details, setDetails] = useState(() =>
    editing ? detailsOf(editing) : initialDetails(identity?.user.fullName ?? ''),
  );
  // The slug follows the name until the person types one of their own.
  const [slugEdited, setSlugEdited] = useState(!!editing);
  const [agreed, setAgreed] = useState(!!editing);
  // The tax register's entry for the MST typed: the company's name and address, never typed.
  const [registered, setRegistered] = useState<{
    taxId: string;
    status: string | null;
    address: string | null;
  } | null>(() =>
    editing?.organizationType === 'COMPANY' && editing.taxId && editing.legalName
      ? { taxId: editing.taxId, status: null, address: editing.address }
      : null,
  );
  // The MST whose lookup found the register down: the person may go on, and a System Admin fills the
  // name and address in from the register before approving.
  const [registerDown, setRegisterDown] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  // The tax ID typed last: a lookup answer for any other one came too late and is dropped.
  const latestTaxId = useRef('');
  const lookupSeq = useRef(0);
  const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (lookupTimer.current && clearTimeout(lookupTimer.current)), []);
  const [checkingSites, setCheckingSites] = useState(false);
  // Steps already done on this account (the phone, the name) are not asked again.
  const [askPhone] = useState(() => !editing && !onboarding.data?.phoneVerifiedAt);
  const [profile, setProfile] = useState({ firstName: '', lastName: '' });
  const [askProfile] = useState(() => !editing && onboarding.data?.firstName == null);
  // Once eKYC proved who the person is, their organizations are verified with it at once.
  const verified = onboarding.data?.verifiedIdentity ?? null;
  const slug = normalizeSlug(details.slug);
  const { check, failed, rateLimited } = useSlugCheck(slug, details.name);
  // The application's own slug is its own, not taken.
  const ownSlug = !!editing && slug === editing.slug;
  const hint: SlugHint = ownSlug
    ? { tone: 'ok', slug }
    : slugHint(slug, check, { failed, rateLimited });
  const suggestions = ownSlug ? [] : slugSuggestions(slug, check);
  if (!identity) return null;
  const phone = onboarding.data?.phoneVerifiedAt ? onboarding.data.phoneNumber : null;
  const steps: StepKey[] = [
    'type',
    'details',
    ...(askPhone ? (['phone'] as const) : []),
    ...(askProfile ? (['profile'] as const) : []),
    'review',
  ];
  // A company's legal representative is the account holder, by the name eKYC read from their card:
  // never the Google name, which proves nothing about who they are.
  const holderName = verified?.fullName ?? t('organization.organizationSetup.youNameFromYourCccd');
  const next = (from: StepKey) => setStep(steps[steps.indexOf(from) + 1]);
  const previous = (from: StepKey) => setStep(steps[steps.indexOf(from) - 1]);
  const set = (key: keyof typeof details, value: string) =>
    setDetails((current) => ({ ...current, [key]: value }));
  function setName(name: string) {
    setDetails((current) => ({
      ...current,
      name,
      ...(slugEdited ? {} : { slug: slugFromName(name) }),
    }));
  }
  function setSlug(value: string, edited = true) {
    set('slug', value);
    setSlugEdited(edited && value !== '');
  }
  function select(value: OrganizationType) {
    setType(value);
    if (value === 'COMPANY') set('nationalId', '');
  }
  function setTaxId(value: string) {
    set('taxId', value);
    latestTaxId.current = value.trim();
    if (registerDown && registerDown !== value.trim()) setRegisterDown(null);
    if (registered && registered.taxId !== value.trim()) {
      setRegistered(null);
      setDetails((current) => ({ ...current, legalName: '', address: '' }));
    }
    // A whole MST (10 digits, or 10-3 for a branch) is looked up once typing pauses, so fixing a digit
    // doesn't spend the register lookups Core allows a minute.
    if (lookupTimer.current) clearTimeout(lookupTimer.current);
    if (FULL_TAX_ID.test(value.trim()))
      lookupTimer.current = setTimeout(() => void lookUp(value), TAX_ID_LOOKUP_DELAY_MS);
  }
  async function lookUp(typed = details.taxId) {
    const taxId = typed.trim();
    if (!TAX_ID.test(taxId)) {
      notify.error(
        new Error(t('organization.organizationSetup.enterAValidMst')),
        t('organization.organizationSetup.mstLookupFailed'),
      );
      return;
    }
    latestTaxId.current = taxId;
    const mine = ++lookupSeq.current;
    setLookingUp(true);
    const stale = () => latestTaxId.current !== taxId;
    try {
      const business = await unwrap(api.console.registeredBusiness({ taxId }));
      if (stale()) return;
      setDetails((current) => ({
        ...current,
        legalName: business.name,
        address: business.address ?? '',
      }));
      setRegistered({ taxId, status: business.status, address: business.address });
      setRegisterDown(null);
    } catch (cause) {
      if (stale()) return;
      setRegistered(null);
      setDetails((current) => ({ ...current, legalName: '', address: '' }));
      // Down, not a wrong MST: shown in the card, and the person can go on.
      if (cause instanceof OctapError && cause.status === 503) setRegisterDown(taxId);
      else {
        setRegisterDown(null);
        notify.error(cause, t('organization.organizationSetup.mstLookupFailed'));
      }
    } finally {
      if (lookupSeq.current === mine) setLookingUp(false);
    }
  }
  async function continueDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (slugBlocksContinue(hint)) return;
    // A company's name comes from the tax register: look the MST up first.
    if (
      type === 'COMPANY' &&
      registered?.taxId !== details.taxId.trim() &&
      registerDown !== details.taxId.trim()
    ) {
      void lookUp();
      return;
    }
    // Changing an application, Core checks everything when it is saved.
    if (editing) {
      set('slug', slug);
      next('details');
      return;
    }
    // Core checks the step now rather than at the end: the website and terms pages (real, one
    // domain), and a tax ID or CCCD no other account has.
    setCheckingSites(true);
    try {
      await unwrap(
        api.console.applicationCheck({
          termsUrl: details.termsUrl.trim(),
          website: details.website.trim(),
          ...(type === 'COMPANY'
            ? { taxId: details.taxId.trim() }
            : verified
              ? {}
              : { nationalId: details.nationalId }),
        }),
      );
    } catch (cause) {
      notify.error(cause, t('organization.organizationSetup.checkTheseDetails'));
      return;
    } finally {
      setCheckingSites(false);
    }
    set('slug', slug);
    next('details');
  }
  function continueProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    next('profile');
  }
  function submit() {
    if (!type || !agreed || !phone) return;
    const company = type === 'COMPANY';
    const application = {
      name: details.name.trim(),
      slug,
      organizationType: type,
      termsUrl: details.termsUrl.trim(),
      description: details.description.trim(),
      website: details.website.trim(),
      ...(company
        ? {
            ...(registered ? { legalName: details.legalName.trim() } : {}),
            taxId: details.taxId.trim(),
            ...(registered && details.address.trim() ? { address: details.address.trim() } : {}),
          }
        : verified
          ? { representativeName: verified.fullName ?? details.representativeName.trim() }
          : {
              representativeName: details.representativeName.trim(),
              // Changing one, an empty CCCD keeps the one sent.
              ...(details.nationalId || !editing ? { nationalId: details.nationalId } : {}),
            }),
    };
    if (editing) {
      let savedOrganizationId = editing.organizationId;
      run(
        async (client) => {
          const saved = await unwrap(
            client.console.editApplication({ id: editing.id, body: application }),
          );
          savedOrganizationId = saved.organizationId;
        },
        '',
        () => {
          void queryClient.invalidateQueries({ queryKey: organizationRequestsKey });
          notify.success(t('organization.organizationSetup.applicationSaved'));
          navigate(`/verify/${savedOrganizationId}`);
        },
      );
      return;
    }
    let organizationId: string | undefined;
    let verifiedAtOnce = false;
    run(
      async (client) => {
        if (askProfile)
          await unwrap(
            client.console.setProfile({
              firstName: profile.firstName.trim(),
              lastName: profile.lastName.trim(),
            }),
          );
        const created = await unwrap(client.console.apply(application));
        organizationId = created.organizationId;
        verifiedAtOnce = created.verificationStatus === 'VERIFIED';
      },
      '',
      // The toast stays up across the redirect.
      () => {
        void queryClient.invalidateQueries({ queryKey: organizationRequestsKey });
        void queryClient.invalidateQueries({ queryKey: onboardingKey });
        if (verifiedAtOnce) {
          notify.success(t('organization.organizationSetup.organizationCreatedAndVerified'));
          navigate('/organizations');
          return;
        }
        notify.success(t('organization.organizationSetup.organizationCreatedVerifyIt'));
        navigate(organizationId ? `/verify/${organizationId}` : '/organizations');
      },
    );
  }

  const summaries: Record<StepKey, ReactNode> = {
    type: type
      ? editing
        ? t('organization.organizationSetup.typeCannotChange', {
            type: organizationTypeLabel(type),
          })
        : organizationTypeLabel(type)
      : null,
    details: details.name ? `${details.name.trim()} (${slug})` : null,
    phone,
    profile: profile.firstName ? `${profile.lastName.trim()} ${profile.firstName.trim()}` : null,
    review: null,
  };
  const back = (from: StepKey) => (
    <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => previous(from)}>
      {t('organization.organizationSetup.back')}
    </button>
  );

  return (
    <section
      aria-label={t('organization.organizationSetup.createAnOrganization')}
      className="space-y-6"
    >
      <ol aria-label={t('organization.organizationSetup.organizationSetupProgress')}>
        {steps.map((key, index) => (
          <Step
            key={key}
            index={index}
            title={STEP_TITLES[key]()}
            state={index < steps.indexOf(step) ? 'done' : key === step ? 'current' : 'upcoming'}
            summary={summaries[key]}
            last={index === steps.length - 1}
            onReopen={busy || (editing && key === 'type') ? undefined : () => setStep(key)}
          >
            {key === 'type' && (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <TypeCard
                    selected={type === 'INDIVIDUAL_HOUSEHOLD'}
                    onSelect={() => select('INDIVIDUAL_HOUSEHOLD')}
                    title={t('organization.organizationSetup.individualHouseholdBusiness')}
                    subtitle={t('organization.organizationSetup.householdNeeds')}
                    audience={[
                      t('organization.organizationSetup.audienceIndividualOwners'),
                      t('organization.organizationSetup.audienceHouseholds'),
                      t('organization.organizationSetup.audienceStartups'),
                      t('organization.organizationSetup.audienceStudents'),
                    ]}
                  />
                  <TypeCard
                    selected={type === 'COMPANY'}
                    onSelect={() => select('COMPANY')}
                    title={t('organization.organizationSetup.companyRegisteredLegalEntity')}
                    subtitle={t('organization.organizationSetup.companyNeeds')}
                    audience={[t('organization.organizationSetup.audienceCompanies')]}
                  />
                </div>
                <Actions>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!type}
                    onClick={() => next('type')}
                  >
                    {t('organization.organizationSetup.continue')}
                  </button>
                </Actions>
              </>
            )}

            {key === 'details' && (
              <form onSubmit={(event) => void continueDetails(event)}>
                <fieldset className="grid max-w-2xl gap-4" disabled={busy}>
                  <p className="text-sm opacity-70">{organizationTypeLabel(type)}</p>
                  {type === 'COMPANY' && (
                    <>
                      <label className={field}>
                        {t('organization.organizationSetup.mst')}
                        <span className="flex gap-2">
                          <input
                            className={input}
                            name="taxId"
                            required
                            pattern="[A-Za-z0-9][A-Za-z0-9-]{1,30}[A-Za-z0-9]"
                            maxLength={32}
                            inputMode="numeric"
                            value={details.taxId}
                            onChange={(event) => setTaxId(event.target.value)}
                            onBlur={() => {
                              if (details.taxId.trim() && !registered && !lookingUp) void lookUp();
                            }}
                          />
                          <Button
                            type="button"
                            className="btn-outline"
                            loading={lookingUp}
                            onClick={() => void lookUp()}
                          >
                            <MagnifyingGlass size={16} />
                            {t('organization.organizationSetup.lookUp')}
                          </Button>
                        </span>
                        <span className="text-xs font-normal opacity-60">
                          {registered
                            ? t('organization.organizationSetup.foundInTheRegister', {
                                status: registered.status ?? '',
                              })
                            : t('organization.organizationSetup.mstFillsTheName')}
                        </span>
                      </label>
                      {registerDown === details.taxId.trim() && !registered && (
                        <div role="status" className="alert alert-warning alert-soft text-sm">
                          {t('organization.organizationSetup.registerDown')}
                        </div>
                      )}
                      {/* From the register only: shown, never typed. */}
                      <dl className="grid gap-3 rounded-box border border-base-300 p-3 text-sm">
                        <div>
                          <dt className="text-xs opacity-60">
                            {t('organization.organizationSetup.companyLegalName')}
                          </dt>
                          <dd className="font-medium">
                            {registered ? (
                              details.legalName
                            ) : (
                              <span className="font-normal opacity-50">
                                {lookingUp
                                  ? t('organization.organizationSetup.lookingUpTheRegister')
                                  : registerDown
                                    ? t('organization.organizationSetup.filledBeforeApproval')
                                    : t('organization.organizationSetup.filledFromTheRegister')}
                              </span>
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs opacity-60">
                            {t('organization.organizationSetup.companyAddress')}
                          </dt>
                          <dd>
                            {registered ? (
                              (registered.address ?? (
                                <span className="opacity-50">
                                  {t('organization.organizationSetup.registerHasNoAddress')}
                                </span>
                              ))
                            ) : (
                              <span className="opacity-50">
                                {lookingUp
                                  ? t('organization.organizationSetup.lookingUpTheRegister')
                                  : registerDown
                                    ? t('organization.organizationSetup.filledBeforeApproval')
                                    : t('organization.organizationSetup.filledFromTheRegister')}
                              </span>
                            )}
                          </dd>
                        </div>
                      </dl>
                      <div className="rounded-box bg-base-200 p-3 text-sm font-normal">
                        <p className="font-medium">
                          {t('organization.organizationSetup.legalRepresentative')}: {holderName}
                        </p>
                        <p className="mt-1 opacity-70">
                          {t('organization.organizationSetup.youMustBeTheLegalRepresentative')}
                        </p>
                      </div>
                    </>
                  )}
                  <label className={field}>
                    {type === 'COMPANY'
                      ? t('organization.organizationSetup.brandName')
                      : t('organization.organizationSetup.organizationName')}
                    <input
                      className={input}
                      name="name"
                      required
                      minLength={2}
                      maxLength={160}
                      value={details.name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </label>
                  <label className={field}>
                    {t('organization.organizationSetup.organizationSlug')}
                    <input
                      className={cn(
                        input,
                        hint.tone === 'error' && 'input-error',
                        hint.tone === 'ok' && 'input-success',
                      )}
                      name="slug"
                      required
                      maxLength={SLUG_MAX_LENGTH + 10}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="your-business"
                      aria-describedby="organization-slug-hint"
                      aria-invalid={hint.tone === 'error' || undefined}
                      value={details.slug}
                      onChange={(event) => setSlug(event.target.value)}
                    />
                    <SlugHintLine id="organization-slug-hint" hint={hint} />
                  </label>
                  {suggestions.length > 0 && (
                    <div className="-mt-2 flex flex-wrap items-center gap-2 text-sm">
                      <span className="opacity-65">
                        {t('organization.organizationSetup.available')}
                      </span>
                      {suggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          className="btn btn-outline btn-xs font-mono"
                          onClick={() => setSlug(suggestion)}
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  )}
                  {type !== 'COMPANY' && verified && (
                    <div className="rounded-box bg-base-200 p-3 text-sm font-normal">
                      <p className="font-medium">
                        {t('organization.organizationSetup.verifiedOwner', {
                          name: verified.fullName ?? identity.user.fullName,
                          last4: verified.nationalIdLast4,
                        })}
                      </p>
                      <p className="mt-1 opacity-70">
                        {t('organization.organizationSetup.verifiedAtOnceWithYourIdentity')}
                      </p>
                    </div>
                  )}
                  {type !== 'COMPANY' && !verified && (
                    <>
                      <label className={field}>
                        {t('organization.organizationSetup.ownerRepresentativeFullName')}
                        <input
                          className={input}
                          name="representativeName"
                          required
                          minLength={2}
                          maxLength={160}
                          value={details.representativeName}
                          onChange={(event) => set('representativeName', event.target.value)}
                        />
                      </label>
                      <label className={field}>
                        {t('organization.organizationSetup.cccdNumber')}
                        <input
                          className={input}
                          name="nationalId"
                          inputMode="numeric"
                          pattern="[0-9]{12}"
                          maxLength={12}
                          required={!editing?.nationalIdLast4}
                          autoComplete="off"
                          placeholder={
                            editing?.nationalIdLast4
                              ? t('organization.organizationSetup.maskedCccd', {
                                  value: editing.nationalIdLast4,
                                })
                              : undefined
                          }
                          value={details.nationalId}
                          onChange={(event) =>
                            set('nationalId', event.target.value.replace(/\D/g, ''))
                          }
                        />
                        <span className="text-xs font-normal opacity-60">
                          {editing?.nationalIdLast4
                            ? t('organization.organizationSetup.leaveEmptyToKeepCccd')
                            : t('organization.organizationSetup.cccdIsCheckedByEkyc')}
                        </span>
                      </label>
                    </>
                  )}
                  <label className={field}>
                    {t('organization.organizationSetup.companyWebsite')}
                    <input
                      className={input}
                      name="website"
                      required
                      type="url"
                      pattern="https://.+"
                      maxLength={2048}
                      placeholder="https://your-business.vn"
                      value={details.website}
                      onChange={(event) => set('website', event.target.value)}
                    />
                  </label>
                  <label className={field}>
                    {t('organization.organizationSetup.termsOfUseUrl')}
                    <input
                      className={input}
                      name="termsUrl"
                      type="url"
                      required
                      pattern="https://.+"
                      maxLength={2048}
                      placeholder="https://your-business.vn/terms"
                      value={details.termsUrl}
                      onChange={(event) => set('termsUrl', event.target.value)}
                    />
                    <span className="text-xs font-normal opacity-60">
                      {t('organization.organizationSetup.termsOnTheSameDomain')}
                    </span>
                  </label>
                  <label className={field}>
                    {t('organization.organizationSetup.businessDescription')}
                    <textarea
                      className="textarea w-full font-normal"
                      name="description"
                      required
                      rows={3}
                      maxLength={1000}
                      value={details.description}
                      onChange={(event) => set('description', event.target.value)}
                    />
                    <span className="text-xs font-normal opacity-60">
                      {t('organization.organizationSetup.charactersUsed', {
                        count: details.description.length,
                      })}
                    </span>
                  </label>
                </fieldset>
                <Actions>
                  {back('details')}
                  <Button
                    type="submit"
                    className="btn-primary"
                    loading={lookingUp || checkingSites}
                    disabled={busy || slugBlocksContinue(hint)}
                  >
                    {t('organization.organizationSetup.continue')}
                  </Button>
                </Actions>
              </form>
            )}

            {key === 'phone' && (
              <>
                {phone ? (
                  <p className="text-sm">
                    {t('organization.organizationSetup.phoneVerifiedAs', { phone })}
                  </p>
                ) : (
                  <PhoneVerification />
                )}
                <Actions>
                  {back('phone')}
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!phone}
                    onClick={() => next('phone')}
                  >
                    {t('organization.organizationSetup.continue')}
                  </button>
                </Actions>
              </>
            )}

            {key === 'profile' && (
              <form onSubmit={continueProfile}>
                <p className="mb-4 text-sm opacity-70">
                  {t('organization.organizationSetup.yourNameAsOnYourCccd')}
                </p>
                <fieldset className="grid max-w-2xl gap-4 sm:grid-cols-2" disabled={busy}>
                  <label className={field}>
                    {t('organization.organizationSetup.lastName')}
                    <input
                      className={input}
                      name="lastName"
                      required
                      maxLength={80}
                      autoComplete="family-name"
                      value={profile.lastName}
                      onChange={(event) =>
                        setProfile((current) => ({ ...current, lastName: event.target.value }))
                      }
                    />
                  </label>
                  <label className={field}>
                    {t('organization.organizationSetup.firstName')}
                    <input
                      className={input}
                      name="firstName"
                      required
                      maxLength={80}
                      autoComplete="given-name"
                      value={profile.firstName}
                      onChange={(event) =>
                        setProfile((current) => ({ ...current, firstName: event.target.value }))
                      }
                    />
                  </label>
                </fieldset>
                <Actions>
                  {back('profile')}
                  <button className="btn btn-primary" disabled={busy}>
                    {t('organization.organizationSetup.continue')}
                  </button>
                </Actions>
              </form>
            )}

            {key === 'review' && (
              <>
                <dl className="divide-y divide-base-300 rounded-box border border-base-300 text-sm">
                  <Row label={t('organization.organizationSetup.organizationType')}>
                    {organizationTypeLabel(type)}
                  </Row>
                  <Row label={t('organization.organizationSetup.organizationName')}>
                    {details.name}
                  </Row>
                  <Row label={t('organization.organizationSetup.slug2')}>{details.slug}</Row>
                  {type === 'COMPANY' ? (
                    <>
                      <Row label={t('organization.organizationSetup.mst')}>{details.taxId}</Row>
                      <Row label={t('organization.organizationSetup.legalName')}>
                        {registered ? (
                          details.legalName
                        ) : (
                          <span className="opacity-60">
                            {t('organization.organizationSetup.filledBeforeApproval')}
                          </span>
                        )}
                      </Row>
                      {registered && details.address.trim() && (
                        <Row label={t('organization.organizationSetup.companyAddress')}>
                          {details.address}
                        </Row>
                      )}
                      <Row label={t('organization.organizationSetup.legalRepresentative')}>
                        {holderName}
                      </Row>
                    </>
                  ) : (
                    <>
                      <Row label={t('organization.organizationSetup.ownerRepresentative')}>
                        {verified?.fullName ?? details.representativeName}
                      </Row>
                      <Row label="CCCD">
                        {t('organization.organizationSetup.maskedCccd', {
                          value:
                            verified?.nationalIdLast4 ??
                            (details.nationalId
                              ? details.nationalId.slice(-4)
                              : (editing?.nationalIdLast4 ?? '')),
                        })}
                      </Row>
                    </>
                  )}
                  <Row label={t('organization.organizationSetup.companyWebsite')}>
                    {details.website}
                  </Row>
                  <Row label={t('organization.organizationSetup.termsOfUse')}>
                    {details.termsUrl}
                  </Row>
                  <Row label={t('organization.organizationSetup.description')}>
                    {details.description.trim()}
                  </Row>
                  {askPhone && <Row label={t('organization.organizationSetup.phone')}>{phone}</Row>}
                </dl>
                <p className="mt-4 text-sm opacity-80">
                  {editing
                    ? t('organization.organizationSetup.afterSave')
                    : verified && type !== 'COMPANY'
                      ? t('organization.organizationSetup.afterSubmitVerified')
                      : type === 'COMPANY'
                        ? t('organization.organizationSetup.afterSubmitCompany')
                        : t('organization.organizationSetup.afterSubmitHousehold')}
                </p>
                <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm mt-0.5"
                    checked={agreed}
                    disabled={busy}
                    onChange={(event) => setAgreed(event.target.checked)}
                  />
                  <span>
                    {t('organization.organizationSetup.iAgreeToThe')}{' '}
                    <Link to="/terms" target="_blank" className="link">
                      {t('organization.organizationSetup.octapTerms')}
                    </Link>
                  </span>
                </label>
                <Actions>
                  {back('review')}
                  <Button
                    className="btn-primary"
                    loading={busy}
                    disabled={!agreed || !phone}
                    onClick={submit}
                  >
                    {editing
                      ? t('organization.organizationSetup.saveChanges')
                      : t('organization.organizationSetup.finish')}
                  </Button>
                </Actions>
              </>
            )}
          </Step>
        ))}
      </ol>
    </section>
  );
}

/**
 * One step on the vertical bar: a numbered marker (a check once done), the line down to the
 * next step, a header, and the collapsible body. A finished step's header reopens it.
 */
function Step({
  index,
  title,
  state,
  summary,
  last,
  onReopen,
  children,
}: {
  index: number;
  title: string;
  state: 'done' | 'current' | 'upcoming';
  summary: ReactNode;
  last: boolean;
  onReopen?: () => void;
  children: ReactNode;
}) {
  const open = state === 'current';
  const bodyId = `organization-step-${index}`;
  const heading = (
    <>
      <span className={cn('block font-semibold', state === 'upcoming' && 'opacity-50')}>
        {title}
      </span>
      {state === 'done' && summary && (
        <span className="mt-0.5 block truncate text-sm font-normal opacity-65">{summary}</span>
      )}
    </>
  );

  return (
    <li className="relative flex gap-4" aria-current={open ? 'step' : undefined}>
      {!last && (
        <span
          aria-hidden
          className={cn(
            'absolute top-9 bottom-1 left-4 w-0.5 -translate-x-1/2 rounded-full bg-base-300',
            state === 'done' && 'bg-primary',
          )}
        />
      )}
      <span
        aria-hidden
        className={cn(
          'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors',
          {
            'border-primary bg-primary text-primary-content': state === 'done',
            'border-primary bg-base-100 text-primary': state === 'current',
            'border-base-300 bg-base-100 text-base-content/50': state === 'upcoming',
          },
        )}
      >
        {state === 'done' ? <Check size={16} weight="bold" /> : index + 1}
      </span>

      <div className={cn('min-w-0 flex-1', !last && 'pb-8')}>
        <h3 className="min-h-8 pt-1">
          {state === 'done' && onReopen ? (
            <button
              type="button"
              className="group w-full rounded-field text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-expanded={false}
              aria-controls={bodyId}
              onClick={onReopen}
            >
              {heading}
              <span className="mt-1 block text-xs font-medium text-primary group-hover:underline">
                {t('organization.organizationSetup.edit')}
              </span>
            </button>
          ) : (
            heading
          )}
        </h3>
        {/* The body is always in the page, so the header's aria-controls always points at it.
            Closed, it is hidden and empty (the step's values live in state); opening animates in. */}
        <div
          id={bodyId}
          hidden={!open}
          className="grid grid-rows-[1fr] opacity-100 transition-[grid-template-rows,opacity] duration-300 ease-out starting:grid-rows-[0fr] starting:opacity-0"
        >
          {open && (
            <div className="min-h-0 overflow-hidden">
              <div className="pt-4">{children}</div>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function TypeCard({
  selected,
  onSelect,
  title,
  subtitle,
  audience,
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  subtitle: string;
  audience: string[];
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'relative flex flex-col overflow-hidden rounded-box border-2 border-base-300 text-left transition-[border-color,box-shadow] outline-none hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        selected && 'border-primary shadow-md',
      )}
    >
      <div className="bg-primary p-4 pr-12 text-primary-content">
        <span className="block text-base font-bold">{title}</span>
        <span className="mt-1 block text-xs opacity-90">{subtitle}</span>
      </div>
      {selected && (
        <span
          aria-hidden
          className="absolute top-3 right-3 flex size-6 items-center justify-center rounded-full bg-primary-content text-primary"
        >
          <Check size={14} weight="bold" />
        </span>
      )}
      <div className="flex-1 p-4 text-sm">
        <span className="block opacity-70">{t('organization.organizationSetup.for')}</span>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          {audience.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </button>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex justify-end gap-3">{children}</div>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-[14rem_1fr] sm:gap-4">
      <dt className="opacity-65">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
