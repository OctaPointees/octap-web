import type { PlatformVerification } from '@octap/internal-sdk';

/**
 * What OctaP's own checks say about an identity check before a System Admin looks: each thing the
 * machine can compare (what was typed against what eKYC, the certificate and OCR read; the scores
 * against the eKYC service's thresholds), with a verdict. What it cannot decide is left to the
 * reviewer, who checks it by hand (`manualSteps`).
 */

export type CheckState = 'pass' | 'warn' | 'fail' | 'unknown';
export type CheckGroup = 'person' | 'company' | 'account';

export interface MachineCheck {
  id: string;
  group: CheckGroup;
  state: CheckState;
  /** i18n key of the check's title, under `dashboard.verifications.machine.checks`. */
  title: string;
  /** What was compared, when two values were: what was typed or kept, and what was read. */
  compared?: { expected: string | null; found: string | null };
  /** A score against its threshold(s), 0 to 1. */
  score?: { value: number; pass: number; review?: number };
  /** i18n key (and values) of the one-line finding, under `...machine.found`. */
  found: string;
  values?: Record<string, string | number>;
}

type Attempt = NonNullable<PlatformVerification['attempt']>;

/**
 * The eKYC service's defaults (`ekyc/README.md`, Settings): SFace similarity for a match, the
 * band below it that goes to review, and the passive anti-spoofing floor.
 */
export const FACE_MATCH = 0.363;
export const FACE_REVIEW = 0.3;
export const LIVE = 0.6;
const ADULT_YEARS = 18;

/** A name compared the way eKYC does: no diacritics, no case, single spaces. */
export function sameName(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const plain = (name: string) =>
    name
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/đ/giu, 'd')
      .toUpperCase()
      .replace(/[^A-Z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  return plain(a) === plain(b);
}

/** A company name, loosely: the same words once "CÔNG TY TNHH" and the like are left out. */
function sameCompany(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const core = (name: string) =>
    name
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/đ/giu, 'd')
      .toUpperCase()
      .replace(
        /\b(CONG TY|CTY|TNHH|CO PHAN|CP|MTV|MOT THANH VIEN|HAI THANH VIEN|TRACH NHIEM HUU HAN|JSC|CO|LTD|LIMITED|COMPANY)\b/g,
        ' ',
      )
      .replace(/[^A-Z0-9]/g, '');
  const x = core(a);
  const y = core(b);
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
}

const compare = (
  expected: string | null | undefined,
  found: string | null | undefined,
  same: (a: string, b: string) => boolean = (a, b) => a === b,
): CheckState => (!expected || !found ? 'unknown' : same(expected, found) ? 'pass' : 'fail');

const yearsSince = (iso: string, now: number) => {
  const born = new Date(iso);
  const today = new Date(now);
  let years = today.getUTCFullYear() - born.getUTCFullYear();
  const before =
    today.getUTCMonth() < born.getUTCMonth() ||
    (today.getUTCMonth() === born.getUTCMonth() && today.getUTCDate() < born.getUTCDate());
  if (before) years -= 1;
  return years;
};

const masked = (last4: string | null | undefined) => (last4 ? `•••• ${last4}` : null);

