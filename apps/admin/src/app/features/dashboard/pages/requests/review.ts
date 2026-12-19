import { formatVnd } from '@octap/contracts';
import type {
  PlatformIssuanceBudgetReadResponse,
  PlatformOrganizationsDetailResponse,
} from '@octap/internal-sdk';
import type { ChangeRequest } from './types';
import { capUsage, percentFromBps, programSetupReview, salesBps, salesForPoints } from './program';
import { fmt, t as translate } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

/**
 * What the review dialog shows for each kind of change request: a tag, the details as label and
 * value rows (now against requested, where there is a "now"), and what approving does. A request
 * type with no layout here is shown as its raw JSON.
 */

export type Tone = 'primary' | 'info' | 'success' | 'warning' | 'error' | 'neutral';

export type ReviewValue =
  | { kind: 'text'; text: string; requested?: boolean; muted?: boolean }
  | { kind: 'mono'; text: string; requested?: boolean }
  | { kind: 'status'; text: string; tone: Tone }
  /** A page the applicant gave, opened in a new tab. */
  | { kind: 'link'; href: string; text: string }
  /** Several lines of prose, such as a description: under its label, not beside it. */
  | { kind: 'paragraph'; text: string }
  /** A value the request changes: as it was when proposed → as requested. */
  | { kind: 'change'; from: string; to: string; mono?: boolean };

export interface ReviewRow {
  label: string;
  value: ReviewValue;
}

export interface ReviewLayout {
  tag: { label: string; tone: Tone };
  /** Ends the dialog's description, after "TYPE for Organization." */
  hint: string;
  rows: ReviewRow[];
  /** What approving does, under the requester's reason. */
  effect: string;
  /** Said in amber: approving is hard to take back. */
  effectWarning?: boolean;
  /** Beside the buttons once Approve is chosen. */
  approveNote: string;
  /** A program set-up: what a member gets, in sentences, above the rows. */
  summary?: string[];
  /** A program set-up: each number outside the usual band, with the Owner's reason. */
  flags?: { message: string; reason: string | null }[];
}

export type Organization = PlatformOrganizationsDetailResponse;
export type Budget = PlatformIssuanceBudgetReadResponse;

const ADD_MESSAGE = () => translate('requests.review.addAMessageForYourDecision');

const points = (n: number) => countOf(n, 'point');
// The shared formatter, so the rows read like the summary sentences above them: 100,000 ₫.
const vnd = { format: formatVnd };

/**
 * What a budget or cap means in member purchases at the earn rate, the line the Owner saw when
 * choosing it.
 */
const sales = (label: string, value: number | null, bps: number | null | undefined) =>
  value !== null &&
  !!bps &&
  bps > 0 && {
    label,
    value: text(
      translate('requests.review.valueOfPurchases', {
        value: vnd.format(salesForPoints(value, bps)!),
      }),
      { muted: true },
    ),
  };
const earnRate = (bps: number) =>
  translate('requests.review.bpsOfPurchaseValueBps', {
    bps: percentFromBps(bps),
    value: fmt.number(bps),
  });

const TYPE_LABELS: Record<string, string> = {
  get COMPANY() {
    return translate('requests.review.company');
  },
  get INDIVIDUAL_HOUSEHOLD() {
    return translate('requests.review.individualHousehold');
  },
};

const STATUS: Record<string, { text: string; tone: Tone }> = {
  ACTIVE: {
    get text() {
      return translate('requests.review.active');
    },

    tone: 'success',
  },
  PENDING_APPROVAL: {
    get text() {
      return translate('requests.review.pendingApproval');
    },

    tone: 'warning',
  },
  SUSPENDED: {
    get text() {
      return translate('requests.review.suspended');
    },

    tone: 'error',
  },
  ARCHIVED: {
    get text() {
      return translate('requests.review.archived');
    },

    tone: 'neutral',
  },
};

const text = (t: string, extra?: { requested?: boolean; muted?: boolean }): ReviewValue => ({
  kind: 'text',
  text: t,
  ...extra,
});
const mono = (t: string, requested?: boolean): ReviewValue => ({
  kind: 'mono',
  text: t,
  requested,
});
const status = (s: string | undefined): ReviewValue =>
  s
    ? { kind: 'status', ...(STATUS[s] ?? { text: s, tone: 'neutral' }) }
    : text(translate('requests.review.loading'), { muted: true });
