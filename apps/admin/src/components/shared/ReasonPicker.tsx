import { useId, type ReactNode } from 'react';
import { cn } from '@octap/shared/utils';
import { t } from '@octap/shared/i18n';
import { REASON_NOTE_MAX_LENGTH } from '@/utils/reasons';

/**
 * A reason picked from a list, then a note: one radio per reason, a hint under the list (who reads
 * what), and the note, which `OTHER` needs. Nothing is picked at first, so no default is sent by
 * mistake.
 */
export function ReasonPicker<C extends string>({
  reasons,
  label,
  value,
  onChange,
  note,
  onNoteChange,
  hint,
  disabled,
}: {
  reasons: readonly C[];
  label: (code: C) => string;
  value: C | null;
  onChange: (code: C) => void;
  note: string;
  onNoteChange: (note: string) => void;
  /** Under the list: who reads the reason and the note. */
  hint?: ReactNode;
  disabled?: boolean;
}) {
  const name = useId();
  const noteId = useId();
  const needsNote = value === 'OTHER';
  return (
    // Two columns of reasons where there is room (a dialog), one in a narrow side column.
    <div className="@container flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2" disabled={disabled}>
        <legend className="mb-2 font-medium">{t('components.reasonPicker.reason')}</legend>
        <div className="grid gap-2 @md:grid-cols-2">
          {reasons.map((code) => (
            <label
              key={code}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-box border px-3 py-2 text-sm',
                value === code ? 'border-primary bg-primary/5' : 'border-base-300',
              )}
            >
              <input
                type="radio"
                className="radio radio-sm radio-primary"
                name={name}
                value={code}
                checked={value === code}
                onChange={() => onChange(code)}
              />
              {label(code)}
            </label>
          ))}
        </div>
        {hint && <p className="text-xs opacity-70">{hint}</p>}
      </fieldset>
      <label className="flex flex-col gap-2" htmlFor={noteId}>
        <span className="font-medium">
          {needsNote
            ? t('components.reasonPicker.note')
            : t('components.reasonPicker.noteOptional')}
        </span>
        <textarea
          id={noteId}
          className="textarea min-h-20 w-full"
          value={note}
          maxLength={REASON_NOTE_MAX_LENGTH}
          disabled={disabled}
          required={needsNote}
          onChange={(event) => onNoteChange(event.target.value)}
        />
        <span className="text-xs opacity-70">
          {t('components.reasonPicker.noteCount', {
            n: note.trim().length,
            max: REASON_NOTE_MAX_LENGTH,
          })}
        </span>
      </label>
    </div>
  );
}
