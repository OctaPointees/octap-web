import { useState } from 'react';
import { Scan } from 'phosphor-react';
import { t } from '@octap/shared/i18n';
import type { CardCheck } from '../data/verification';
import { CardCheckAlert } from './CardCheckAlert';
import { CardScanner } from './CardScanner';
import { PhotoInput } from './PhotoInput';

/**
 * Step 2 of eKYC: the two sides of the CCCD, scanned with the camera (`CardScanner`) or chosen one by
 * one, then what the card check found in them, if they won't do. Used by the organization's eKYC and
 * the person's own (founder change).
 */
export function CardPhotos({
  front,
  back,
  onChange,
  cardCheck,
  busy,
  onContinue,
}: {
  front: File | null;
  back: File | null;
  /** A side was chosen, scanned or cleared; the other is left out. */
  onChange: (photos: { front?: File | null; back?: File | null }) => void;
  cardCheck: CardCheck | null;
  busy: boolean;
  onContinue: () => void;
}) {
  const [scanning, setScanning] = useState(false);
  return (
    <>
      <p className="text-sm opacity-70">{t('organization.verificationPage.photosOfBothSides')}</p>
      {scanning ? (
        <CardScanner
          onCancel={() => setScanning(false)}
          onDone={(scannedFront, scannedBack) => {
            setScanning(false);
            onChange({ front: scannedFront, back: scannedBack });
          }}
        />
      ) : (
        <>
          <button
            type="button"
            className="btn btn-outline btn-sm w-fit"
            onClick={() => setScanning(true)}
          >
            <Scan size={16} /> {t('organization.cardScanner.scanWithCamera')}
          </button>
          <div className="grid gap-4 sm:grid-cols-2">
            <PhotoInput
              label={t('organization.verificationPage.front')}
              file={front}
              onChange={(file) => onChange({ front: file })}
            />
            <PhotoInput
              label={t('organization.verificationPage.back')}
              file={back}
              onChange={(file) => onChange({ back: file })}
            />
          </div>
        </>
      )}
      {!scanning && cardCheck && !cardCheck.readable && (
        <CardCheckAlert check={cardCheck} busy={busy} onContinue={onContinue} />
      )}
    </>
  );
}
