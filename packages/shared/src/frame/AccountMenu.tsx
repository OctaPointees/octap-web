import { Menu } from '@base-ui/react/menu';
import { ArrowClockwise, Moon, SignOut } from 'phosphor-react';
import { useState, type ReactNode } from 'react';
import { useAuth } from '../authentication';
import { notify, useTheme } from '../components';
import { cn } from '../utils';
import { item, popup, separator } from './menuStyles';
import { t } from '../i18n';

/** The signed-in person: who they are, plus refresh and sign-out. The only sign-out in the shell. */
export function AccountMenu({
  roles = [],
  children,
}: {
  /** Badges under the name, such as "Owner" or "System Admin". */
  roles?: string[];
  /** The portal's own items, between dark mode and refresh. */
  children?: ReactNode;
}) {
  const auth = useAuth();
  const theme = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const user = auth.identity?.user;
  if (!user) return null;

  const refresh = () => {
    setRefreshing(true);
    notify.info(t('frame.accountMenu.refreshingRoles'));
    auth
      .refresh()
      .then(
        () => notify.success(t('frame.accountMenu.accessRefreshed')),
        (cause) => notify.error(cause, t('frame.accountMenu.thatDidNotWork')),
      )
      .finally(() => setRefreshing(false));
  };

  return (
    <Menu.Root>
      <Menu.Trigger
        className="flex size-9 shrink-0 items-center justify-center rounded-full outline-none ring-offset-2 ring-offset-base-100 hover:ring-2 hover:ring-base-300 focus-visible:ring-2 focus-visible:ring-primary data-popup-open:ring-2 data-popup-open:ring-base-300"
        aria-label={t('frame.accountMenu.accountMenu')}
        title={user.fullName}
      >
        <img
          src={user.avatarUrl || '/icons/logo_light.png'}
          className="size-8 rounded-full border border-base-300 object-cover"
          alt=""
        />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="end" className="z-50">
          <Menu.Popup className={popup}>
            <div className="flex items-center gap-3 px-3 py-2">
              <img
                src={user.avatarUrl || '/icons/logo_light.png'}
                className="size-10 rounded-full object-cover"
                alt=""
              />
              <div className="min-w-0">
                <div className="truncate font-semibold">{user.fullName}</div>
                <div className="truncate text-xs opacity-65">{user.email}</div>
                {roles.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {roles.map((role) => (
                      <span key={role} className="badge badge-primary badge-soft badge-xs">
                        {role}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className={separator} />
            <Menu.CheckboxItem
              className={item}
              checked={theme.dark}
              onCheckedChange={(dark) => theme.setTheme(dark ? 'octap-dark' : 'octap-light')}
              closeOnClick={false}
            >
              <Moon size={16} />
              <span className="flex-1">{t('frame.accountMenu.darkMode')}</span>
              <input
                type="checkbox"
                aria-hidden
                tabIndex={-1}
                readOnly
                checked={theme.dark}
                className="toggle toggle-xs toggle-primary pointer-events-none"
              />
            </Menu.CheckboxItem>
            {children}
            <Menu.Item className={item} disabled={refreshing} onClick={refresh}>
              <ArrowClockwise size={16} /> {t('frame.accountMenu.refreshAccess')}
            </Menu.Item>
            <Menu.Item
              className={cn(item, 'text-error')}
              disabled={refreshing}
              onClick={auth.signOut}
            >
              <SignOut size={16} /> {t('frame.accountMenu.signOut')}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
