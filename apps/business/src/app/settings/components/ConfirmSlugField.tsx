import { FormField, TextInput } from '@/components/shared/Controls';
import { t } from '@octap/shared/i18n';

/**
 * The organization's slug typed exactly, AWS-style, before a change that applies without review.
 * Core checks the same text, so this only spares a round trip.
 */
export function ConfirmSlugField({
  slug,
  value,
  onChange,
}: {
  slug: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormField
      label={
        <>
          {t('settings.programSettings.type')}{' '}
          <code className="rounded bg-base-200 px-1 font-mono">{slug}</code>{' '}
          {t('settings.programSettings.toConfirm')}
        </>
      }
      hint={t('settings.programSettings.thisAppliesWithoutReview')}
    >
      <TextInput
        className="w-full font-mono"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={value !== '' && value !== slug}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FormField>
  );
}
