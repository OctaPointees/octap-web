import { t } from '@octap/shared/i18n';

/**
 * The reason every program request carries: for the System Admin who reviews it, or, for a change
 * that applies without review, for the organization's audit log.
 */
export function ReasonField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {t('settings.programSettings.reasonKeptInTheAuditLog')}
      <textarea
        className="textarea w-full font-normal"
        rows={2}
        maxLength={1000}
        required
        placeholder={t('settings.programSettings.forExampleLaunchingTheProgramAt')}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
