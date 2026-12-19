import { useEffect } from 'react';
import { ArrowLeft } from 'phosphor-react';
import { Link, useLocation } from 'react-router';
import { PageHeader } from '@/components/shared/Display';
import { VoucherSettings } from '@/app/settings/pages';
import { t } from '@octap/shared/i18n';

/**
 * `vouchers/settings`: voucher approval and (Owner only) the refund policy, moved here from Settings
 * so they sit with the vouchers, under the sidebar's program group (Khánh, 2026-12-20).
 */
export default function VoucherSettingsPage() {
  const { hash } = useLocation();
  // A link to a section, such as #refund-policy, lands on it once the page is drawn.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash]);
  return (
    <>
      <Link to=".." relative="path" className="link mt-6 inline-flex items-center gap-1 text-sm">
        <ArrowLeft /> {t('rewards.importHistory.vouchers')}
      </Link>
      <PageHeader
        title={t('rewards.rewards.voucherSettings')}
        description={t('settings.groups.whoApprovesVouchersBeforeMembersCan')}
      />
      <VoucherSettings />
    </>
  );
}