/** A long id with its middle left out: u-0005-…0005. */
const shortId = (id: string) => (id.length > 14 ? `${id.slice(0, 7)}…${id.slice(-4)}` : id);

const link = (href: string): ReviewValue => ({ kind: 'link', href, text: href });
const paragraph = (value: string): ReviewValue => ({ kind: 'paragraph', text: value });
const VERIFICATION_TONE: Record<string, Tone> = {
  NOT_VERIFIED: 'neutral',
  IN_REVIEW: 'warning',
  VERIFIED: 'success',
};
const change = (from: string, to: string, isMono?: boolean): ReviewValue => ({
  kind: 'change',
  from,
  to,
  mono: isMono,
});

/** Reads a field of the payload, which Core sends untyped. */
function field(request: ChangeRequest, key: string) {
  // Core's payload is a JSON object; anything else reads as having no fields.
  const payload = (request.payload ?? {}) as Record<string, unknown>;
  return payload[key];
}

/**
 * The legal details Core saved when the identity change was proposed (`payload.expected`), which
 * approving checks against; null on a request from before Core kept them.
 */
function expectedIdentity(request: ChangeRequest): Record<string, string | null> | null {
  const expected = field(request, 'expected');
  if (!expected || typeof expected !== 'object') return null;
  // A plain object of strings or nulls, as Core writes it; other values read as unset below.
  const values = expected as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, typeof value === 'string' ? value : null]),
  );
}
const str = (request: ChangeRequest, key: string) => {
  const value = field(request, key);
  return typeof value === 'string' && value ? value : null;
};
const num = (request: ChangeRequest, key: string) => {
  const value = field(request, key);
  return typeof value === 'number' ? value : null;
};

/** Rows for the fields that are present, in order; a missing one is left out. */
const rows = (...list: Array<ReviewRow | null | false>) => list.filter(Boolean) as ReviewRow[];

const lifecycle = (
  request: ChangeRequest,
  organization: Organization | undefined,
  after: string,
  effect: string,
  tone: Tone,
): Pick<ReviewLayout, 'tag' | 'hint' | 'rows' | 'effect' | 'approveNote'> => ({
  tag: { label: translate('requests.review.lifecycle'), tone },
  get hint() {
    return ADD_MESSAGE();
  },
  rows: rows(
    // The status when proposed, kept by Core; today's only while the request is pending.
    request.status === 'PENDING'
      ? {
          label: translate('requests.review.currentStatus'),
          value: status(str(request, 'expectedStatus') ?? organization?.status),
        }
      : !!str(request, 'expectedStatus') && {
          label: translate('requests.review.statusBefore'),
          value: status(str(request, 'expectedStatus')!),
        },
    { label: translate('requests.review.statusOnApproval'), value: status(after) },
  ),
  effect,
  approveNote: translate('requests.review.organizationBecomesValue', {
    value: STATUS[after]?.text.toLowerCase() ?? after,
  }),
});

/**
 * A founder change: who becomes the founder, who asked, the founder's objection, and what approving
 * does. The documents are shown apart (`FounderChangeDocuments`), each opened on request.
 */