function personChecks(item: PlatformVerification, attempt: Attempt, now: number): MachineCheck[] {
  const card = attempt.idCard;
  const checks: MachineCheck[] = [];

  checks.push(
    !card
      ? { id: 'cardRead', group: 'person', state: 'fail', title: 'cardRead', found: 'cardNothing' }
      : card.conflicts.length > 0
        ? {
            id: 'cardRead',
            group: 'person',
            state: 'warn',
            title: 'cardRead',
            found: 'cardConflicts',
            values: { fields: card.conflicts.join(', ') },
          }
        : !card.sources.some((source) => source === 'qr' || source === 'mrz')
          ? {
              id: 'cardRead',
              group: 'person',
              state: 'warn',
              title: 'cardRead',
              found: 'cardOcrOnly',
            }
          : {
              id: 'cardRead',
              group: 'person',
              state: 'pass',
              title: 'cardRead',
              found: 'cardReadFrom',
              values: { sources: card.sources.map((source) => source.toUpperCase()).join(' + ') },
            },
  );

  // Someone the representative authorized is checked as themselves: the letter names them, and
  // the certificate names the representative instead.
  if (!item.authorization) {
    const state = compare(item.representativeName, card?.fullName, sameName);
    checks.push({
      id: 'name',
      group: 'person',
      state,
      title: 'name',
      compared: { expected: item.representativeName, found: card?.fullName ?? null },
      found: state === 'pass' ? 'nameSame' : state === 'fail' ? 'nameDifferent' : 'unread',
    });
  }

  if (item.nationalIdLast4) {
    const state = compare(item.nationalIdLast4, card?.nationalIdLast4);
    checks.push({
      id: 'cccd',
      group: 'person',
      state,
      title: 'cccd',
      compared: {
        expected: masked(item.nationalIdLast4),
        found: masked(card?.nationalIdLast4),
      },
      found: state === 'pass' ? 'cccdSame' : state === 'fail' ? 'cccdDifferent' : 'unread',
    });
  }

  const face = attempt.faceMatchScore;
  checks.push({
    id: 'face',
    group: 'person',
    state:
      face === null
        ? 'unknown'
        : face >= FACE_MATCH
          ? 'pass'
          : face >= FACE_REVIEW
            ? 'warn'
            : 'fail',
    title: 'face',
    ...(face !== null && { score: { value: face, pass: FACE_MATCH, review: FACE_REVIEW } }),
    found:
      face === null
        ? 'faceNone'
        : face >= FACE_MATCH
          ? 'faceMatch'
          : face >= FACE_REVIEW
            ? 'faceUncertain'
            : 'faceMismatch',
  });

  const live = attempt.liveScore;
  checks.push({
    id: 'live',
    group: 'person',
    state: live === null ? 'unknown' : live >= LIVE ? 'pass' : 'fail',
    title: 'live',
    ...(live !== null && { score: { value: live, pass: LIVE } }),
    found: live === null ? 'liveNone' : live >= LIVE ? 'liveReal' : 'liveSpoof',
  });

  if (card?.expiryDate) {
    const valid = Date.parse(card.expiryDate) >= now;
    checks.push({
      id: 'expiry',
      group: 'person',
      state: valid ? 'pass' : 'fail',
      title: 'expiry',
      found: valid ? 'expiryValid' : 'expiryPast',
      values: { date: card.expiryDate },
    });
  }

  if (card?.dateOfBirth) {
    const years = yearsSince(card.dateOfBirth, now);
    checks.push({
      id: 'age',
      group: 'person',
      state: years >= ADULT_YEARS ? 'pass' : 'fail',
      title: 'age',
      found: years >= ADULT_YEARS ? 'ageAdult' : 'ageMinor',
      values: { years },
    });
  }
  return checks;
}

function companyChecks(item: PlatformVerification): MachineCheck[] {
  const certificate = item.certificate;
  if (!certificate) return [];
  const papers = item.authorization;
  const checks: MachineCheck[] = [];

  const tax = compare(item.taxId, certificate.taxId);
  checks.push({
    id: 'certTaxId',
    group: 'company',
    state: tax,
    title: 'certTaxId',
    compared: { expected: item.taxId, found: certificate.taxId },
    found: tax === 'pass' ? 'same' : tax === 'fail' ? 'different' : 'unread',
  });

  const rep = compare(item.representativeName, certificate.representativeName, sameName);
  checks.push({
    id: 'certRepresentative',
    group: 'company',
    state: rep,
    title: 'certRepresentative',
    compared: { expected: item.representativeName, found: certificate.representativeName },
    found: rep === 'pass' ? 'same' : rep === 'fail' ? 'different' : 'unread',
  });

  // The representative's CCCD: the applicant's own card, or the one an authorized person sent.
  const cardLast4 = papers
    ? papers.representativeNationalIdLast4
    : (item.attempt?.idCard?.nationalIdLast4 ?? null);
  const cccd = compare(certificate.nationalIdLast4, cardLast4);
  checks.push({
    id: 'certCccd',
    group: 'company',
    state: cccd,
    title: papers ? 'certCccdPapers' : 'certCccd',
    compared: { expected: masked(certificate.nationalIdLast4), found: masked(cardLast4) },
    found: cccd === 'pass' ? 'same' : cccd === 'fail' ? 'different' : 'unread',
  });

  if (papers) {
    const read = papers.certificateRead;
    if (!read) {
      checks.push({
        id: 'ocr',
        group: 'company',
        state: 'unknown',
        title: 'ocr',
        found: 'ocrNothing',
      });
    } else {
      const readTax = compare(item.taxId, read.taxId);
      checks.push({
        id: 'ocrTaxId',
        group: 'company',
        state: readTax,
        title: 'ocrTaxId',
        compared: { expected: item.taxId, found: read.taxId },
        found: readTax === 'pass' ? 'same' : readTax === 'fail' ? 'different' : 'unread',
      });
      const name =
        !item.legalName || !read.companyName
          ? 'unknown'
          : sameCompany(item.legalName, read.companyName)
            ? 'pass'
            : 'warn';
      checks.push({
        id: 'ocrCompany',
        group: 'company',
        state: name,
        title: 'ocrCompany',
        compared: { expected: item.legalName, found: read.companyName },
        found: name === 'pass' ? 'same' : name === 'warn' ? 'companyDifferent' : 'unread',
      });
      const listed = read.representatives.some(
        (person) =>
          sameName(person.fullName, papers.representativeName) &&
          (!person.nationalIdLast4 ||
            person.nationalIdLast4 === papers.representativeNationalIdLast4),
      );
      checks.push({
        id: 'ocrRepresentative',
        group: 'company',
        state: read.representatives.length === 0 ? 'unknown' : listed ? 'pass' : 'fail',
        title: 'ocrRepresentative',
        compared: {
          expected: `${papers.representativeName} · ${masked(papers.representativeNationalIdLast4)}`,
          found: read.representatives.map((person) => person.fullName).join(', ') || null,
        },
        found: read.representatives.length === 0 ? 'unread' : listed ? 'listed' : 'notListed',
      });
    }
  }
  return checks;
}

