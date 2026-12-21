import { OrganizationIdRow } from '@/app/organization/components/OrganizationIdRow';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { API_BASE_URL } from '@/app/api-keys/domain/keys';
import { CopyButton } from '@/components/shared/Controls';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS } from '@/components/layout/docs';
import { t } from '@octap/shared/i18n';

/**
 * What a developer puts on the store's website for customer sign-in (`@octap/browser-sdk`): this
 * organization's ID in `createOctapAuth`, ready to copy, and the one setting a site's security
 * policy needs. The sites themselves are listed just below.
 */
export function ConnectWebsite() {
  const { organizationId } = useOrganization();
  const snippet = `import { createOctapAuth } from '@octap/browser-sdk';\n\nconst auth = createOctapAuth({ organizationId: '${organizationId}' });`;
  return (
    <div className="flex flex-col gap-4 rounded-box border border-base-300 bg-base-100 p-4">
      <OrganizationIdRow />
      <div className="relative">
        <pre className="overflow-x-auto rounded-field bg-base-200 p-3 pr-12 font-mono text-xs leading-relaxed">
          <code>{snippet}</code>
        </pre>
        <div className="absolute top-2 right-2">
          <CopyButton value={snippet} />
        </div>
      </div>
      <p className="text-sm opacity-75">
        {t('settings.connectWebsite.csp')}{' '}
        <code className="font-mono text-xs">{`frame-src ${API_BASE_URL}`}</code>
      </p>
      <div>
        <DocsLink href={DOCS.frontendQuickstart}>{t('settings.connectWebsite.guide')}</DocsLink>
      </div>
    </div>
  );
}
