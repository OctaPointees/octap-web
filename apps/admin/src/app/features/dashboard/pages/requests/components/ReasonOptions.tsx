import { useState } from 'react';
import { t } from '@octap/shared/i18n';
import { cn } from '@octap/shared/utils';
import { REASONS, type ReasonList } from './reasonLists';

/**
 * The reason of a decision, picked from a short list, or "Khác" to write one. What is sent is the
 * picked reason's words, in the console's language, or the text written. `onChange` gets '' until
 * one is chosen (or while "Khác" is empty).
 */
export function ReasonOptions({
  list,
  label,
  onChange,
  disabled = false,
  extra = [],
}: {
  list: ReasonList;
  label: string;
  onChange: (reason: string) => void;
  disabled?: boolean;
  /** Reasons from another list offered first, as when one form both approves and sends back. */
  extra?: ReasonList[];
}) {
  const keys = [...extra.flatMap((other) => REASONS[other]), ...REASONS[list]];
  const [picked, setPicked] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const name = `reason-${list}`;
  const pick = (key: string) => {
    setPicked(key);
    onChange(key === 'other' ? other.trim() : t(`requests.reasons.${key}`));
  };
  return (
    <fieldset className="flex flex-col gap-1.5" disabled={disabled}>
      <legend className="mb-1 font-semibold">{label}</legend>
      {[...keys, 'other'].map((key) => (
        <label
          key={key}
          className={cn(
            'flex cursor-pointer items-start gap-2 rounded-field px-2 py-1.5 text-sm hover:bg-base-200',
            picked === key && 'bg-base-200',
          )}
        >
          <input
            type="radio"
            className="radio radio-sm mt-0.5"
            name={name}
            checked={picked === key}
            onChange={() => pick(key)}
          />
          <span>
            {key === 'other' ? t('requests.reasons.other') : t(`requests.reasons.${key}`)}
          </span>
        </label>
      ))}
      {picked === 'other' && (
        <textarea
          className="textarea mt-1 block min-h-20 w-full text-sm"
          maxLength={1000}
          autoFocus
          value={other}
          placeholder={t('requests.reasons.otherPlaceholder')}
          onChange={(event) => {
            setOther(event.target.value);
            onChange(event.target.value.trim());
          }}
        />
      )}
    </fieldset>
  );
}
