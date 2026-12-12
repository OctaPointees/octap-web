import { CloudSlash, Flask, HourglassMedium, WarningOctagon, XCircle } from 'phosphor-react';
import type { ComponentType, KeyboardEvent, MouseEvent } from 'react';
import { SealCheck } from './SealCheck';
import { cn } from '../utils';
import { EVIDENCE_STATES, type EvidenceState, type EvidenceTone } from './model';
import { t } from '../i18n';

/** One icon per state, so a state reads without colour. */
export const STATE_ICONS: Record<
  EvidenceState,
  ComponentType<{
    size?: number;
    weight?: 'bold' | 'duotone' | 'fill';
    className?: string;
    'aria-hidden'?: boolean;
  }>
> = {
  confirmed: SealCheck,
  matches: SealCheck,
  pending: HourglassMedium,
  failed: XCircle,
  mismatch: WarningOctagon,
  unavailable: CloudSlash,
  sandbox: Flask,
};

/** Written out in full so Tailwind finds every class. */
export const TONE_BADGE: Record<EvidenceTone, string> = {
  sealed: 'badge-secondary',
  success: 'badge-success',
  info: 'badge-info',
  error: 'badge-error',
  warning: 'badge-warning',
  neutral: 'badge-ghost',
};

/** A state as a badge: its icon and its words. Not clickable; the marker is. */
export function EvidenceStateBadge({
  state,
  className,
}: {
  state: EvidenceState;
  className?: string;
}) {
  const info = EVIDENCE_STATES[state];
  const StateIcon = STATE_ICONS[state];
  return (
    <span
      className={cn(
        'badge badge-soft gap-1 whitespace-nowrap font-medium',
        TONE_BADGE[info.tone],
        className,
      )}
    >
      <StateIcon size={14} weight="bold" aria-hidden />
      {info.label}
    </span>
  );
}

/** Rows often open something themselves: the marker's click and keys stay with the marker. */
const own = (event: MouseEvent | KeyboardEvent) => event.stopPropagation();

/**
 * The small marker a list row or a figure shows where a ledger record backs it. It opens the
 * evidence view. Leaving it off is how a screen says "nothing here goes to the ledger".
 *
 * `compact` keeps only the icon, for tight places; the words stay in its accessible name and title.
 * While the state is still being read, pass `state={null}`.
 */
export function EvidenceMarker({
  state,
  onOpen,
  compact = false,
  className,
}: {
  state: EvidenceState | null;
  onOpen: () => void;
  compact?: boolean;
  className?: string;
}) {
  if (!state)
    return (
      <span
        className={cn('badge badge-ghost badge-sm gap-1 whitespace-nowrap opacity-60', className)}
      >
        <span className="loading loading-spinner size-3" aria-hidden />
        {!compact && t('evidence.evidenceMarker.verifying')}
        {compact && <span className="sr-only">{t('evidence.evidenceMarker.verifying')}</span>}
      </span>
    );
  const info = EVIDENCE_STATES[state];
  const StateIcon = STATE_ICONS[state];
  return (
    <button
      type="button"
      className={cn(
        'badge badge-soft badge-sm cursor-pointer gap-1 whitespace-nowrap font-medium transition-[filter] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2',
        TONE_BADGE[info.tone],
        className,
      )}
      aria-label={t('evidence.evidenceMarker.labelShowTheEvidence', {
        label: info.label,
      })}
      title={t('evidence.evidenceMarker.labelShowTheEvidence', {
        label: info.label,
      })}
      onClick={(event) => {
        own(event);
        onOpen();
      }}
      onKeyDown={own}
    >
      <StateIcon size={14} weight="bold" aria-hidden />
      {!compact && info.label}
    </button>
  );
}
