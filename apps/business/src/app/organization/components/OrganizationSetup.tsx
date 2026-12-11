import { Check } from 'phosphor-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { cn } from '@/utils/cn';
import { organizationRequestsKey } from '../hooks/useOrganizationRequests';
import { useAuth } from '@octap/shared/authentication';
import { useOrganizationAction } from '../hooks/useOrganizationAction';
import type { OrganizationType } from '@octap/internal-sdk';
import { unwrap } from '@octap/shared/authentication';
import { organizationTypeLabel } from '../utils';
import { useSlugCheck } from '../hooks/useSlugCheck';
import {
  normalizeSlug,
  slugBlocksContinue,
  slugFromName,
  slugHint,
  slugSuggestions,
  SLUG_MAX_LENGTH,
} from '../slug';
import { SlugHintLine } from './SlugHintLine';
import { Button } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';

const initialDetails = (fullName: string) => ({
  name: '',
  slug: '',
  representativeName: fullName,
  legalName: '',
  taxId: '',
  nationalId: '',
});

const STEPS = () =>
  [
    t('organization.organizationSetup.step1ChooseTheTypeOf'),
    t('organization.organizationSetup.step2CompleteTheRegistrationForm'),
    t('organization.organizationSetup.step3ReviewYourInformation'),
  ] as const;
type StepIndex = 0 | 1 | 2;

const field = 'flex flex-col gap-1.5 text-sm font-medium';
const input = 'input w-full font-normal';

/**
 * Create an organization in three steps on a vertical step bar. Only the current step is open;
 * finished steps collapse to a summary and reopen from their header. Later steps open only
 * through Continue, so the form's own validation always runs before the review.
 */
