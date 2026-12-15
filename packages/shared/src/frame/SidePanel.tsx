import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { LockSimple, SidebarSimple, type Icon } from 'phosphor-react';
import { NavLink, useLocation } from 'react-router';
import UseAnimations, { type Animation } from 'react-useanimations';
import chevronsLeft from 'react-useanimations/lib/chevronsLeft';
import chevronsRight from 'react-useanimations/lib/chevronsRight';
import externalLink from 'react-useanimations/lib/externalLink';
import { cn } from '../utils';
import { t } from '../i18n';

export type NavOption = {
  label: string;
  path: string;
  /** Used wherever the option shows outside the side panel (toolbar menus, breadcrumb). */
  icon: Icon;
  /** The side panel's animated icon, played when the row is hovered or focused. */
  animation?: Animation;
  /** Count badge, e.g. items awaiting review. */
  badge?: number;
  end?: boolean;
  /** A heading drawn above this page: it starts a group. A divider while the panel is a rail. */
  group?: string;
  /** Another app (e.g. the admin portal): listed apart from this portal's pages. */
  external?: boolean;
  /** Shown at the icon's corner, such as a dot while the Assistant is writing an answer. */
  adornment?: React.ReactNode;
  /** Not open yet: why, shown on hover and read out. The row shows a lock and isn't a link. */
  locked?: string;
};

type Props = {
  options: NavOption[];
  /** Above the pages, such as a menu switch. Told whether the panel is a rail. */
  header?: (retracted: boolean) => React.ReactNode;
  footer?: React.ReactNode;
  /**
   * Retracts the panel while set, for pages that need the room. The toggle still opens it, for as
   * long as that page is open; the user's own choice comes back after.
   */
  autoRetract?: boolean;
  /** The collapse toggle as a small icon button with room around it, instead of a full-width row. */
  iconToggle?: boolean;
} & React.ComponentProps<'aside'>;

/**
 * The panel retracts to an icon rail, `--size-sidebar-retract` wide: always on md–lg, and on
 * larger screens when the user retracts it with the toggle at the bottom. Labels stay as the
 * accessible name while hidden.
 */
const label = (retracted: boolean) => cn('truncate max-lg:sr-only', retracted && 'sr-only');
const row = (retracted: boolean) =>
  cn(
    'btn btn-block h-9 justify-between rounded-none px-4 text-sm max-lg:justify-center max-lg:px-0 font-medium',
    retracted && 'justify-center px-0',
  );
/** The bottom rows (other apps, the toggle) replay their icon once on hover or focus. */
const HOVER = 'hover-replay';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A page's icon. It plays once when its page becomes active (remounting on the change starts it
 * from the first frame), and stays still otherwise, including under reduced motion.
 */
function ActiveIcon({
  animation,
  active,
  className,
}: {
  animation: Animation;
  active: boolean;
  className: string;
}) {
  return (
    <UseAnimations
      key={String(active)}
      animation={animation}
      interaction="loop"
      loop={false}
      autoplay={active && !reducedMotion()}
      size="1.5em"
      aria-hidden
      className={className}
    />
  );
}

/** Hidden whenever the panel is a rail. */
const railHidden = (retracted: boolean) => cn('max-lg:hidden', retracted && 'hidden');

/** The user's choice survives reloads. Storage can be unavailable, so it falls back to open. */
const retractedKey = 'octap.business.sidebarRetracted';
const savedRetracted = () => {
  try {
    return localStorage.getItem(retractedKey) === 'true';
  } catch {
    return false;
  }
};

/**
 * The line beside the active page. When the page changes it stays where it was, stretches until
 * it reaches the new page, then lets go of the old one, like an inchworm. It sits at the active
 * row at once on first render, and without motion when the user asks for reduced motion.
 */
function useActiveLine(pathname: string, pages: string) {
  const nav = useRef<HTMLElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const last = useRef<{ top: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const list = nav.current;
    const bar = line.current;
    if (!list || !bar) return;
    const active = list.querySelector<HTMLElement>('[data-active]');
    if (!active) {
      bar.style.opacity = '0';
      last.current = null;
      return;
    }
    const box = active.getBoundingClientRect();
    const top = box.top - list.getBoundingClientRect().top;
    const next = { top, height: box.height };
    const from = last.current;
    last.current = next;

    bar.style.opacity = '1';
    bar.style.top = `${next.top}px`;
    bar.style.height = `${next.height}px`;
    if (!from || from.top === next.top) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Stretch to cover both rows, then shrink onto the new one.
    const spanTop = Math.min(from.top, next.top);
    const spanBottom = Math.max(from.top + from.height, next.top + next.height);
    const animation = bar.animate(
      [
        { top: `${from.top}px`, height: `${from.height}px` },
        { top: `${spanTop}px`, height: `${spanBottom - spanTop}px`, offset: 0.5 },
        { top: `${next.top}px`, height: `${next.height}px` },
      ],
      { duration: 250, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
    );
    return () => animation.cancel();
  }, [pathname, pages]);

  return { nav, line };
}

