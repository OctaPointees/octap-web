import { MagnifyingGlass, Minus, Plus, SignOut, Square, User, type Icon } from 'phosphor-react';

import { Button, useTheme } from '@octap/shared/components';
import { PageLogo } from '../shared/PageLogo';
import { NavLink } from 'react-router';
import { cn, wait } from '@octap/shared/utils';
import { Input, Menu } from '@base-ui/react';

import { useRef, useState } from 'react';
import { useAuth } from '@octap/shared/authentication';
import { LanguageToggle } from '@octap/shared/language';
import { t } from '@octap/shared/i18n';

const NAV_CLSS = {
  nav: 'btn btn-block btn-soft text-right h-full overflow-hidden px-3 2xl:px-4 py-1 gap-2 2xl:gap-4 group-hover:translate-y-0 transition-all',
};

export type NavOption = {
  label: string;
  path: string;
  icon: Icon;
  /** Count badge, e.g. items awaiting review. */
  badge?: number;
  /** A dot on the icon, such as unread notifications. */
  dot?: boolean;
  end?: boolean;
};

type Props = {
  subtitle?: string;
  options: NavOption[];
  footer?: React.ReactNode;
};

export function TopBarNavigation(props: Props) {
  const { subtitle, options } = props;

  return (
    <div className="flex items-center h-20 gap-4 p-4 group">
      <PageLogo subtitle={subtitle} className="w-80" />

      <nav className="flex items-center flex-1 h-full gap-2 overflow-y-hidden">
        {options.map((opt) => {
          const Icon = opt.icon ?? Square;

          return (
            <NavLink key={opt.path} to={opt.path} className="flex-auto min-w-0 h-full max-w-60">
              {({ isActive }) => (
                <span
                  className={cn(NAV_CLSS.nav, {
                    'btn-primary btn-active': isActive,
                  })}
                >
                  <span className="relative inline-flex">
                    <Icon className="size-6 2xl:size-8" weight={isActive ? 'fill' : 'bold'} />
                    {opt.dot && (
                      <span
                        aria-hidden
                        className="absolute top-0 left-0 size-2.5 rounded-full bg-primary ring-2 ring-base-100"
                      />
                    )}
                  </span>
                  <span className="flex-1 min-w-0 truncate">{opt.label}</span>
                  {!!opt.badge && (
                    <span className="badge badge-error badge-sm shrink-0">
                      {opt.badge > 99 ? '99+' : opt.badge}
                    </span>
                  )}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <LanguageToggle />
      <SearchBar />
    </div>
  );
}

function SearchBar() {
  const inpRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [focus, setFocus] = useState(false);

  const focusInput = () => {
    inpRef.current?.focus();
  };

  const showInput = query.length || focus;

  return (
    <div className="h-full gap-0 p-0 input input-ghost group w-fit">
      <Button
        className={cn('h-full min-w-0 btn-primary btn-soft', {
          'rounded-r-none btn-active': showInput,
        })}
        onClick={focusInput}
      >
        <MagnifyingGlass size="1.5em" />
      </Button>

      <Input
        placeholder={t('components.topBarNavigation.search')}
        className={cn('min-w-0 w-0 p-0 transition-all rounded-r-field', {
          'px-3 w-64 border border-primary': showInput,
        })}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        ref={inpRef}
        value={query}
        onValueChange={setQuery}
      />

      <AccountInfo />
    </div>
  );
}

const ACC_CLSS = {
  Trigger:
    'size-12 ml-4 outline-2 outline-base-300 hover:outline-primary rounded-box overflow-hidden cursor-pointer transition-all',
  Item: 'btn p-3 text-left! h-auto',
  Popup: 'menu bg-base-200 w-92 border-1 border-base-300 rounded-field shadow-lg',
  Separator: 'divider my-0',
};

function AccountInfo() {
  const user = useAuth().identity?.user;

  // useEffect(() => {
  //   client.console.me().then((res) => {
  //     const { data } = res;
  //     setUser(data?.data ?? null);
  //   });
  // }, [client]);

  if (user == null) {
    return <div className={ACC_CLSS.Trigger}></div>;
  }

  // if (user === 0) {
  //   return (
  //     <div className={styles.Trigger}>
  //       <div className="flex items-center justify-center size-full">
  //         <span className="loading"></span>
  //       </div>
  //     </div>
  //   );
  // }

  return (
    <Menu.Root>
      <Menu.Trigger>
        <div className={ACC_CLSS.Trigger}>
          <div className="flex items-center justify-center size-full">
            <User size="2em" />
          </div>
        </div>
      </Menu.Trigger>

      <Menu.Portal className="">
        <Menu.Positioner sideOffset={8} align="start">
          <Menu.Popup className={ACC_CLSS.Popup}>
            <div className="p-2 truncate">
              <div className="font-bold">
                {user.fullName} ({user.systemRole})
              </div>
              <div>{user.email}</div>
            </div>

            {/* <Menu.Item className={styles.Item}>
              <div className="flex-1">View Profile</div>
              <User size="1.5em" />
            </Menu.Item> */}
            <ZoomAdjustMenuItem />
            <DarkModeMenuItem />
            <Menu.Separator className={ACC_CLSS.Separator} />
            <LogoutButton />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function ZoomAdjustMenuItem() {
  const VAR = '--global-font-size';
  const ROOT = document.documentElement;
  const MIN = 12;
  const MAX = 20;

  const getSizeFromVar = () => {
    const size = Number(getComputedStyle(ROOT).getPropertyValue(VAR));
    return isNaN(size) ? 16 : size;
  };

  const [size, setSize] = useState(() => getSizeFromVar());

  const update = (v = 16) => [ROOT.style.setProperty(VAR, v + ''), v][1] as number;
  const clamp = (v: number) => (v < MIN ? MIN : v > MAX ? MAX : v);
  const inc = () => setSize(update(clamp(size + 1)));
  const dec = () => setSize(update(clamp(size - 1)));

  return (
    <Menu.Item className={'p-2 flex items-center'} closeOnClick={false}>
      <div className="flex-1">
        {t('components.topBarNavigation.fontSizeMinMax', {
          MIN: MIN,
          MAX: MAX,
        })}
      </div>

      <div className="*:btn-sm flex items-center">
        <Button children={<Minus />} className="btn-soft btn-square" onClick={dec} />
        <div className="pointer-events-none btn">{size}</div>
        <Button children={<Plus />} className="btn-soft btn-square" onClick={inc} />
      </div>
    </Menu.Item>
  );
}

function DarkModeMenuItem() {
  const theme = useTheme();

  return (
    <Menu.CheckboxItem
      className="p-2 flex items-center cursor-pointer rounded-field data-highlighted:bg-base-300"
      checked={theme.dark}
      onCheckedChange={(dark) => theme.setTheme(dark ? 'octap-dark' : 'octap-light')}
      closeOnClick={false}
    >
      <div className="flex-1">{t('components.topBarNavigation.darkMode')}</div>
      <input
        type="checkbox"
        aria-hidden
        tabIndex={-1}
        readOnly
        checked={theme.dark}
        className="toggle toggle-primary pointer-events-none"
      />
    </Menu.CheckboxItem>
  );
}

function LogoutButton() {
  const [loading, setLoading] = useState(false);
  const { signOut } = useAuth();

  const logout = async () => {
    setLoading(true);
    wait(1000 + Math.random() * 1000).then(signOut);
  };

  return (
    <Menu.Item
      render={() => (
        <Button className="btn-error" onClick={logout} icon={SignOut} loading={loading}>
          {t('components.topBarNavigation.logOut')}
        </Button>
      )}
    ></Menu.Item>
  );
}
