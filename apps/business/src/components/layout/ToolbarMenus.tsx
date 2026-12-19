import { Menu } from '@base-ui/react/menu';
import { useAuth } from '@octap/shared/authentication';
import {
  Buildings,
  CaretDown,
  CaretRight,
  Check,
  ListBullets,
  LockSimple,
  PlugsConnected,
  PlusCircle,
} from 'phosphor-react';
import { useLocation, useNavigate } from 'react-router';
import { useCurrentOrganization } from '@/app/organization/hooks/useOrganization';
import { dashboardPath, organizationPath } from '@/app/organization/utils';
import { cn } from '../../utils/cn';
import {
  AccountMenu as SharedAccountMenu,
  item,
  popup,
  segment,
  separator,
} from '@octap/shared/frame';
import type { NavOption } from '@octap/shared/frame';
import { t } from '@octap/shared/i18n';

const tag =
  'badge badge-outline badge-xs shrink-0 border-base-300 font-semibold uppercase tracking-wider text-base-content/60';

/** The signed-in person, with their role here and the organization's MCP apps. */
export function AccountMenu() {
  const auth = useAuth();
  const organization = useCurrentOrganization();
  const navigate = useNavigate();
  const roles = [
    organization
      ? organization.owner
        ? t('components.toolbarMenus.owner')
        : t('components.toolbarMenus.developer')
      : null,
    auth.identity?.user.systemRole === 'SYSTEM_ADMIN'
      ? t('components.toolbarMenus.systemAdmin')
      : null,
  ].filter((role): role is string => !!role);
  return (
    <SharedAccountMenu roles={roles}>
      {organization && (
        <Menu.Item
          className={item}
          onClick={() => navigate(organizationPath(organization.slug, 'mcp-apps'))}
        >
          <PlugsConnected size={16} /> {t('components.toolbarMenus.connectedMcpApps')}
        </Menu.Item>
      )}
    </SharedAccountMenu>
  );
}

/** The organization segment: name, your role, and a switcher when signed in with Google. */
export function OrganizationMenu({ label }: { label: string }) {
  const { identity } = useAuth();
  const organization = useCurrentOrganization();
  const navigate = useNavigate();
  const name = organization?.membership.name ?? label;
  const role = organization
    ? organization.owner
      ? t('components.toolbarMenus.owner')
      : t('components.toolbarMenus.developer')
    : null;
  const content = (
    <>
      <Buildings size={16} className="shrink-0 opacity-70" />
      <span className="min-w-0 truncate">{name}</span>
      {role && <span className={cn(tag, 'max-sm:hidden')}>{role}</span>}
    </>
  );

  if (!identity) return <span className={cn(segment, 'hover:bg-transparent')}>{content}</span>;

  return (
    <Menu.Root>
      <Menu.Trigger
        className={segment}
        aria-label={t('components.toolbarMenus.switchOrganizationCurrentName', {
          name: name,
        })}
      >
        {content}
        <CaretDown size={14} className="shrink-0 opacity-50" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="start" className="z-50">
          <Menu.Popup className={popup}>
            {identity.organizations.length > 0 && (
              <>
                <div className="px-3 pt-1 pb-1 text-xs font-medium opacity-60">
                  {t('components.toolbarMenus.organizations')}
                </div>
                {identity.organizations.map((org) => {
                  const current = org.organizationId === organization?.organizationId;
                  return (
                    <Menu.Item
                      key={org.organizationId}
                      className={item}
                      onClick={() => !current && navigate(dashboardPath(org))}
                    >
                      <Check size={16} className={cn(!current && 'invisible')} />
                      <span className="min-w-0 flex-1 truncate">{org.name}</span>
                      <span className={tag}>
                        {org.persona === 'BUSINESS_OWNER'
                          ? t('components.toolbarMenus.owner')
                          : t('components.toolbarMenus.developer')}
                      </span>
                    </Menu.Item>
                  );
                })}
                <div className={separator} />
              </>
            )}
            <Menu.Item className={item} onClick={() => navigate('/organizations')}>
              <ListBullets size={16} /> {t('components.toolbarMenus.allOrganizations')}
            </Menu.Item>
            <Menu.Item className={item} onClick={() => navigate('/onboarding')}>
              <PlusCircle size={16} /> {t('components.toolbarMenus.organizationOnboarding')}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** The page in `pages` the URL is on: an exact match for `end` pages, else the longest prefix. */
function currentPage(pages: NavOption[], pathname: string) {
  return pages
    .filter((page) =>
      page.end
        ? pathname === page.path
        : pathname === page.path || pathname.startsWith(`${page.path}/`),
    )
    .sort((a, b) => b.path.length - a.path.length)[0];
}

/** The pages under their sidebar group: the first, unnamed group is "Pages". */
function groupsOf(pages: NavOption[]) {
  const groups: { label: string; pages: NavOption[] }[] = [];
  for (const page of pages) {
    if (page.group || groups.length === 0)
      groups.push({ label: page.group ?? t('components.toolbarMenus.pages'), pages: [] });
    groups[groups.length - 1].pages.push(page);
  }
  return groups;
}

/**
 * The page segment: the panel page you are on (Rewards, Members, ...), with a menu of the sidebar's
 * groups; hovering one opens its pages (Khánh, 2026-12-20). Other apps (`external` links) stay in
 * the side panel.
 */
export function PageMenu({ pages }: { pages: NavOption[] }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const local = pages.filter((page) => !page.external);
  const current = currentPage(local, pathname);
  if (!current) return null;

  return (
    <Menu.Root>
      <Menu.Trigger
        className={segment}
        aria-label={t('components.toolbarMenus.switchPageCurrentLabel', {
          label: current.label,
        })}
      >
        <current.icon size={16} className="shrink-0 opacity-70" />
        <span className="truncate">{current.label}</span>
        <CaretDown size={14} className="shrink-0 opacity-50" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="start" className="z-50">
          <Menu.Popup className={popup}>
            {groupsOf(local).map((group) => {
              const here = group.pages.includes(current);
              return (
                <Menu.SubmenuRoot key={group.label}>
                  <Menu.SubmenuTrigger className={item}>
                    <Check size={16} className={cn(!here && 'invisible')} />
                    <span className="min-w-0 flex-1 truncate">{group.label}</span>
                    <CaretRight size={14} className="shrink-0 opacity-50" aria-hidden />
                  </Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner sideOffset={4} className="z-50">
                      <Menu.Popup className={cn(popup, 'max-h-[70dvh] overflow-y-auto')}>
                        {group.pages.map((page) => (
                          <Menu.Item
                            key={page.path}
                            className={cn(item, page.locked && 'cursor-not-allowed opacity-50')}
                            disabled={!!page.locked}
                            title={page.locked}
                            onClick={() => page !== current && navigate(page.path)}
                          >
                            <Check size={16} className={cn(page !== current && 'invisible')} />
                            <page.icon size={18} className="shrink-0 opacity-70" />
                            <span className="min-w-0 flex-1 truncate">{page.label}</span>
                            {page.locked && <LockSimple size={14} weight="fill" aria-hidden />}
                            {!!page.badge && (
                              <span className="badge badge-primary badge-xs">{page.badge}</span>
                            )}
                          </Menu.Item>
                        ))}
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              );
            })}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