function founderChangeLayout(request: ChangeRequest, target: string) {
  const targetName = str(request, 'targetName');
  const targetEmail = str(request, 'targetEmail');
  const objection = field(request, 'objection') as { reason?: unknown } | undefined;
  const objected = typeof objection?.reason === 'string' ? objection.reason : null;
  const byFounder = field(request, 'requestedByFounder') === true;
  const type = str(request, 'organizationType');
  return {
    tag: {
      label: translate('requests.review.sensitive'),
      tone: objected ? ('error' as const) : ('warning' as const),
    },
    hint:
      type === 'COMPANY'
        ? translate('requests.review.founderChangeHintCompany')
        : translate('requests.review.founderChangeHintHousehold'),
    rows: rows(
      {
        label: translate('requests.review.newFounder'),
        value: text(targetName ?? targetEmail ?? shortId(target), { requested: true }),
      },
      !!targetName &&
        !!targetEmail && {
          label: translate('requests.review.newFounderEmail'),
          value: mono(targetEmail),
        },
      {
        label: translate('requests.review.askedBy'),
        value: text(
          byFounder
            ? translate('requests.review.theFounder', { email: request.requesterEmail ?? '' })
            : translate('requests.review.anotherOwner', { email: request.requesterEmail ?? '' }),
        ),
      },
      !!str(request, 'requestedReason') && {
        label: translate('requests.review.why'),
        value: paragraph(str(request, 'requestedReason')!),
      },
      !!objected && {
        label: translate('requests.review.founderObjects'),
        value: paragraph(objected),
      },
    ),
    effect: translate('requests.review.founderChangeEffect'),
    effectWarning: !!objected,
    approveNote: translate('requests.review.founderChangeApproveNote'),
  };
}

