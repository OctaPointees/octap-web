/**
 * The platform's own audit log (`GET /v1/platform/audit-log`): what System Admins did to the
 * platform itself, such as a license plan created or an API key blocked. Labels and pure rules; no
 * React.
 */
import { changeLines } from '@octap/shared/audit-log';
import { t } from '@octap/shared/i18n';
import { apiKeyBlockReasonLabel } from '@/utils/reasons';

/** The actions Core records there, each an exact action to filter by. */
export const ADMIN_ACTIONS = [
  'license_plan.created',
  'license_plan.updated',
  'api_key.blocked',
  'api_key.unblocked',
] as const;

/** "License plan created" for `license_plan.created`; an action this build doesn't know as its code. */
export function adminActionLabel(action: string): string {
  return (ADMIN_ACTIONS as readonly string[]).includes(action)
    ? t(`observability.adminActions.action.${action.replace('.', '_')}`)
    : action;
}

/** The organization an entry is about (an API key block names it), or null. */
export function entryOrganizationId(changes: Record<string, unknown> | null): string | null {
  const id = changes?.organizationId;
  return typeof id === 'string' && id ? id : null;
}

/**
 * What the entry changed, one "label: value" line each. The organization has its own column, and
 * an API key's block reason reads in words ("Key exposed").
 */
export function adminChangeLines(
  action: string,
  changes: Record<string, unknown> | null,
): [string, string][] {
  if (!changes) return [];
  const { organizationId: _organization, reasonCode, ...rest } = changes;
  void _organization;
  const lines = changeLines(rest);
  if (typeof reasonCode === 'string' && action.startsWith('api_key.'))
    lines.unshift([t('observability.adminActions.reason'), apiKeyBlockReasonLabel(reasonCode)]);
  return lines;
}
