/**
 * What the license's features are called, shared by both portals and the notifications (which
 * name the features a renewal drops). No React, so `node --test` can check what uses them (the
 * tests start translation in English).
 */
import type { LicenseFeature } from '@octap/internal-sdk';
import { dateLocale, t } from '../i18n';

export const FEATURE_LABELS: Record<LicenseFeature, string> = {
  get 'voucher.batches'() {
    return t('license.license.voucherBatches');
  },

  get 'voucher.approval'() {
    return t('license.license.voucherApproval');
  },
  get webhooks() {
    return t('license.license.webhooks');
  },
  get mcp() {
    return t('license.license.mcpApps');
  },
  get assistant() {
    return t('license.license.assistant');
  },
  get sandbox() {
    return t('license.license.sandboxKeys');
  },

  get 'membership.levels'() {
    return t('license.license.membershipLevels');
  },
};

/** A feature's label. One this app doesn't know yet (a newer Core) shows as Core names it. */
export function featureLabel(feature: string): string {
  return (FEATURE_LABELS as Record<string, string>)[feature] ?? feature;
}

/** "A", "A and B", "A, B and C". */
export function listOf(items: string[]): string {
  // "A, B and C" in English (British style, as before), "A, B và C" in Vietnamese.
  return new Intl.ListFormat(dateLocale(), { style: 'long', type: 'conjunction' }).format(items);
}
