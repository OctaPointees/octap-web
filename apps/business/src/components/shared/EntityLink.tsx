import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { entityHref, type EntityRef } from '@/app/organization/entities';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { cn } from '@/utils/cn';

/**
 * The one way a page names an object it mentions: a link to where it opens, or plain text when the
 * console has no page for it.
 */
export function EntityLink({
  entity,
  children,
  className,
}: {
  entity: EntityRef;
  children: ReactNode;
  className?: string;
}) {
  const { slug } = useOrganization();
  const href = entityHref(slug, entity);
  if (!href) return <span className={className}>{children}</span>;
  return (
    <Link className={cn('link link-hover', className)} to={href}>
      {children}
    </Link>
  );
}
