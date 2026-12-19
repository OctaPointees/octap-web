import { useState } from 'react';
import { ShieldCheck } from 'phosphor-react';
import { Button, notify } from '@octap/shared/components';
import { dateFormat, t } from '@octap/shared/i18n';
import { useConsents } from '../hooks/useConsents';
import type { ConsentPurpose, OrganizationVerification } from '../data/verification';

/** One purpose to agree to: what it is, who sees the data, and for how long. */
export function ConsentCheck({
  purpose,
  checked,
  onChange,
}: {
  purpose: ConsentPurpose;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <input
        type="checkbox"
        className="checkbox checkbox-sm mt-0.5"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <span className="font-medium">{t(`organization.consents.${purpose}.label`)}</span>
        <span className="mt-0.5 block opacity-70">
          {t(`organization.consents.${purpose}.detail`)}
        </span>
      </span>
    </label>
  );
}

/** The consents for this organization, each with when it was given and a way to withdraw it. */
export function ConsentList({
  organizationId,
  state,
}: {
  organizationId: string;
  state: OrganizationVerification;
}) {
  const save = useConsents(organizationId);
  const [busy, setBusy] = useState<ConsentPurpose | null>(null);
  // No photos are kept for a review any more: an old consent to it is listed only to withdraw it.
  const purposes = (
    (state.organizationType === 'COMPANY'
      ? ['CERTIFICATE', 'BIOMETRIC_CHECK', 'REVIEW_PHOTOS']
      : ['BIOMETRIC_CHECK', 'REVIEW_PHOTOS']) as ConsentPurpose[]
  ).filter((purpose) => purpose !== 'REVIEW_PHOTOS' || !!state.consents.REVIEW_PHOTOS);
  if (!purposes.some((purpose) => state.consents[purpose])) return null;

  const withdraw = async (purpose: ConsentPurpose) => {
    setBusy(purpose);
    try {
      await save({ [purpose]: false });
      notify.success(t('organization.consents.withdrawn'));
    } catch (cause) {
      notify.error(cause, t('organization.consents.couldNotSave'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="grid gap-3 rounded-box border border-base-300 p-5 text-sm">
      <h2 className="flex items-center gap-2 font-semibold">
        <ShieldCheck size={18} /> {t('organization.consents.title')}
      </h2>
      <p className="opacity-70">{t('organization.consents.intro')}</p>
      <ul className="grid gap-2">
        {purposes.map((purpose) => {
          const consent = state.consents[purpose];
          return (
            <li key={purpose} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {t(`organization.consents.${purpose}.label`)}
                <span className="block text-xs opacity-60">
                  {consent
                    ? t('organization.consents.given', {
                        date: dateFormat({ dateStyle: 'medium' }).format(new Date(consent.givenAt)),
                      })
                    : t('organization.consents.notGiven')}
                </span>
              </span>
              {consent && (
                <Button
                  className="btn-ghost btn-xs"
                  loading={busy === purpose}
                  disabled={busy !== null}
                  onClick={() => void withdraw(purpose)}
                >
                  {t('organization.consents.withdraw')}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
