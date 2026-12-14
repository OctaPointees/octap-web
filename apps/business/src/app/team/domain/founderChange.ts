import type {
  ConsoleFounderChangeFounderChangeResponse,
  ConsoleFounderChangePersonVerificationResponse,
} from '@octap/internal-sdk';

/** The organization's newest founder change, or null (Core's `FounderChange`). */
export type FounderChange = NonNullable<ConsoleFounderChangeFounderChangeResponse>;
/** The person's own identity check (Core's `PersonVerification`). */
export type PersonVerification = ConsoleFounderChangePersonVerificationResponse;

/** Core's limits for the documents of a founder change. */
export const FOUNDER_CHANGE_MAX_DOCUMENTS = 5;
export const FOUNDER_CHANGE_MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const FOUNDER_CHANGE_DOCUMENT_TYPES = 'application/pdf,image/jpeg,image/png,image/webp';

/** Whether a founder change is still going: waiting for OctaP, or for the new founder's eKYC. */
export const isOpen = (change: FounderChange | null | undefined): boolean =>
  change?.state === 'PENDING' || change?.state === 'AWAITING_VERIFICATION';

/**
 * What the signed-in Owner may do about the founder change, by the rules Core enforces:
 * - ask for one when none is going: the founder for any other Owner, another Owner when the founder
 *   can't (for themself or someone else);
 * - object, as the founder, to one another Owner asked for, while OctaP hasn't decided;
 * - cancel one that hasn't applied, as the Owner who asked or the founder;
 * - verify their identity, as the new founder, when eKYC hasn't verified them yet.
 */
export function founderChangeActions(
  change: FounderChange | null | undefined,
  me: string | undefined,
  founderId: string | null,
) {
  const open = isOpen(change) ? change! : null;
  const iAmFounder = !!me && me === founderId;
  return {
    canAsk: !open,
    canObject: !!open && iAmFounder && open.state === 'PENDING' && !open.requestedByFounder,
    canCancel: !!open && !!me && (me === open.requestedBy.id || iAmFounder),
    mustVerify: !!open && open.newFounder.id === me && !open.newFounderVerified,
  };
}

/** The Owners who may become the founder: active Owners other than the founder. */
export function founderCandidates<
  T extends { id: string; persona: string; status: string; founder: boolean },
>(members: T[] | undefined): T[] {
  return (members ?? []).filter(
    (member) =>
      member.persona === 'BUSINESS_OWNER' && member.status === 'ACTIVE' && !member.founder,
  );
}

/** Why a document was refused before sending it, or null when it can go. */
export function documentProblem(file: { size: number; type: string }): 'type' | 'size' | null {
  if (!FOUNDER_CHANGE_DOCUMENT_TYPES.split(',').includes(file.type)) return 'type';
  if (file.size > FOUNDER_CHANGE_MAX_DOCUMENT_BYTES) return 'size';
  return null;
}
