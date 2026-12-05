import type {
  PlatformIssuanceBudgetReadResponse,
  PlatformOrganizationsDetailResponse,
} from '@octap/internal-sdk';
import type { ChangeRequest } from './types';
import { capUsage, percentFromBps, salesForPoints } from './program';

/**
 * What the review dialog shows for each kind of change request: a tag, the details as label and
 * value rows (now against requested, where there is a "now"), and what approving does. A request
 * type with no layout here is shown as its raw JSON.
 */

export type Tone = 'primary' | 'info' | 'success' | 'warning' | 'error' | 'neutral';

export type ReviewValue =
  | { kind: 'text'; text: string; requested?: boolean; muted?: boolean }
  | { kind: 'mono'; text: string; requested?: boolean }
  | { kind: 'status'; text: string; tone: Tone };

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
}

export type Organization = PlatformOrganizationsDetailResponse;
export type Budget = PlatformIssuanceBudgetReadResponse;

const ADD_MESSAGE = 'Add a message for your decision.';

const points = (n: number) => `${n.toLocaleString('en-US')} points`;
const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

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

/** Reads a field of the payload, which Core sends untyped. */
function field(request: ChangeRequest, key: string) {
  const payload = (request.payload ?? {}) as Record<string, unknown>;
  return payload[key];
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
  organization: Organization | undefined,
  after: string,
  effect: string,
  tone: Tone,
): Pick<ReviewLayout, 'tag' | 'hint' | 'rows' | 'effect' | 'approveNote'> => ({
  tag: { label: 'Lifecycle', tone },
  hint: ADD_MESSAGE,
  rows: rows(
    { label: 'Current status', value: status(organization?.status) },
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
      const type = str(request, 'organizationType');
      const was = organization?.organizationType;
      return {
        tag: { label: 'Identity', tone: 'info' },
        hint: 'Verify legal details before approving.',
        rows: rows(
          !!type && {
            label: 'Entity type',
            value: text(
              `${TYPE_LABELS[type] ?? type}${organization && !was ? ' (was unset)' : was && was !== type ? ` (was ${TYPE_LABELS[was]?.toLowerCase() ?? was})` : ''}`,
            ),
          },
          !!str(request, 'legalName') && {
            label: 'Legal name',
            value: text(str(request, 'legalName')!),
          },
          !!str(request, 'taxId') && { label: 'Tax ID', value: mono(str(request, 'taxId')!) },
          !!str(request, 'representativeName') && {
            label: 'Representative',
            value: text(str(request, 'representativeName')!),
          },
          !!str(request, 'nationalIdLast4') && {
            label: 'National ID',
            value: mono(`•••• ${str(request, 'nationalIdLast4')}`),
          },
        ),
        effect: "Replaces the organization's verified legal identity immediately upon approval.",
        approveNote: 'Replaces legal identity',
      };
    }

    case 'UPDATE_PROFILE': {
      const name = str(request, 'name');
      if (!name) return null;
      return {
        tag: { label: 'Profile', tone: 'neutral' },
        hint: ADD_MESSAGE,
        rows: rows(
          {
            label: 'Current name',
            value: text(organization?.name ?? request.organizationName ?? '—'),
          },
          { label: 'Requested name', value: text(name, { requested: true }) },
        ),
        effect: 'Renames the organization everywhere it appears.',
        approveNote: 'Renames organization',
      };
    }

    case 'UPDATE_EARN_RATE': {
      const bps = num(request, 'earnBps');
      if (bps === null) return null;
      return {
        tag: { label: 'Policy', tone: 'primary' },
        hint: ADD_MESSAGE,
        rows: rows(
          !!program && { label: 'Current earn rate', value: text(earnRate(program.earnBps)) },
          { label: 'Requested earn rate', value: text(earnRate(bps), { requested: true }) },
          !!program && {
            label: 'Policy version',
            value: text(`v${program.policyVersion} → v${program.policyVersion + 1} on approval`),
          },
        ),
        effect: program
          ? `Approving queues a policy update on chain. Expiry days remain fixed at ${program.expiryDays} days.`
          : 'Approving queues a policy update on chain.',
        approveNote: 'Queues on chain',
      };
    }

    case 'PROGRAM_CAP_CHANGE': {
      const cap = num(request, 'budgetCap');
      if (cap === null) return null;
      const current = program?.budgetCap ?? budget?.budgetCap;
      return {
        tag: { label: 'Budget cap', tone: 'info' },
        hint: ADD_MESSAGE,
        rows: rows(
          current !== undefined && { label: 'Current budget cap', value: text(points(current)) },
          { label: 'Requested budget cap', value: text(points(cap), { requested: true }) },
          !!program && { label: 'Initial budget', value: text(points(program.initialBudget)) },
          sales('Requested cap in sales', cap, program?.earnBps),
          // A higher cap lets more top-ups skip review: how the budget is being used, and when
          // each cap would be reached at the recent pace.
          ...(budget && earned !== undefined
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
      const days = num(request, 'expiryDays');
      const total = num(request, 'totalBudget');
      if (bps === null || days === null || total === null) return null;
      const cap = num(request, 'budgetCap') ?? total;
      return {
        tag: { label: 'Program', tone: 'primary' },
        hint: ADD_MESSAGE,
        rows: rows(
          { label: 'Earn rate', value: text(earnRate(bps), { requested: true }) },
          { label: 'Points last', value: text(`${days.toLocaleString('en-US')} days`) },
          { label: 'Budget', value: text(points(total)) },
          { label: 'Budget cap', value: text(points(cap)) },
          sales('Budget in sales', total, bps),
          sales('Cap in sales', cap, bps),
        ),
        effect:
          "Approving sets the program up on chain. How long points last can't change afterwards.",
        approveNote: 'Queues on chain',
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
        approveNote: 'Queues on chain',
      };
    }

    case 'TRANSFER_OWNERSHIP': {
      const target = str(request, 'targetUserId');
      if (!target) return null;
      return {
        tag: { label: 'Sensitive', tone: 'warning' },
        hint: 'Verify target member before approving.',
        rows: rows(
          // Only the Owner can hand the organization over, so the requester is the owner today.
          { label: 'Current owner', value: mono(request.requesterEmail) },
          { label: 'Target user ID', value: mono(shortId(target), true) },
        ),
        effect: 'Transfers full billing and organization ownership to the target member.',
        effectWarning: true,
        approveNote: 'Transfers ownership',
      };
    }

    case 'REINSTATE':
      return {
        ...lifecycle(
          organization,
          'ACTIVE',
          "Lifts the suspension and allows the organization's loyalty program to resume.",
          'success',
        ),
      };
    case 'SUSPEND':
      return {
        ...lifecycle(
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
