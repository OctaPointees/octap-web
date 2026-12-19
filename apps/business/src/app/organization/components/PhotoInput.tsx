import { useEffect, useMemo, useState } from 'react';
import { notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { downscalePhoto } from '../data/verification';

/** One side of a CCCD: chosen or taken, shrunk to what eKYC reads, with a preview. */
export function PhotoInput({
  label,
  file,
  onChange,
}: {
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  // The preview is the parent's photo: it goes when the photo is replaced or cleared (a reset, a new
  // try), and when the page closes.
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  const [preparing, setPreparing] = useState(false);
  return (
    <label className="flex flex-col gap-2 text-sm font-medium">
      {label}
      <span className="flex aspect-8/5 items-center justify-center overflow-hidden rounded-field border border-dashed border-base-300 bg-base-200/60">
        {preview ? (
          <img
            src={preview}
            alt={t('organization.verificationPage.cccdSide', { side: label })}
            className="size-full object-cover"
          />
        ) : (
          <span className="font-normal opacity-60">
            {t('organization.verificationPage.chooseOrTakeAPhoto')}
          </span>
        )}
      </span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="file-input file-input-sm w-full font-normal"
        disabled={preparing}
        onChange={async (event) => {
          const input = event.target;
          const chosen = input.files?.[0] ?? null;
          if (!chosen) {
            onChange(null);
            return;
          }
          setPreparing(true);
          try {
            // A phone photo is shrunk to what eKYC reads, so it fits the 8 MB and 40 MP limits.
            const next = await downscalePhoto(chosen);
            if (next.size > 8 * 1024 * 1024) {
              notify.error(
                new Error(t('organization.verificationPage.useAPhotoOf8MbOrLess')),
                t('organization.verificationPage.thatPhotoIsTooLarge'),
              );
              input.value = '';
              return;
            }
            onChange(next);
          } catch (cause) {
            notify.error(cause, t('organization.verificationPage.thePhotoCouldNotBeRead'));
            input.value = '';
          } finally {
            setPreparing(false);
          }
        }}
      />
      {file && <span className="truncate text-xs font-normal opacity-60">{file.name}</span>}
    </label>
  );
}
