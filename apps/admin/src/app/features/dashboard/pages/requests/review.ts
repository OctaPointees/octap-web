import { formatVnd } from '@octap/contracts';
import type {
  PlatformIssuanceBudgetReadResponse,
  PlatformOrganizationsDetailResponse,
} from '@octap/internal-sdk';
import type { ChangeRequest } from './types';
import { capUsage, percentFromBps, programSetupReview, salesForPoints } from './program';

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

const ADD_MESSAGE = 'Add a message for your decision.';

const points = (n: number) => `${n.toLocaleString('en-US')} points`;
// The shared formatter, so the rows read like the summary sentences above them: 100,000 ₫.
const vnd = { format: formatVnd };

/**
 * What a budget or cap means in member purchases at the earn rate, the line the Owner saw when
 * choosing it (core #153).
 */
const sales = (label: string, value: number | null, bps: number | null | undefined) =>
  value !== null &&
  !!bps &&
  bps > 0 && {
    label,
    value: text(`≈ ${vnd.format(salesForPoints(value, bps)!)} of purchases`, { muted: true }),
  };
const earnRate = (bps: number) =>
  `${percentFromBps(bps)} of purchase (${bps.toLocaleString('en-US')} bps)`;

const TYPE_LABELS: Record<string, string> = {
  COMPANY: 'Company',
  INDIVIDUAL_HOUSEHOLD: 'Individual household',
};

