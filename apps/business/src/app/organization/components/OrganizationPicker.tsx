import { Menu } from '@base-ui/react/menu';
import {
  Archive,
  ArrowRight,
  Buildings,
  Code,
  Copy,
  DotsThreeVertical,
  Gear,
  Hourglass,
  Info,
  Pause,
  ShieldCheck,
  User,
  type Icon,
} from 'phosphor-react';
import { useEffect, useState } from 'react';
import { cn } from '@/utils/cn';
import MagnetLines from '@/components/shared/MagnetLines';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@octap/shared/authentication';
import { initials } from '@/app/members/components/initials';
import { useOnboarding } from '../hooks/useOnboarding';
import { useOrganizationRequests } from '../hooks/useOrganizationRequests';
import { organizationPath } from '../utils';
import type { ConsoleIdentity } from '@octap/shared/authentication';
import type {
  ConsoleOrganizationsApplicationsResponse,
  OrganizationPersona,
  OrganizationType,
} from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';
import { fmtDate } from '@/utils/format';

type OrganizationApplication = ConsoleOrganizationsApplicationsResponse[number];

type Status = 'ACTIVE' | 'PENDING_REVIEW' | 'SUSPENDED' | 'ARCHIVED';

/** One card: an organization you can open, or one of your requests that you cannot yet. */
interface Entry {
  key: string;
  organizationId?: string;
  name: string;
  slug?: string;
  organizationType?: OrganizationType | null;
  representativeName?: string | null;
  /** The display logo the Owner set, if any. Requests have none. */
  logoUrl?: string | null;
  status: Status;
  /** Only for organizations you can open: your role there. */
  persona?: OrganizationPersona;
  /** Why it is not active, shown in the info tip. */
  note?: string;
}

const typeLabel: Record<OrganizationType, string> = {
  get COMPANY() {
    return t('organization.organizationPicker.company');
  },
  get INDIVIDUAL_HOUSEHOLD() {
    return t('organization.organizationPicker.individualOrHousehold');
  },
};
const ORDER: Status[] = ['ACTIVE', 'PENDING_REVIEW', 'SUSPENDED', 'ARCHIVED'];

/**
 * Active organizations come from the sign-in identity (Core lists only active memberships of
 * active organizations). Pending review and archived ones come from your own organization
 * requests: Core archives an organization when its request is rejected. Suspended ones come from
 * the identity too (`suspendedOrganizations`, OCT-439): OctaP's notice, the date and whom to write,
 * never why.
 */
function entries(identity: ConsoleIdentity, applications: OrganizationApplication[] = []): Entry[] {
  const active: Entry[] = identity.organizations.map((org) => ({
    key: `org-${org.organizationId}`,
    organizationId: org.organizationId,
    name: org.name,
    slug: org.slug,
    organizationType: org.organizationType,
    representativeName: org.representativeName,
    logoUrl: org.logoUrl,
    status: 'ACTIVE',
    persona: org.persona,
  }));
  const suspended: Entry[] = (identity.suspendedOrganizations ?? []).map((org) => ({
    key: `suspended-${org.organizationId}`,
    organizationId: org.organizationId,
    name: org.name,
    slug: org.slug,
    status: 'SUSPENDED',
    persona: org.persona,
    note: [
      t('organization.organizationPicker.suspendedByOctapOn', { date: fmtDate(org.suspendedAt) }),
      org.notice,
      org.contactEmail
        ? t('organization.organizationPicker.suspendedContact', { email: org.contactEmail })
        : null,
    ]
      .filter(Boolean)
      .join(' '),
  }));
  const known = new Set(
    [...identity.organizations, ...(identity.suspendedOrganizations ?? [])].map(
      (org) => org.organizationId,
    ),
  );
  const requested: Entry[] = applications
    .filter((request) => request.status !== 'APPROVED' && !known.has(request.organizationId))
    .map((request) => ({
      key: `request-${request.id}`,
      organizationId: request.organizationId,
      name: request.name,
      slug: request.slug,
      organizationType: request.organizationType,
      representativeName: request.representativeName,
      status: request.status === 'PENDING' ? 'PENDING_REVIEW' : 'ARCHIVED',
      note:
        request.status === 'PENDING'
          ? request.verificationStatus === 'IN_REVIEW'
            ? t('organization.organizationPicker.octapIsReviewingItsVerification')
            : t('organization.organizationPicker.verifyItToStartUsingIt')
          : request.status === 'CANCELLED'
            ? t('organization.organizationPicker.thisRequestWasCancelled')
            : request.reason
              ? t('organization.organizationPicker.requestRejectedReason', {
                  reason: request.reason,
                })
              : t('organization.organizationPicker.thisRequestWasRejected'),
    }));
  return [...active, ...suspended, ...requested].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status),
  );
}

