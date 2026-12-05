/**
 * What the license's features are called, shared by both portals and the notifications (which
 * name the features a renewal drops). Plain values with no React and no relative imports, so
 * `node --test` can check what uses them.
 */
import type { LicenseFeature } from '@octap/internal-sdk';

export const FEATURE_LABELS: Record<LicenseFeature, string> = {
  'voucher.batches': 'Voucher batches',
  'voucher.approval': 'Voucher approval',
  webhooks: 'Webhooks',
  mcp: 'MCP apps',
  assistant: 'Assistant',
  sandbox: 'Sandbox keys',
  'membership.levels': 'Membership levels',
};

/** A feature's label. One this app doesn't know yet (a newer Core) shows as Core names it. */
export function featureLabel(feature: string): string {
  return (FEATURE_LABELS as Record<string, string>)[feature] ?? feature;
}

/** "A", "A and B", "A, B and C". */
export function listOf(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}