const STATUS: Record<string, { text: string; tone: Tone }> = {
  ACTIVE: { text: 'Active', tone: 'success' },
  PENDING_APPROVAL: { text: 'Pending approval', tone: 'warning' },
  SUSPENDED: { text: 'Suspended', tone: 'error' },
  ARCHIVED: { text: 'Archived', tone: 'neutral' },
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
    : text('Loading…', { muted: true });
/** A long id with its middle left out: u-0005-…0005. */
const shortId = (id: string) => (id.length > 14 ? `${id.slice(0, 7)}…${id.slice(-4)}` : id);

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
  tag: { label: 'Lifecycle', tone },
  hint: ADD_MESSAGE,
  rows: rows(
    // The status when proposed, kept by Core; today's only while the request is pending.
    request.status === 'PENDING'
      ? {
          label: 'Current status',
          value: status(str(request, 'expectedStatus') ?? organization?.status),
        }
      : !!str(request, 'expectedStatus') && {
          label: 'Status before',
          value: status(str(request, 'expectedStatus')!),
        },
    { label: 'Status on approval', value: status(after) },
  ),
  effect,
  approveNote: `Organization becomes ${STATUS[after]?.text.toLowerCase() ?? after}`,
});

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
      const type = str(request, 'organizationType');
      return {
        tag: { label: 'New org', tone: 'primary' },
        hint: ADD_MESSAGE,
        rows: rows(
          !!str(request, 'name') && {
            label: 'Organization name',
            value: text(str(request, 'name')!),
          },
          !!type && { label: 'Entity type', value: text(TYPE_LABELS[type] ?? type) },
          !!str(request, 'legalName') && {
            label: 'Legal name',
            value: text(str(request, 'legalName')!),
          },
          !!str(request, 'taxId') && { label: 'Tax ID', value: mono(str(request, 'taxId')!) },
          !!str(request, 'representativeName') && {
            label: 'Representative',
            value: text(str(request, 'representativeName')!),
          },
          !!(request.initialOwnerEmail ?? request.initialOwnerName) && {
            label: 'Initial owner',
            value: request.initialOwnerEmail
              ? mono(request.initialOwnerEmail)
              : text(request.initialOwnerName!),
          },
        ),
        effect: 'Approving creates the organization and grants owner access to the initial owner.',
        approveNote: 'Creates organization',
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
        return { label, value: change(was ? show(was) : 'Not set', show(after), isMono) };
      };
      return {
        tag: { label: 'Identity', tone: 'info' },
        hint: 'Verify legal details before approving.',
        rows: rows(
          row('organizationType', 'Entity type', (type) => TYPE_LABELS[type] ?? type),
          row('legalName', 'Legal name'),
          row('taxId', 'Tax ID', undefined, true),
          row('representativeName', 'Representative'),
          row('nationalIdLast4', 'National ID', (last4) => `•••• ${last4}`, true),
        ),
        effect: moved
          ? 'The legal details changed after this was proposed, so approving will be refused. Reject it and ask for a new request.'
          : "Replaces the organization's verified legal identity immediately upon approval.",
        effectWarning: moved,
        approveNote: 'Replaces legal identity',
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
        tag: { label: 'Profile', tone: 'neutral' },
        hint: ADD_MESSAGE,
        rows: rows(!!was && { label: pending ? 'Current name' : 'Name before', value: text(was) }, {
          label: 'Requested name',
          value: text(name, { requested: true }),
        }),
        effect: 'Renames the organization everywhere it appears.',
        approveNote: 'Renames organization',
      };
    }

    case 'UPDATE_EARN_RATE': {
      const bps = num(request, 'earnBps');
      if (bps === null) return null;
      // The rate when proposed, kept by Core; today's rate only while the request is pending.
      const was = num(request, 'previousEarnBps') ?? (pending ? (program?.earnBps ?? null) : null);
      return {
        tag: { label: 'Policy', tone: 'primary' },
        hint: ADD_MESSAGE,
        rows: rows(
          was !== null && {
            label: pending ? 'Current earn rate' : 'Earn rate before',
            value: text(earnRate(was)),
          },
          { label: 'Requested earn rate', value: text(earnRate(bps), { requested: true }) },
          pending &&
            !!program && {
              label: 'Policy version',
              value: text(`v${program.policyVersion} → v${program.policyVersion + 1} on approval`),
            },
        ),
        effect: program
          ? 'Approving publishes the new rules. How long points last stays as it is.'
          : 'Approving publishes the new rules.',
        approveNote: 'Applies after approval',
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
        tag: { label: 'Budget cap', tone: 'info' },
        hint: ADD_MESSAGE,
        rows: rows(
          current !== undefined && {
            label: pending ? 'Current budget cap' : 'Budget cap before',
            value: text(points(current)),
          },
          { label: 'Requested budget cap', value: text(points(cap), { requested: true }) },
          !!program && { label: 'Initial budget', value: text(points(program.initialBudget)) },
          sales('Requested cap in sales', cap, program?.earnBps),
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
            ? 'Lowers the maximum funding ceiling for future budget top-ups.'
            : 'Approving raises the cap at once. Top-ups up to it then apply without review.',
        approveNote: 'Applies at once',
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
      // Points convert to sales at the % back on whole point-values: bps per point value.
      const salesBps = bps / pointValue;
      return {
        tag: { label: 'Program', tone: 'primary' },
        hint: setup.flags.length
          ? 'Read the reason beside each flag. Reject to ask for changes.'
          : 'Every number is in the usual range.',
        summary: setup.summary,
        flags: setup.flags,
        rows: rows(
          { label: '% back', value: text(earnRate(bps), { requested: true }) },
          { label: '1 point is worth', value: text(vnd.format(pointValue)) },
          {
            label: 'Points last',
            value: text(
              field(request, 'expiryMonths') === null
                ? 'Never expire'
                : months !== null
                  ? `${months} months`
                  : `${(days ?? 0).toLocaleString('en-US')} days`,
            ),
          },
          notice !== null && { label: 'Notice for changes', value: text(`${notice} days`) },
          { label: 'Budget', value: text(points(total)) },
          { label: 'Budget cap', value: text(points(cap)) },
          setup.estimate !== null && {
            label: "Owner's estimate",
            value: text(`${vnd.format(setup.estimate)} of member purchases a month`),
          },
          sales('Budget in sales', total, salesBps),
          sales('Cap in sales', cap, salesBps),
        ),
        effect: 'Approving sets the program up. Members can earn once it is live.',
        approveNote: 'Applies after approval',
      };
    }

    case 'BUDGET_TOP_UP': {
      const amount = num(request, 'amount');
      if (amount === null) return null;
      return {
        tag: { label: 'Budget', tone: 'info' },
        hint: ADD_MESSAGE,
        rows: rows(
          !!budget && { label: 'Points left', value: text(points(budget.remaining)) },
          { label: 'Add to budget', value: text(points(amount), { requested: true }) },
          !!budget && { label: 'Room under the cap', value: text(points(budget.topUpHeadroom)) },
        ),
        effect: 'Adds the points to the budget, up to its cap.',
        approveNote: 'Applies after approval',
      };
    }

    case 'TRANSFER_OWNERSHIP': {
      const target = str(request, 'targetUserId');
      if (!target) return null;
      const targetName = str(request, 'targetName');
      const targetEmail = str(request, 'targetEmail');
      // The Owner when proposed, by Core's `previousOwnerId`. A System Admin can propose a
      // transfer too, so the requester is the owner only when their ids match.
      const ownerId = str(request, 'previousOwnerId');
      const ownerLabel = pending ? 'Current owner' : 'Owner before';
      return {
        tag: { label: 'Sensitive', tone: 'warning' },
        hint: 'Verify target member before approving.',
        rows: rows(
          !!ownerId &&
            (ownerId === request.requestedById
              ? { label: ownerLabel, value: mono(request.requesterEmail) }
              : { label: `${ownerLabel} (user ID)`, value: mono(shortId(ownerId)) }),
          targetName || targetEmail
            ? {
                label: 'New owner',
                value: text(targetName ?? targetEmail!, { requested: true }),
              }
            : { label: 'New owner (user ID)', value: mono(shortId(target), true) },
          !!targetName && !!targetEmail && { label: 'New owner email', value: mono(targetEmail) },
        ),
        effect: 'Transfers full billing and organization ownership to the target member.',
        effectWarning: true,
        approveNote: 'Transfers ownership',
      };
    }

    case 'REINSTATE':
      return {
        ...lifecycle(
          request,
          organization,
          'ACTIVE',
          "Lifts the suspension and allows the organization's loyalty program to resume.",
          'success',
        ),
      };
    case 'SUSPEND':
      return {
        ...lifecycle(
          request,
          organization,
          'SUSPENDED',
          'Suspends the organization until a reinstate request is approved.',
          'warning',
        ),
        effectWarning: true,
      };
    case 'DEACTIVATE':
      return {
        ...lifecycle(
          request,
          organization,
          'ARCHIVED',
          'Archives the organization. An archived organization has no further actions.',
          'error',
        ),
        effectWarning: true,
      };

    default:
      return null;
  }
}

/** The payload as indented JSON, for a request with no layout. */
export const payloadJson = (request: ChangeRequest) =>
  JSON.stringify(request.payload ?? null, null, 2);