/** "Good morning" and so on, by the hour on the viewer's own clock. */
function greeting(hour = new Date().getHours()) {
  if (hour >= 5 && hour < 12) return t('organization.organizationPicker.goodMorning');
  if (hour >= 12 && hour < 17) return t('organization.organizationPicker.goodAfternoon');
  if (hour >= 17 && hour < 22) return t('organization.organizationPicker.goodEvening');
  return t('organization.organizationPicker.goodNight');
}

/** The organization list: every organization you belong to or asked to create. */
export function OrganizationPicker() {
  const { identity } = useAuth();
  const navigate = useNavigate();
  const requests = useOrganizationRequests();
  const onboarding = useOnboarding();
  if (!identity) return null;
  const list = entries(identity, requests.data);
  const usage = onboarding.data;
  const active = list.filter((entry) => entry.status === 'ACTIVE').length;
  const pending = list.filter((entry) => entry.status === 'PENDING_REVIEW').length;

  return (
    <>
      <PickerBackground />
      <div className="relative z-1 mx-auto flex w-full max-w-(--size-article) flex-col gap-6 pt-4">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {greeting()}, {identity.user.fullName}
            </h1>
            <p className="mt-1 text-sm opacity-70">
              {active
                ? t('organization.organizationPicker.youHaveAccessTo', { count: active })
                : t('organization.organizationPicker.yourAccountHasNoActiveOrganization')}
              {pending > 0 &&
                ` ${t('organization.organizationPicker.nPendingReview', { count: pending })}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {usage && (
              <span className="text-xs tabular-nums opacity-70">
                {t('organization.organizationPicker.organizationsUsed', {
                  count: usage.organizationCount,
                  limit: usage.organizationLimit,
                })}
              </span>
            )}
            <Link className="btn btn-primary btn-sm" to="/onboarding">
              {t('organization.organizationPicker.newOrganization')}
            </Link>
          </div>
        </header>

        <div className="">
          {/* <AccountPanel identity={identity} active={active} pending={pending} /> */}
        </div>

        {list.length === 0 ? (
          <section className="flex flex-col items-center gap-3 rounded-box border border-dashed border-base-300 bg-base-100 px-6 py-16 text-center">
            <h2 className="text-lg font-semibold">
              {t('organization.organizationPicker.noOrganizationsYet')}
            </h2>
            <p className="max-w-md text-sm opacity-70">
              {t('organization.organizationPicker.requestANewOrganizationOrAsk')}
            </p>
            <Link className="btn btn-primary btn-sm mt-2" to="/onboarding">
              {t('organization.organizationPicker.createAnOrganization')}
            </Link>
          </section>
        ) : (
          <ul
            aria-label={t('organization.organizationPicker.organizations')}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {list.map((entry) => (
              <li key={entry.key}>
                <OrganizationCard
                  entry={entry}
                  onOpen={
                    entry.persona && entry.slug
                      ? () => navigate(organizationPath(entry.slug!))
                      : // Created but not verified: it opens on its verification, the only page it has.
                        entry.status === 'PENDING_REVIEW' && entry.organizationId
                        ? () => navigate(`/verify/${entry.organizationId}`)
                        : undefined
                  }
                  onSettings={
                    // Every member can read the settings; only the Owner can change them.
                    entry.persona && entry.slug
                      ? () => navigate(organizationPath(entry.slug!, 'settings'))
                      : undefined
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

/**
 * Who is signed in: their Google profile, how many organizations they can open and have waiting
 * for review, and the way to request a new one. Not shown for now; kept for when it returns.
 */
export function AccountPanel({
  identity,
  active,
  pending,
}: {
  identity: ConsoleIdentity;
  active: number;
  pending: number;
}) {
  const { user } = identity;
  const [broken, setBroken] = useState(false);
  const stats = [
    {
      label:
        active === 1
          ? t('organization.organizationPicker.activeOrganization')
          : t('organization.organizationPicker.activeOrganizations'),
      value: active,
    },
    { label: t('organization.organizationPicker.pendingReview'), value: pending },
  ];

  return (
    <aside
      aria-label={t('organization.organizationPicker.yourAccount')}
      className="flex flex-col rounded-box border border-base-300 bg-base-100 lg:self-start"
    >
      <div className="flex min-w-0 items-center gap-4 p-5">
        {user.avatarUrl && !broken ? (
          <img
            src={user.avatarUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
            className="size-16 shrink-0 rounded-full border border-base-300 object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary"
          >
            {initials(user.fullName)}
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <p className="truncate font-semibold" title={user.fullName}>
            {user.fullName}
          </p>
          <p className="truncate text-sm opacity-65" title={user.email}>
            {user.email}
          </p>
          <span className="badge badge-soft badge-sm">
            {user.systemRole === 'SYSTEM_ADMIN'
              ? t('organization.organizationPicker.systemAdmin')
              : t('organization.organizationPicker.businessAccount')}
          </span>
        </div>
      </div>

      <dl className="flex flex-col gap-3 border-y border-base-300 px-5 py-4">
        {stats.map((stat) => (
          <div key={stat.label} className="flex items-baseline justify-between gap-4">
            <dt className="text-sm opacity-70">{stat.label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <div className="p-5">
        <Link className="btn btn-primary w-full" to="/onboarding">
          {t('organization.organizationPicker.newOrganization')}
        </Link>
      </div>
    </aside>
  );
}

/** The organization's logo, or its initials when it has none or the image fails to load. */
function OrganizationAvatar({
  name,
  logoUrl,
  muted,
}: {
  name: string;
  logoUrl?: string | null;
  muted?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const box = cn('size-11 shrink-0 rounded-field border border-base-300', muted && 'opacity-60');
  if (logoUrl && !broken)
    return (
      <img
        src={logoUrl}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={cn(box, 'bg-base-100 object-contain p-1')}
      />
    );
  return (
    <span
      aria-hidden
      className={cn(
        box,
        'flex items-center justify-center bg-primary/10 text-sm font-semibold text-primary',
      )}
    >
      {initials(name)}
    </span>
  );
}

const menuItem =
  'flex cursor-pointer items-center gap-2.5 rounded-field px-3 py-2 text-sm outline-none data-highlighted:bg-base-200';
const chip =
  'inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-field border border-base-300 px-2 py-0.5 text-xs';

/** States other than active. The state line at the bottom of the card names them. */
const STATUS: Record<Exclude<Status, 'ACTIVE'>, { label: string; icon: Icon; card?: string }> = {
  PENDING_REVIEW: {
    get label() {
      return t('organization.organizationPicker.notVerified');
    },

    icon: Hourglass,
  },
  SUSPENDED: {
    get label() {
      return t('organization.organizationPicker.suspended');
    },

    icon: Pause,
    card: 'border-warning/40 bg-warning/10',
  },
  ARCHIVED: {
    get label() {
      return t('organization.organizationPicker.archived');
    },

    icon: Archive,
  },
};
const ownerTip = () => t('organization.organizationPicker.ownersManageOrganizationSettingsTheTeam');
const developerTip = () => t('organization.organizationPicker.developersManageApiKeysWebhooksAnd');

/**
 * One organization, laid out like a Supabase project card: logo, name and slug, chips for its
 * profile, its state at the bottom, and a menu in the corner. An organization you can open
 * opens through a full-size button behind the content; the menu and the info tip sit above
 * that button so they stay clickable. Others (pending review, suspended, archived) do not open.
 */
function OrganizationCard({
  entry,
  onOpen,
  onSettings,
}: {
  entry: Entry;
  onOpen?: () => void;
  onSettings?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const type = entry.organizationType ? typeLabel[entry.organizationType] : null;
  const representative = entry.representativeName?.trim() || null;
  const owner = entry.persona === 'BUSINESS_OWNER';
  const status = entry.status === 'ACTIVE' ? null : STATUS[entry.status];
  const StateIcon = status ? status.icon : owner ? ShieldCheck : Code;
  const stateLabel = status
    ? status.label
    : owner
      ? t('organization.organizationPicker.ownerAccess')
      : t('organization.organizationPicker.developerAccess');
  const tip = status ? entry.note : owner ? ownerTip() : developerTip();

  const copyId = () =>
    void navigator.clipboard
      ?.writeText(entry.organizationId ?? '')
      .then(() => setCopied(true))
      .catch(() => {});
  const hasMenu = !!entry.organizationId;

  return (
    <article
      className={cn(
        'relative flex h-full min-h-48 flex-col rounded-box border border-base-300 bg-base-200/40 p-5',
        onOpen && [
          'group bg-base-100 transition-[translate,border-color,box-shadow] duration-200 ease-out',
          // Pointed at, or reached by keyboard: the card lifts, takes the brand colour and glows.
          'hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10',
          'has-[button[data-open]:focus-visible]:-translate-y-1 has-[button[data-open]:focus-visible]:outline-2 has-[button[data-open]:focus-visible]:outline-offset-2 has-[button[data-open]:focus-visible]:outline-primary',
          'motion-reduce:translate-y-0!',
          // A wash of the brand colour rising from the bottom, faded in.
          'before:pointer-events-none before:absolute before:inset-0 before:rounded-box before:bg-linear-to-t before:from-primary/5 before:to-transparent before:to-60% before:opacity-0 before:transition-opacity before:duration-200 hover:before:opacity-100 has-[button[data-open]:focus-visible]:before:opacity-100',
        ],
        status?.card,
      )}
    >
      {onOpen && (
        <button
          type="button"
          data-open
          onClick={onOpen}
          aria-label={t('organization.organizationPicker.openName', {
            name: entry.name,
          })}
          className="absolute inset-0 cursor-pointer rounded-box outline-none"
        />
      )}

      <div className="pointer-events-none relative flex min-w-0 flex-1 flex-col">
        <div className={cn('flex min-w-0 items-center gap-3', hasMenu && 'pr-8')}>
          <span className="shrink-0 transition-transform duration-200 ease-out group-hover:scale-110 motion-reduce:scale-100!">
            <OrganizationAvatar name={entry.name} logoUrl={entry.logoUrl} muted={!!status} />
          </span>
          <div className="min-w-0">
            <h2
              className={cn(
                'truncate font-semibold transition-colors group-hover:text-primary',
                status && 'opacity-75',
              )}
              title={entry.name}
            >
              {entry.name}
            </h2>
            {entry.slug && <p className="truncate text-sm opacity-60">{entry.slug}</p>}
          </div>
        </div>

        <div className="mt-4 flex min-w-0 flex-wrap gap-2">
          {type || representative ? (
            <>
              {type && (
                <span className={chip}>
                  <Buildings size={14} className="shrink-0 opacity-70" />
                  <span className="truncate">{type}</span>
                </span>
              )}
              {representative && (
                <span
                  className={chip}
                  title={t('organization.organizationPicker.representativeRepresentative', {
                    representative: representative,
                  })}
                >
                  <User size={14} className="shrink-0 opacity-70" />
                  <span className="truncate">{representative}</span>
                </span>
              )}
            </>
          ) : (
            <span className={cn(chip, 'opacity-60')}>
              {t('organization.organizationPicker.profileNotSet')}
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-6 text-sm">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-base-300">
            <StateIcon size={13} />
          </span>
          <span className="font-medium">{stateLabel}</span>
          {tip && (
            <span
              tabIndex={0}
              role="img"
              aria-label={tip}
              data-tip={tip}
              className="tooltip tooltip-top pointer-events-auto relative z-10 flex rounded-full opacity-60 outline-none before:max-w-56 before:text-left hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Info size={15} />
            </span>
          )}
          {copied ? (
            <span role="status" className="ml-auto text-xs text-success">
              {t('organization.organizationPicker.idCopied')}
            </span>
          ) : (
            onOpen && (
              <ArrowRight
                size={18}
                aria-hidden
                className="ml-auto -translate-x-2 text-primary opacity-0 transition duration-200 ease-out group-hover:translate-x-0 group-hover:opacity-100 group-has-[button[data-open]:focus-visible]:translate-x-0 group-has-[button[data-open]:focus-visible]:opacity-100"
              />
            )
          )}
        </div>
      </div>

      {hasMenu && (
        <div className="absolute top-3 right-3 z-10">
          <Menu.Root>
            <Menu.Trigger
              aria-label={t('organization.organizationPicker.moreActionsForName', {
                name: entry.name,
              })}
              className="flex size-7 items-center justify-center rounded-field opacity-70 outline-none hover:bg-base-200 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-primary data-popup-open:bg-base-200 data-popup-open:opacity-100"
            >
              <DotsThreeVertical size={18} weight="bold" />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner sideOffset={4} align="end" className="z-50">
                <Menu.Popup className="min-w-48 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg outline-none">
                  <Menu.Item className={menuItem} onClick={copyId}>
                    <Copy size={16} className="opacity-70" />{' '}
                    {t('organization.organizationPicker.copyOrganizationId')}
                  </Menu.Item>
                  {onSettings && (
                    <Menu.Item className={menuItem} onClick={onSettings}>
                      <Gear size={16} className="opacity-70" />{' '}
                      {t('organization.organizationPicker.settings')}
                    </Menu.Item>
                  )}
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      )}
    </article>
  );
}

/**
 * Magnet Lines behind the picker, between the toolbar and the status bar: a field of short lines
 * that turn toward the pointer, tinted with the brand's magenta near it. Kept faint so the cards
 * above stay easy to read.
 */
function PickerBackground() {
  return (
    <MagnetLines
      lineColor="#3d3548"
      accentColor="#d6338a"
      spacing={36}
      lineWidth={2}
      lineHeight={16}
      edgeFade={0.3}
      className="pointer-events-none fixed! inset-x-0 top-(--size-main-toolbar) bottom-(--size-status-bar) h-auto! opacity-15"
    />
  );
}