export function OrganizationSetup() {
  const { identity } = useAuth();
  const { run, busy } = useOrganizationAction();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [type, setType] = useState<OrganizationType>();
  const [step, setStep] = useState<StepIndex>(0);
  const [details, setDetails] = useState(() => initialDetails(identity?.user.fullName ?? ''));
  // The slug follows the name until the person types one of their own.
  const [slugEdited, setSlugEdited] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const slug = normalizeSlug(details.slug);
  const { check, failed, rateLimited } = useSlugCheck(slug, details.name);
  const hint = slugHint(slug, check, { failed, rateLimited });
  const suggestions = slugSuggestions(slug, check);
  if (!identity) return null;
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
  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (slugBlocksContinue(hint)) return;
    set('slug', slug);
    setStep(2);
  }
  function submit() {
    if (!type || !agreed) return;
    const input = {
      name: details.name.trim(),
      slug,
      organizationType: type,
      ...(type === 'COMPANY'
        ? { legalName: details.legalName.trim(), taxId: details.taxId.trim() }
        : {
            representativeName: details.representativeName.trim(),
            ...(details.nationalId ? { nationalId: details.nationalId } : {}),
          }),
    };
    run(
      async (api) => {
        await unwrap(api.console.apply(input));
      },
      t('organization.organizationSetup.organizationRequestSubmittedForApproval'),
      // run() shows its success toast, which stays up across the redirect.
      () => {
        void queryClient.invalidateQueries({ queryKey: organizationRequestsKey });
        navigate('/organizations');
      },
    );
  }

  const summaries: Record<StepIndex, ReactNode> = {
    0: type ? organizationTypeLabel(type) : null,
    1: details.name ? `${details.name.trim()} (${slug})` : null,
    2: null,
  };

  return (
    <section
      aria-label={t('organization.organizationSetup.createAnOrganization')}
      className="space-y-6"
    >
      <ol aria-label={t('organization.organizationSetup.organizationSetupProgress')}>
        {STEPS().map((title, index) => {
          const i = index as StepIndex;
          return (
            <Step
              key={title}
              index={i}
              title={title}
              state={i < step ? 'done' : i === step ? 'current' : 'upcoming'}
              summary={summaries[i]}
              last={i === STEPS().length - 1}
              onReopen={busy ? undefined : () => setStep(i)}
            >
              {i === 0 && (
                <>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TypeCard
                      selected={type === 'INDIVIDUAL_HOUSEHOLD'}
                      onSelect={() => select('INDIVIDUAL_HOUSEHOLD')}
                      title={t('organization.organizationSetup.individualHouseholdBusiness')}
                      subtitle={t('organization.organizationSetup.cccdCanBeAddedOrUpdated')}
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
                      subtitle={t('organization.organizationSetup.businessRegistrationTaxNumber')}
                      audience={[t('organization.organizationSetup.audienceCompanies')]}
                    />
                  </div>
                  <Actions>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!type}
                      onClick={() => setStep(1)}
                    >
                      {t('organization.organizationSetup.continue')}
                    </button>
                  </Actions>
                </>
              )}

              {i === 1 && (
                <form onSubmit={review}>
                  <fieldset className="grid max-w-2xl gap-4" disabled={busy}>
                    <p className="text-sm opacity-70">{organizationTypeLabel(type)}</p>
                    <label className={field}>
                      {t('organization.organizationSetup.organizationName')}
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
                    {type === 'COMPANY' ? (
                      <>
                        <label className={field}>
                          {t('organization.organizationSetup.companyLegalName')}
                          <input
                            className={input}
                            name="legalName"
                            required
                            minLength={2}
                            maxLength={160}
                            value={details.legalName}
                            onChange={(event) => set('legalName', event.target.value)}
                          />
                        </label>
                        <label className={field}>
                          {t('organization.organizationSetup.businessRegistrationTaxNumber')}
                          <input
                            className={input}
                            name="taxId"
                            required
                            pattern="[A-Za-z0-9][A-Za-z0-9-]{1,30}[A-Za-z0-9]"
                            maxLength={32}
                            value={details.taxId}
                            onChange={(event) => set('taxId', event.target.value)}
                          />
                        </label>
                      </>
                    ) : (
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
                          {t('organization.organizationSetup.cccdNumberOptional')}
                          <input
                            className={input}
                            name="nationalId"
                            inputMode="numeric"
                            pattern="[0-9]{12}"
                            maxLength={12}
                            autoComplete="off"
                            value={details.nationalId}
                            onChange={(event) => set('nationalId', event.target.value)}
                          />
                        </label>
                        <p className="text-sm opacity-65">
                          {t('organization.organizationSetup.youCanAddOrUpdateCccd')}
                        </p>
                      </>
                    )}
                  </fieldset>
                  <Actions>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      disabled={busy}
                      onClick={() => setStep(0)}
                    >
                      {t('organization.organizationSetup.back')}
                    </button>
                    <button className="btn btn-primary" disabled={busy || slugBlocksContinue(hint)}>
                      {t('organization.organizationSetup.continue')}
                    </button>
                  </Actions>
                </form>
              )}

              {i === 2 && (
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
                        <Row label={t('organization.organizationSetup.legalName')}>
                          {details.legalName}
                        </Row>
                        <Row
                          label={t('organization.organizationSetup.businessRegistrationTaxNumber')}
                        >
                          {details.taxId}
                        </Row>
                      </>
                    ) : (
                      <>
                        <Row label={t('organization.organizationSetup.ownerRepresentative')}>
                          {details.representativeName}
                        </Row>
                        <Row label="CCCD">
                          {details.nationalId
                            ? t('organization.organizationSetup.valueNotVerified', {
                                value: details.nationalId.slice(-4),
                              })
                            : t('organization.organizationSetup.notProvided')}
                        </Row>
                      </>
                    )}
                  </dl>
                  <p className="mt-4 text-sm opacity-80">
                    {t('organization.organizationSetup.octapMustApproveThisRequestBefore')}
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
                    <button
                      type="button"
                      className="btn btn-ghost"
                      disabled={busy}
                      onClick={() => setStep(1)}
                    >
                      {t('organization.organizationSetup.back')}
                    </button>
                    <Button
                      className="btn-primary"
                      loading={busy}
                      disabled={!agreed}
                      onClick={submit}
                    >
                      {t('organization.organizationSetup.submit')}
                    </Button>
                  </Actions>
                </>
              )}
            </Step>
          );
        })}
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
  index: StepIndex;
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
