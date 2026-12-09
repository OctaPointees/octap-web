import { Link } from 'react-router';
import { UsersThree } from 'phosphor-react';
import { Card, EmptyState } from '@/components/shared/Display';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS } from '@/components/layout/docs';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';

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
        title="No members yet"
        description="Customers become members when they sign in from your site. Add your site to Sign-in origins, then add sign-in to it with the frontend quickstart."
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              className="btn btn-primary btn-sm"
              to={`${organizationPath(slug, 'settings')}#sign-in-origins`}
            >
              Sign-in origins
            </Link>
            <DocsLink href={DOCS.frontendQuickstart}>Frontend quickstart</DocsLink>
          </div>
        }
      />
    </Card>
  );
}
