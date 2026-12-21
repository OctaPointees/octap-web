import type { ReactNode } from 'react';
import { CopyButton } from '@/components/shared/Controls';
import { useOrganization } from '../hooks/useOrganization';
import { t } from '@octap/shared/i18n';

/**
 * The organization's ID with a copy button, where a developer needs it: next to a new API key, on
 * the API keys page and on Customer sign-in, as `createOctapAuth({ organizationId })` takes it. Not
 * a secret; a key never needs it, since Core knows a key's organization.
 */
export function OrganizationIdRow({ hint }: { hint?: ReactNode }) {
  const { organizationId } = useOrganization();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-field border border-base-300 bg-base-100 px-3 py-2">
        <span className="text-sm font-medium">{t('organization.organizationId.label')}</span>
        <code className="min-w-0 flex-1 truncate font-mono text-sm select-all">
          {organizationId}
        </code>
        <CopyButton value={organizationId} label={t('organization.organizationId.copy')} />
      </div>
      {hint && <p className="text-xs opacity-65">{hint}</p>}
    </div>
  );
}