/**
 * A page that isn't open yet: dimmed, with a lock at its icon's corner, and not a link. Says why
 * on hover, and to a screen reader.
 */
function LockedRow({ option, retracted }: { option: NavOption; retracted: boolean }) {
  const why = `${option.label}: ${option.locked}`;
  return (
    <span
      role="link"
      aria-disabled="true"
      title={why}
      className={cn(
        row(retracted),
        'btn-ghost relative cursor-not-allowed border-none text-base-content/40 hover:bg-transparent',
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className={label(retracted)}>{option.label}</span>
        <span className="sr-only">
          {t('frame.sidePanel.locked')}. {option.locked}
        </span>
      </span>
      <span className="relative flex shrink-0">
        <option.icon size="1.6em" aria-hidden />
        <LockSimple
          size="0.9em"
          weight="fill"
          aria-hidden
          className="absolute -right-1 -bottom-1 text-base-content/60"
        />
      </span>
    </span>
  );
}

export default function SidePanel({
  options,
  header,
  footer,
  autoRetract = false,
  iconToggle = false,
  className,
  ...rest
}: Props) {
  const pages = options.filter((opt) => !opt.external);
  const external = options.filter((opt) => opt.external);
  const [chosen, setChosen] = useState(savedRetracted);
  // Opened on a page that retracts it. Forgotten on leaving, so coming back retracts it again.
  const [peeking, setPeeking] = useState(false);
  if (peeking && !autoRetract) setPeeking(false);
  const retracted = autoRetract ? !peeking : chosen;
  const { pathname } = useLocation();
  // The line follows the page, and the menu too: another menu can list the same page elsewhere.
  const { nav: navRef, line: lineRef } = useActiveLine(
    pathname,
    // The rail hides the group headings, so the rows move when it opens or closes.
    `${retracted}|${pages.map((page) => page.path).join('|')}`,
  );
  const toggle = () => {
    if (autoRetract) {
      setPeeking(!peeking);
      return;
    }
    setChosen(!chosen);
    try {
      localStorage.setItem(retractedKey, String(!chosen));
    } catch {
      /* Storage can be unavailable (private mode, blocked site data). */
    }
  };

  return (
    <aside
      {...rest}
      className={cn(
        'flex w-52 shrink-0 flex-col overflow-x-hidden overflow-y-auto bg-base-200 text-base-content transition-[width] duration-200 max-md:hidden max-lg:w-(--size-sidebar-retract)',
        retracted && 'w-(--size-sidebar-retract)',
        className,
      )}
    >
      {/* Below lg the panel is always a rail, so the toggle only shows on larger screens. */}
      {iconToggle ? (
        <div
          className={cn(
            'flex px-3 pt-3 pb-2 max-lg:hidden',
            retracted ? 'justify-center px-0' : 'justify-end',
          )}
        >
          <button
            type="button"
            onClick={toggle}
            aria-expanded={!retracted}
            aria-label={
              retracted ? t('frame.sidePanel.expandSidebar') : t('frame.sidePanel.collapseSidebar')
            }
            title={
              retracted ? t('frame.sidePanel.expandSidebar') : t('frame.sidePanel.collapseSidebar')
            }
            className={cn(
              'btn btn-ghost btn-sm text-xs font-medium text-base-content/70 hover:bg-base-300/60 hover:text-base-content',
              retracted ? 'btn-square' : 'w-full justify-between px-3',
            )}
          >
            {!retracted && (
              <span className="truncate whitespace-nowrap">
                {t('frame.sidePanel.collapseSidebar')}
              </span>
            )}
            <SidebarSimple size={18} aria-hidden />
          </button>
        </div>
      ) : (
        <UseAnimations
          // Remounts on toggle, so the new chevrons start from their first frame.
          key={String(retracted)}
          animation={retracted ? chevronsRight : chevronsLeft}
          interaction={HOVER}
          render={(eventProps, animationProps) => (
            <button
              {...eventProps}
              type="button"
              onClick={toggle}
              aria-expanded={!retracted}
              title={
                retracted
                  ? t('frame.sidePanel.expandSidebar')
                  : t('frame.sidePanel.collapseSidebar')
              }
              className={cn(
                row(retracted),
                'btn-ghost border-x-0 border-b-0 border-t border-base-300 text-xs text-base-content/70 hover:bg-base-300/60 hover:text-base-content max-lg:hidden',
              )}
            >
              <span className={label(retracted)}>
                {retracted
                  ? t('frame.sidePanel.expandSidebar')
                  : t('frame.sidePanel.collapseSidebar')}
              </span>
              <span
                {...animationProps}
                aria-hidden
                className="shrink-0"
                style={{ ...animationProps.style, width: '1.6em', height: '1.6em' }}
              />
            </button>
          )}
        />
      )}

      {header && <div className="border-b border-base-300">{header(retracted)}</div>}
      <nav ref={navRef} aria-label={t('frame.sidePanel.pages')} className="relative flex flex-col">
        <span
          ref={lineRef}
          aria-hidden
          className="pointer-events-none absolute right-0 z-4 w-(--size-sidebar-thumb) bg-primary opacity-0"
        />
        {pages.map((opt) => (
          <Fragment key={opt.path}>
            {opt.group && (
              <div role="presentation" className="mt-1.5 border-t border-base-300 first:mt-0">
                <span
                  className={cn(
                    'block px-4 pt-2.5 pb-0.5 text-xs font-semibold tracking-wide text-base-content/50 uppercase',
                    railHidden(retracted),
                  )}
                >
                  {opt.group}
                </span>
              </div>
            )}
            {opt.locked ? (
              <LockedRow option={opt} retracted={retracted} />
            ) : (
              <NavLink to={opt.path} end={opt.end} title={opt.label}>
                {({ isActive }) => {
                  const iconClass = cn(
                    'shrink-0 transition-transform duration-(--motion-base) ease-enter',
                    { '-translate-x-1': isActive },
                  );

                  return (
                    <span
                      data-active={isActive || undefined}
                      className={cn(
                        row(retracted),
                        opt.adornment && 'relative',
                        isActive
                          ? 'border-none bg-primary/10 text-primary'
                          : 'btn-ghost border-none text-base-content/80 hover:bg-base-300/60 hover:text-base-content',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className={label(retracted)}>{opt.label}</span>
                        {!!opt.badge && (
                          <span
                            className={cn(
                              'badge badge-sm',
                              railHidden(retracted),
                              isActive ? 'badge-primary' : 'badge-neutral',
                            )}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </span>
                      {opt.adornment && (
                        <span className="absolute top-2 right-3.5 z-1 flex">{opt.adornment}</span>
                      )}
                      {opt.animation ? (
                        <ActiveIcon
                          animation={opt.animation}
                          active={isActive}
                          className={iconClass}
                        />
                      ) : (
                        <opt.icon
                          size="1.6em"
                          weight={isActive ? 'fill' : 'regular'}
                          className={iconClass}
                        />
                      )}
                    </span>
                  );
                }}
              </NavLink>
            )}
          </Fragment>
        ))}
      </nav>

      <div className="flex-1 flex items-end">
        <div
          className="bg-pattern-grid size-full max-h-36 transition-opacity"
          style={{ backgroundSize: '29px 29px', opacity: retracted ? 0.03 : 0.05 }}
        />
      </div>

      {footer}

      {external.length > 0 && (
        <nav
          aria-label={t('frame.sidePanel.otherApps')}
          className="flex flex-col border-t border-base-300"
        >
          {external.map((opt) => (
            <UseAnimations
              key={opt.path}
              animation={externalLink}
              interaction={HOVER}
              render={(eventProps, animationProps) => (
                <a
                  {...eventProps}
                  href={opt.path}
                  title={opt.label}
                  className={cn(
                    row(retracted),
                    'btn-ghost border-none text-sm text-base-content/70 hover:bg-base-300/60 hover:text-base-content',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {opt.animation ? (
                      <UseAnimations
                        animation={opt.animation}
                        interaction={HOVER}
                        size="1.2em"
                        aria-hidden
                        className={cn('shrink-0', railHidden(retracted))}
                      />
                    ) : (
                      <opt.icon size="1.2em" className={cn('shrink-0', railHidden(retracted))} />
                    )}
                    <span className={label(retracted)}>{opt.label}</span>
                  </span>
                  <span
                    {...animationProps}
                    aria-hidden
                    className="shrink-0"
                    style={{ ...animationProps.style, width: '1.2em', height: '1.2em' }}
                  />
                </a>
              )}
            />
          ))}
        </nav>
      )}
    </aside>
  );
}
