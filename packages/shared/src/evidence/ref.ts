/**
 * Which evidence a link opens: `?evidence=<kind>[:<id>[:<id>]]`. A screen's marker, a notification
 * and a pasted link all open the same view this way, and a new kind of evidence is one more case
 * here and in each portal's reader.
 *
 * Plain functions with no React and no relative imports, so `node --test` can check them.
 */
export type EvidenceRef =
  | { kind: 'transaction'; transactionId: string }
  | { kind: 'balance'; memberId: string }
  | { kind: 'voucher'; voucherId: string }
  | { kind: 'memberVoucher'; memberId: string; voucherOwnershipId: string }
  | { kind: 'program' }
  | { kind: 'budget' }
  | { kind: 'topUp'; topUpId: string };

export type EvidenceKind = EvidenceRef['kind'];

/** The search parameter that holds the open evidence. */
export const EVIDENCE_PARAM = 'evidence';

export function formatEvidenceRef(ref: EvidenceRef): string {
  switch (ref.kind) {
    case 'transaction':
      return `transaction:${ref.transactionId}`;
    case 'balance':
      return `balance:${ref.memberId}`;
    case 'voucher':
      return `voucher:${ref.voucherId}`;
    case 'memberVoucher':
      return `memberVoucher:${ref.memberId}:${ref.voucherOwnershipId}`;
    case 'topUp':
      return `topUp:${ref.topUpId}`;
    default:
      return ref.kind;
  }
}

/** Ids are UUIDs; anything else is a mistyped or tampered link. */
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The ref a link names, or null when it names nothing this portal can show. */
export function parseEvidenceRef(value: string | null | undefined): EvidenceRef | null {
  if (!value) return null;
  const [kind, ...ids] = value.split(':');
  if (!ids.every((id) => ID.test(id))) return null;
  const [first, second] = ids;
  switch (kind) {
    case 'transaction':
      return ids.length === 1 ? { kind, transactionId: first } : null;
    case 'balance':
      return ids.length === 1 ? { kind, memberId: first } : null;
    case 'voucher':
      return ids.length === 1 ? { kind, voucherId: first } : null;
    case 'memberVoucher':
      return ids.length === 2 ? { kind, memberId: first, voucherOwnershipId: second } : null;
    case 'topUp':
      return ids.length === 1 ? { kind, topUpId: first } : null;
    case 'program':
    case 'budget':
      return ids.length === 0 ? { kind } : null;
    default:
      return null;
  }
}