function accountChecks(
  item: PlatformVerification,
  history: Attempt[],
  priorRejections: { matchedBy: string[] }[] | undefined,
): MachineCheck[] {
  const checks: MachineCheck[] = [
    {
      id: 'claim',
      group: 'account',
      state: item.claimConflict ? 'fail' : 'pass',
      title: 'claim',
      found:
        item.claimConflict === 'TAX_ID'
          ? 'claimTaxId'
          : item.claimConflict === 'NATIONAL_ID'
            ? 'claimCccd'
            : 'claimNone',
    },
  ];
  const latest = item.attempt?.id;
  const failed = history.filter((attempt) => attempt.id !== latest && attempt.outcome === 'FAILED');
  checks.push({
    id: 'tries',
    group: 'account',
    state: failed.length >= 2 ? 'warn' : 'pass',
    title: 'tries',
    found: failed.length === 0 ? 'triesFirst' : 'triesFailed',
    values: { count: failed.length, total: Math.max(item.attempts, history.length) },
  });
  // Only an application carries them; elsewhere the check is left out rather than guessed.
  if (priorRejections) {
    const by = new Set(priorRejections.flatMap((rejection) => rejection.matchedBy));
    checks.push({
      id: 'priorRejection',
      group: 'account',
      state: priorRejections.length > 0 ? 'warn' : 'pass',
      title: 'priorRejection',
      found:
        priorRejections.length === 0
          ? 'priorNone'
          : by.has('NATIONAL_ID') && by.has('TAX_ID')
            ? 'priorBoth'
            : by.has('TAX_ID')
              ? 'priorTaxId'
              : 'priorCccd',
      values: { count: priorRejections.length },
    });
  }
  return checks;
}

/** Every check the machine could run on this identity check, person first. */
export function machineChecks(
  item: PlatformVerification,
  options: {
    history?: Attempt[];
    priorRejections?: { matchedBy: string[] }[];
    now?: number;
  } = {},
): MachineCheck[] {
  const now = options.now ?? Date.now();
  return [
    ...(item.attempt ? personChecks(item, item.attempt, now) : []),
    ...companyChecks(item),
    ...accountChecks(item, options.history ?? [], options.priorRejections),
  ];
}

export interface CheckSummary {
  pass: number;
  warn: number;
  fail: number;
  unknown: number;
  /** The worst state found: what the summary line says. */
  verdict: 'clear' | 'look' | 'against';
}

export function summarize(checks: MachineCheck[]): CheckSummary {
  const count = (state: CheckState) => checks.filter((check) => check.state === state).length;
  const summary = {
    pass: count('pass'),
    warn: count('warn'),
    fail: count('fail'),
    unknown: count('unknown'),
  };
  return {
    ...summary,
    verdict: summary.fail > 0 ? 'against' : summary.warn + summary.unknown > 0 ? 'look' : 'clear',
  };
}

export type ManualStep = 'photos' | 'certificate' | 'register' | 'letter';

/**
 * What only a person can check, in order: that the photos show the person on the card (always;
 * a score is not a face), that the certificate is genuine and on the national register, and that
 * the letter is signed by the representative and names the sender.
 */
export function manualSteps(item: PlatformVerification): ManualStep[] {
  return [
    ...(item.attempt && item.photos.length > 0 ? (['photos'] as const) : []),
    ...(item.certificate && !item.certificate.fileDeletedAt
      ? (['certificate', 'register'] as const)
      : []),
    ...(item.authorization && !item.authorization.filesDeletedAt ? (['letter'] as const) : []),
  ];
}
