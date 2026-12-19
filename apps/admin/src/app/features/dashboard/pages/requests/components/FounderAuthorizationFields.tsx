import { t } from '@octap/shared/i18n';
import type { FounderPapers } from '../founderPapers';

/**
 * Approving a company's founder change: whether the new founder is its legal representative, or acts
 * under an authorization letter, whose dates then replace the old founder's.
 */
export function FounderAuthorizationFields({
  value,
  onChange,
  disabled,
}: {
  value: FounderPapers;
  onChange: (value: FounderPapers) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-2 text-sm" disabled={disabled}>
      <legend className="mb-2 font-semibold">{t('requests.founderAuthorization.title')}</legend>
      {(['REPRESENTATIVE', 'LETTER'] as const).map((kind) => (
        <label key={kind} className="flex cursor-pointer items-start gap-2">
          <input
            type="radio"
            name="founder-authorization"
            className="radio radio-sm mt-0.5"
            checked={value.kind === kind}
            onChange={() => onChange({ ...value, kind })}
          />
          <span>
            {kind === 'LETTER'
              ? t('requests.founderAuthorization.letter')
              : t('requests.founderAuthorization.representative')}
          </span>
        </label>
      ))}
      {value.kind === 'LETTER' && (
        <div className="grid grid-cols-2 gap-2">
          {(['signedOn', 'expiresOn'] as const).map((key) => (
            <label key={key} className="flex flex-col gap-1">
              {t(`requests.founderAuthorization.${key}`)}
              <input
                type="date"
                className="input input-sm w-full"
                value={value[key]}
                onChange={(event) => onChange({ ...value, [key]: event.target.value })}
              />
            </label>
          ))}
          <p className="col-span-2 text-xs opacity-60">{t('requests.founderAuthorization.hint')}</p>
        </div>
      )}
    </fieldset>
  );
}
