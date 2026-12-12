import { Link } from 'react-router';
import { UsersThree } from 'phosphor-react';
import { Card, EmptyState } from '@/components/shared/Display';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS } from '@/components/layout/docs';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { t } from '@octap/shared/i18n';

/**
 * The members list before anyone has joined. Customers only become members by signing in from a
 * site on the Sign-in origins list, so say that and lead there.
 */
export function NoMembers() {
  const { slug } = useOrganization();
  return (
    <Card className="animate-reveal">
      <EmptyState
        icon={UsersThree}
        title={t('members.noMembers.noMembersYet')}
        description={t('members.noMembers.customersBecomeMembersWhenTheySign')}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              className="btn btn-primary btn-sm"
              to={`${organizationPath(slug, 'settings')}#sign-in-origins`}
            >
              {t('members.noMembers.signInOrigins')}
            </Link>
            <DocsLink href={DOCS.frontendQuickstart}>
              {t('members.noMembers.frontendQuickstart')}
            </DocsLink>
          </div>
        }
      />
    </Card>
  );
}