/** The dialog's layout for this request, or null to show its payload as JSON. */
export function reviewLayout(
  request: ChangeRequest,
  organization: Organization | undefined,
  budget: Budget | null | undefined,
  /** Points earned over the last `BURN_WINDOW_DAYS`, for a cap change; null when unreadable. */
  earned?: number | null,
): ReviewLayout | null {
  const program = organization?.program ?? null;
  // A decided request shows the values from when it was proposed, not today's.
  const pending = request.status === 'PENDING';
  switch (request.requestType) {
    case 'CREATE_ORGANIZATION': {
      // What the applicant sent lives on the pending organization; older requests kept it in the
      // payload too.
      const applied = (key: keyof Organization) => {
        const value = str(request, key) ?? organization?.[key];
        return typeof value === 'string' && value ? value : null;
      };
      const type = applied('organizationType');
      const slug = str(request, 'requestedSlug') ?? organization?.slug ?? null;
      const verification = organization?.verificationStatus;
      return {
        tag: { label: translate('requests.review.newOrg'), tone: 'primary' },
        get hint() {
          return ADD_MESSAGE();
        },
        rows: rows(
          !!str(request, 'name') && {
            label: translate('requests.review.organizationName'),
            value: text(str(request, 'name')!),
          },
          !!slug && { label: translate('requests.review.slug'), value: mono(slug) },
          !!type && {
            label: translate('requests.review.entityType'),
            value: text(TYPE_LABELS[type] ?? type),
          },
          !!applied('legalName') && {
            label: translate('requests.review.legalName'),
            value: text(applied('legalName')!),
          },
          !!applied('taxId') && {
            label: translate('requests.review.taxId'),
            value: mono(applied('taxId')!),
          },
          !!applied('address') && {
            label: translate('requests.review.registeredAddress'),
            value: text(applied('address')!),
          },
          !!applied('representativeName') && {
            label: translate('requests.review.representative'),
            value: text(applied('representativeName')!),
          },
          !!organization?.nationalIdLast4 && {
            label: translate('requests.review.cccd'),
            value: mono(`•••• ${organization.nationalIdLast4}`),
          },
          !!verification && {
            label: translate('requests.review.identityCheck'),
            value: {
              kind: 'status',
              text: translate(`requests.review.verification.${verification}`),
              tone: VERIFICATION_TONE[verification] ?? 'neutral',
            },
          },
          !!applied('website') && {
            label: translate('requests.review.website'),
            value: link(applied('website')!),
          },
          !!applied('termsUrl') && {
            label: translate('requests.review.termsOfUse'),
            value: link(applied('termsUrl')!),
          },
          !!applied('description') && {
            label: translate('requests.review.description'),
            value: paragraph(applied('description')!),
          },
          !!(request.initialOwnerEmail ?? request.initialOwnerName) && {
            label: translate('requests.review.initialOwner'),
            value: request.initialOwnerEmail
              ? mono(request.initialOwnerEmail)
              : text(request.initialOwnerName!),
          },
        ),
        effect: translate('requests.review.approvingCreatesTheOrganizationAndGrants'),
        approveNote: translate('requests.review.createsOrganization'),
      };
    }

    case 'UPDATE_IDENTITY': {
      // Each field as it was when proposed (Core's `expected`) → as requested. Without
      // `expected` (an older request), a pending one compares with the organization today.
      const expected = expectedIdentity(request);
      const live: Record<string, string | null> | null = organization
        ? {
            organizationType: organization.organizationType,
            legalName: organization.legalName,
            taxId: organization.taxId,
            representativeName: organization.representativeName,
          }
        : null;
      const before = expected ?? (pending ? live : null);
      // Approving is refused (409) when the details moved since the request was made.
      const moved =
        pending &&
        !!expected &&
        !!live &&
        Object.entries(live).some(([key, value]) => (expected[key] ?? null) !== value);
      const row = (
        key: string,
        label: string,
        show: (value: string) => string = (value) => value,
        isMono = false,
      ): ReviewRow | false => {
        const after = str(request, key);
        if (!after) return false;
        const was = before?.[key] ?? null;
        if (!before || was === after)
          return { label, value: isMono ? mono(show(after)) : text(show(after)) };
        return {
          label,
          value: change(was ? show(was) : translate('requests.review.notSet'), show(after), isMono),
        };
      };
      return {
        tag: { label: translate('requests.review.identity'), tone: 'info' },
        hint: translate('requests.review.verifyLegalDetailsBeforeApproving'),
        rows: rows(
          row(
            'organizationType',
            translate('requests.review.entityType'),
            (type) => TYPE_LABELS[type] ?? type,
          ),
          row('legalName', translate('requests.review.legalName')),
          row('taxId', translate('requests.review.taxId'), undefined, true),
          row('representativeName', 'Representative'),
          row(
            'nationalIdLast4',
            translate('requests.review.nationalId'),
            (last4) => `•••• ${last4}`,
            true,
          ),
        ),
        effect: moved
          ? translate('requests.review.theLegalDetailsChangedAfterThis')
          : translate('requests.review.replacesTheOrganizationsVerifiedLegalIde'),
        effectWarning: moved,
        approveNote: translate('requests.review.replacesLegalIdentity'),
      };
    }

    case 'UPDATE_PROFILE': {
      const name = str(request, 'name');
      if (!name) return null;
      // The name when proposed, kept by Core; today's name only while the request is pending.
      const was =
        str(request, 'expectedName') ??
        (pending ? (organization?.name ?? request.organizationName) : null);
      return {
        tag: { label: translate('requests.review.profile'), tone: 'neutral' },
        get hint() {
          return ADD_MESSAGE();
        },
        rows: rows(
          !!was && {
            label: pending
              ? translate('requests.review.currentName')
              : translate('requests.review.nameBefore'),
            value: text(was),
          },
          {
            label: translate('requests.review.requestedName'),
            value: text(name, { requested: true }),
          },
        ),
        effect: translate('requests.review.renamesTheOrganizationEverywhereItAppear'),
        approveNote: translate('requests.review.renamesOrganization'),
      };
    }

    case 'UPDATE_EARN_RATE': {
      const bps = num(request, 'earnBps');
      if (bps === null) return null;
      // The rate when proposed, kept by Core; today's rate only while the request is pending.
      const was = num(request, 'previousEarnBps') ?? (pending ? (program?.earnBps ?? null) : null);
      return {
        tag: { label: translate('requests.review.policy'), tone: 'primary' },
        get hint() {
          return ADD_MESSAGE();
        },
        rows: rows(
          was !== null && {
            label: pending
              ? translate('requests.review.currentEarnRate')
              : translate('requests.review.earnRateBefore'),
            value: text(earnRate(was)),
          },
          {
            label: translate('requests.review.requestedEarnRate'),
            value: text(earnRate(bps), { requested: true }),
          },
          pending &&
            !!program && {
              label: translate('requests.review.policyVersion'),
              value: text(
                translate('requests.review.vPolicyversionVValueOnApproval', {
                  policyVersion: program.policyVersion,
                  value: program.policyVersion + 1,
                }),
              ),
            },
        ),
        effect: program
          ? translate('requests.review.approvingPublishesTheNewRulesHow')
          : translate('requests.review.approvingPublishesTheNewRules'),
        approveNote: translate('requests.review.appliesAfterApproval'),
      };
    }

    case 'PROGRAM_CAP_CHANGE': {
      const cap = num(request, 'budgetCap');
      if (cap === null) return null;
      // The cap when proposed, kept by Core; today's cap only while the request is pending.
      const current =
        num(request, 'expectedBudgetCap') ??
        (pending ? (program?.budgetCap ?? budget?.budgetCap) : undefined) ??
        undefined;
      return {
        tag: { label: translate('requests.review.budgetCap'), tone: 'info' },
        get hint() {
          return ADD_MESSAGE();
        },
        rows: rows(
          current !== undefined && {
            label: pending
              ? translate('requests.review.currentBudgetCap')
              : translate('requests.review.budgetCapBefore'),
            value: text(points(current)),
          },
          {
            label: translate('requests.review.requestedBudgetCap'),
            value: text(points(cap), { requested: true }),
          },
          !!program && {
            label: translate('requests.review.initialBudget'),
            value: text(points(program.initialBudget)),
          },
          sales(
            translate('requests.review.requestedCapInSales'),
            cap,
            program ? salesBps(program) : null,
          ),
          // A higher cap lets more top-ups skip review: how the budget is being used, and when
          // each cap would be reached at the recent pace.
          ...(pending && budget && earned !== undefined
            ? capUsage(budget, earned, cap).map((row) => ({
                label: row.label,
                value: text(row.value),
              }))
            : []),
        ),
        effect:
          current !== undefined && cap < current
            ? translate('requests.review.lowersTheMaximumFundingCeilingFor')
            : translate('requests.review.approvingRaisesTheCapAtOnce'),
        approveNote: translate('requests.review.appliesAtOnce'),
      };
    }

    case 'PROVISION_PROGRAM': {
      const bps = num(request, 'earnBps');
      const total = num(request, 'totalBudget');
      if (bps === null || total === null) return null;
      const cap = num(request, 'budgetCap') ?? total;
      const setup = programSetupReview(request.payload);
      const pointValue = num(request, 'pointValueVnd') ?? 1;
      const months = num(request, 'expiryMonths');
      const days = num(request, 'expiryDays');
      const notice = num(request, 'noticeDays');
      const setupSalesBps = salesBps({ earnBps: bps, pointValueVnd: pointValue });
      return {
        tag: { label: translate('requests.review.program'), tone: 'primary' },
        hint: setup.flags.length
          ? translate('requests.review.readTheReasonBesideEachFlag')
          : translate('requests.review.everyNumberIsInTheUsual'),
        summary: setup.summary,
        flags: setup.flags,
        rows: rows(
          {
            label: translate('requests.review.percentBack'),
            value: text(earnRate(bps), { requested: true }),
          },
          {
            label: translate('requests.review.onePointIsWorth'),
            value: text(vnd.format(pointValue)),
          },
          {
            label: translate('requests.review.pointsLast'),
            value: text(
              field(request, 'expiryMonths') === null
                ? translate('requests.review.neverExpire')
                : months !== null
                  ? countOf(months, 'month')
                  : countOf(days ?? 0, 'day'),
            ),
          },
          notice !== null && {
            label: translate('requests.review.noticeForChanges'),
            value: text(countOf(notice, 'day')),
          },
          { label: translate('requests.review.budget'), value: text(points(total)) },
          { label: translate('requests.review.budgetCap'), value: text(points(cap)) },
          setup.estimate !== null && {
            label: translate('requests.review.expectedMonthlySales'),
            value: text(
              translate('requests.review.estimateOfMemberPurchasesAMonth', {
                estimate: vnd.format(setup.estimate),
              }),
            ),
          },
          sales(translate('requests.review.budgetInSales'), total, setupSalesBps),
          sales(translate('requests.review.capInSales'), cap, setupSalesBps),
        ),
        effect: translate('requests.review.approvingSetsTheProgramUpMembers'),
        approveNote: translate('requests.review.appliesAfterApproval'),
      };
    }

    case 'BUDGET_TOP_UP': {
      const amount = num(request, 'amount');
      if (amount === null) return null;
      return {
        tag: { label: translate('requests.review.budget'), tone: 'info' },
        get hint() {
          return ADD_MESSAGE();
        },
        rows: rows(
          !!budget && {
            label: translate('requests.review.pointsLeft'),
            value: text(points(budget.remaining)),
          },
          {
            label: translate('requests.review.addToBudget'),
            value: text(points(amount), { requested: true }),
          },
          !!budget && {
            label: translate('requests.review.roomUnderTheCap'),
            value: text(points(budget.topUpHeadroom)),
          },
        ),
        effect: translate('requests.review.addsThePointsToTheBudget'),
        approveNote: translate('requests.review.appliesAfterApproval'),
      };
    }

    case 'TRANSFER_OWNERSHIP': {
      const target = str(request, 'targetUserId');
      if (!target) return null;
      // A founder change (`version: 2`): another Owner becomes the founder, from documents.
      if (num(request, 'version') === 2) return founderChangeLayout(request, target);
      const targetName = str(request, 'targetName');
      const targetEmail = str(request, 'targetEmail');
      // The Owner when proposed, by Core's `previousOwnerId`. A System Admin can propose a
      // transfer too, so the requester is the owner only when their ids match.
      const ownerId = str(request, 'previousOwnerId');
      const ownerLabel = pending
        ? translate('requests.review.currentOwner')
        : translate('requests.review.ownerBefore');
      return {
        tag: { label: translate('requests.review.sensitive'), tone: 'warning' },
        hint: translate('requests.review.verifyTargetMemberBeforeApproving'),
        rows: rows(
          !!ownerId &&
            (ownerId === request.requestedById
              ? { label: ownerLabel, value: mono(request.requesterEmail) }
              : {
                  label: translate('requests.review.ownerlabelUserId', {
                    ownerLabel: ownerLabel,
                  }),
                  value: mono(shortId(ownerId)),
                }),
          targetName || targetEmail
            ? {
                label: translate('requests.review.newOwner'),
                value: text(targetName ?? targetEmail!, { requested: true }),
              }
            : {
                label: translate('requests.review.newOwnerUserId'),
                value: mono(shortId(target), true),
              },
          !!targetName &&
            !!targetEmail && {
              label: translate('requests.review.newOwnerEmail'),
              value: mono(targetEmail),
            },
        ),
        effect: translate('requests.review.transfersFullBillingAndOrganizationOwner'),
        effectWarning: true,
        approveNote: translate('requests.review.transfersOwnership'),
      };
    }

    case 'REINSTATE':
      return {
        ...lifecycle(
          request,
          organization,
          'ACTIVE',
          translate('requests.review.liftsTheSuspensionAndAllowsThe'),
          'success',
        ),
      };
    case 'SUSPEND':
      return {
        ...lifecycle(
          request,
          organization,
          'SUSPENDED',
          translate('requests.review.suspendsTheOrganizationUntilAReinstate'),
          'warning',
        ),
        effectWarning: true,
      };
    case 'DEACTIVATE':
      return {
        ...lifecycle(request, organization, 'ARCHIVED', closingEffect(request.payload), 'error'),
        effectWarning: true,
      };

    default:
      return null;
  }
}

/**
 * What approving a closing does (#19). An Owner's request carries the notice as of asking; OctaP's
 * own carries a reason code, and closes at once only when `immediate` (fraud, a security incident
 * or a legal request). One asked before closings gave notice has neither and archives at once.
 * Core sets the notice again at approval.
 */
function closingEffect(payload: unknown) {
  const closing = (payload ?? {}) as {
    noticeDays?: unknown;
    reasonCode?: unknown;
    immediate?: unknown;
  };
  if (closing.immediate === true)
    return translate('requests.review.closesAtOnce', {
      reason: translate(`partners.suspendDialog.reasons.${String(closing.reasonCode)}`),
    });
  if (Number(closing.noticeDays) > 0)
    return translate('requests.review.closesAfterNotice', { days: Number(closing.noticeDays) });
  if (closing.reasonCode !== undefined) return translate('requests.review.octapClosesAfterNotice');
  return translate('requests.review.archivesTheOrganizationAnArchivedOrganiz');
}

/** The payload as indented JSON, for a request with no layout. */
export const payloadJson = (request: ChangeRequest) =>
  JSON.stringify(request.payload ?? null, null, 2);
