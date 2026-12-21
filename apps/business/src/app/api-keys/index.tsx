import { useState } from 'react';
import { Key, Plus } from 'phosphor-react';
import type { ApiKey } from './domain/keys';
import { Button, useRowFlash } from '@octap/shared/components';
import { Segmented } from '@/components/shared/Controls';
import { Card, EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { OrganizationIdRow } from '@/app/organization/components/OrganizationIdRow';
import { CreateKeyDialog } from './components/CreateKeyDialog';
import { KeyTable } from './components/KeyTable';
import { RenameKeyDialog } from './components/RenameKeyDialog';
import { RevokeKeyDialog } from './components/RevokeKeyDialog';
import { isActiveKey } from './domain/keys';
import { useApiKeys } from './hooks/useApiKeys';
import { Loader } from '@/components/shared/Loader';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS } from '@/components/layout/docs';
import { t } from '@octap/shared/i18n';
import { useUrlFilters } from '@/utils/useUrlFilters';

type View = 'active' | 'revoked';
const VIEW_PARAMS = ['view'] as const;

/** The organization's API keys. Both Owners and Developers work here, within Core's key rules. */
export default function ApiKeysPage() {
  const { owner } = useOrganization();
  const keys = useApiKeys();
  const { flashRow, isFlashing } = useRowFlash();
  // In the address, so Back from a key's page returns to the revoked list.
  const url = useUrlFilters(VIEW_PARAMS);
  const view: View = url.values.view === 'revoked' ? 'revoked' : 'active';
  const setView = (next: View) => url.set({ view: next === 'revoked' ? next : '' });
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<ApiKey | null>(null);
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  const groups: Record<View, ApiKey[]> = {
    active: keys.data?.filter(isActiveKey) ?? [],
    revoked: keys.data?.filter((key) => !isActiveKey(key)) ?? [],
  };
  // The tabs hide without revoked keys, as after switching organization, so don't stay on one.
  const shownView: View = groups.revoked.length ? view : 'active';
  const tab = (value: View, label: string) => ({
    value,
    label: (
      <>
        {label}
        <span className="text-xs opacity-70 tabular-nums">{groups[value].length}</span>
      </>
    ),
  });

  return (
    <>
      <PageHeader
        title={t('api-keys.apiKeys.apiKeys')}
        description={t('api-keys.apiKeys.yourServerUsesTheseKeysTo')}
        actions={
          <>
            <DocsLink href={DOCS.apiKeys}>{t('api-keys.apiKeys.keysAndScopes')}</DocsLink>
            <Button className="btn-primary" onClick={() => setCreating(true)}>
              <span className="flex items-center gap-2">
                <Plus size={16} aria-hidden />
                {t('api-keys.apiKeys.createKey')}
              </span>
            </Button>
          </>
        }
      />

      <div className="mb-6 max-w-2xl">
        <OrganizationIdRow hint={t('api-keys.apiKeys.organizationIdHint')} />
      </div>

      {keys.error ? (
        <ErrorState error={keys.error} onRetry={() => void keys.refetch()} />
      ) : !keys.data ? (
        <Loader variant="loading2" size="lg" block className="min-h-64" />
      ) : !keys.data.length ? (
        <Card className="animate-reveal">
          <EmptyState
            icon={Key}
            title={t('api-keys.apiKeys.noApiKeysYet')}
            description={t('api-keys.apiKeys.createAKeyToConnectYour')}
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button className="btn-primary btn-sm" onClick={() => setCreating(true)}>
                  {t('api-keys.apiKeys.createKey')}
                </Button>
                <DocsLink href={DOCS.quickstart}>
                  {t('api-keys.apiKeys.backendQuickstart')}
                </DocsLink>
              </div>
            }
          />
        </Card>
      ) : (
        <div className="animate-reveal flex flex-col gap-4">
          {groups.revoked.length > 0 && (
            <Segmented
              value={shownView}
              onValueChange={setView}
              options={[
                tab('active', t('api-keys.apiKeys.active')),
                tab('revoked', t('api-keys.apiKeys.revoked')),
              ]}
            />
          )}
          <KeyTable
            key={shownView}
            keys={groups[shownView]}
            owner={owner}
            emptyMessage={
              shownView === 'active'
                ? t('api-keys.apiKeys.noActiveKeysCreateOneTo')
                : t('api-keys.apiKeys.noRevokedKeys')
            }
            isHighlighted={isFlashing}
            onRename={setRenaming}
            onRevoke={setRevoking}
          />
        </div>
      )}

      <CreateKeyDialog
        open={creating}
        onCreated={(id) => {
          setView('active');
          flashRow(id);
        }}
        onClose={() => setCreating(false)}
      />
      <RenameKeyDialog apiKey={renaming} onRenamed={flashRow} onClose={() => setRenaming(null)} />
      <RevokeKeyDialog apiKey={revoking} onClose={() => setRevoking(null)} />
    </>
  );
}
