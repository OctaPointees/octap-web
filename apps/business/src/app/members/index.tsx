import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { CaretRight, Info, MagnifyingGlass, X } from 'phosphor-react';
import { Button, createColumnHelper, Table, Select } from '@octap/shared/components';
import { ErrorState, PageHeader, StatusBadge } from '@/components/shared/Display';
import { ExportButton } from '@/app/exports/ExportControls';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { memberPath, organizationPath } from '@/app/organization/utils';
import { cn } from '@/utils/cn';
import { fmtDate } from '@/utils/format';
import { NoMembers } from './components/NoMembers';
import { initials } from './components/initials';
import { PAGE_SIZE, useMemberList, type MemberFilters, type MemberRow } from './hooks/useMembers';
import { Loader } from '@/components/shared/Loader';
import { useMembershipSettings } from '@/app/membership/hooks/useMembership';
import { maskPhone } from '@octap/shared/utils';
import { useListPaging } from '@/utils/useListPaging';
import { useUrlFilters } from '@/utils/useUrlFilters';
import { useCameFrom } from '@/app/workspace/cameFrom';
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

const column = createColumnHelper<MemberRow>();

const noFilters: MemberFilters = { q: '', levelId: '' };

/** The `?` parameters the search keeps its filters in, so a level or a search can be linked. */
const MEMBER_PARAMS = ['q', 'level'] as const;

/** As the member's panel names them: the name, else the email, with the other contact below. */
const nameOf = (member: MemberRow) =>
  member.displayName ?? member.email ?? t('members.members.unnamedMember');
const contactOf = (member: MemberRow) =>
  member.displayName
    ? (member.email ?? maskPhone(member.phoneNumber))
    : maskPhone(member.phoneNumber);

/** Remembered per browser; storage can be unavailable, so then it only stays closed this visit. */
const teamNoteKey = 'octap.business.membersTeamNoteDismissed';
const teamNoteDismissed = () => {
  try {
    return localStorage.getItem(teamNoteKey) === 'true';
  } catch {
    return false;
  }
};

/** Points staff to the Team page, since this page lists customers only. Can be dismissed. */
function TeamPageNote() {
  const { slug } = useOrganization();
  const [dismissed, setDismissed] = useState(teamNoteDismissed);
  if (dismissed) return null;
  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(teamNoteKey, 'true');
    } catch {
      /* Closed for this visit only. */
    }
  };

  return (
    <div role="status" className="alert alert-info alert-soft mb-4 text-sm">
      <Info size={18} aria-hidden />
      <span>
        {t('members.members.lookingForYourStaffTheyreOn')}{' '}
        <Link className="link" to={organizationPath(slug, 'team')}>
          {t('members.members.teamPage')}
        </Link>
        .
      </span>
      <button
        type="button"
        className="btn btn-ghost btn-xs btn-square"
        aria-label={t('members.members.dismiss')}
        title={t('members.members.dismiss')}
        onClick={dismiss}
      >
        <X size={14} aria-hidden />
      </button>
    </div>
  );
}

/**
 * The organization's loyalty members. Search and level go to Core, which pages the
 * list; they live in the URL (`?q=`, `?level=`). The table sorts and filters the page
 * on screen. Opening a member goes to their page: balance, profile and activity.
 */
export default function MembersPage() {
  const { slug } = useOrganization();
  // `?open=<id>` is how members were linked before they had a page: older links go there, before
  // the list is asked for.
  const [params] = useSearchParams();
  const openId = params.get('open');
  if (openId) return <Navigate to={memberPath(slug, openId)} replace />;
  return <MemberList />;
}

function MemberList() {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const url = useUrlFilters(MEMBER_PARAMS);
  const filters: MemberFilters = {
    q: url.values.q,
    levelId: url.values.level,
  };
  // The search box follows the URL when a link changes it; typing only changes the draft.
  const filterKey = JSON.stringify(filters);
  const [draftState, setDraftState] = useState({ key: filterKey, draft: filters });
  const draft = draftState.key === filterKey ? draftState.draft : filters;
  const setDraft = (next: MemberFilters) => setDraftState({ key: filterKey, draft: next });
  // Pages belong to one search: a new one starts again at the first page.
  const { cursors, setCursors } = useListPaging(filterKey);
  // A member opens on their own page for now (the side panel is kept for later).
  const { slug } = useOrganization();
  const navigate = useNavigate();
  // The page's Back link returns to this search and page of the list.
  const cameFrom = useCameFrom();
  const setOpen = (memberId: string) =>
    void navigate(memberPath(slug, memberId), { state: cameFrom });
  // Which control asked for the page now loading, so only that button shows it.
  const [trigger, setTrigger] = useState<'search' | 'previous' | 'next'>('search');
  const list = useMemberList(filters, cursors.at(-1)!);
  const rows = list.data?.items;
  // Levels show only while they are on.
  const membership = useMembershipSettings().data;
  const levels = membership && membership.mode !== 'OFF' ? membership.levels : null;
  const levelsOn = !!levels;
  const filtered = !!(filters.q || filters.levelId);
  // The first load, or a new page while the last one stays on screen.
  const loadingBy = (control: typeof trigger) =>
    list.isFetching && (!rows || (list.isPlaceholderData && trigger === control));

  const columns = useMemo(
    () => [
      column.accessor(
        (row) => row.displayName ?? row.email ?? maskPhone(row.phoneNumber) ?? row.id,
        {
          id: 'customer',
          header: t('members.members.member'),
          size: 320,
          cell: ({ row }) => {
            const member = row.original;
            const name = nameOf(member);
            // The email already shows as the name: no "no contact details" under it.
            const contact =
              contactOf(member) ?? (member.email ? null : t('members.members.noContactDetails'));
            return (
              // A link, so it opens in a new tab too. The row is the keyboard's way in.
              <Link
                to={memberPath(slug, member.id)}
                state={cameFrom}
                tabIndex={-1}
                className="flex items-center gap-3"
                onClick={(event) => event.stopPropagation()}
              >
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                >
                  {initials(name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{name}</span>
                  {contact && <span className="block truncate text-xs opacity-60">{contact}</span>}
                </span>
              </Link>
            );
          },
        },
      ),
      column.accessor('status', {
        header: t('members.members.status'),
        size: 140,
        enableColumnFilter: true,
        cell: ({ getValue }) => <StatusBadge status={getValue().toLowerCase()} />,
      }),
      ...(levelsOn
        ? [
            column.accessor((row) => row.level?.name ?? '', {
              id: 'level',
              header: t('members.members.level'),
              size: 140,
              cell: ({ getValue }) =>
                getValue() ? (
                  <span className="text-sm font-medium">{getValue()}</span>
                ) : (
                  <span className="text-sm opacity-50">{t('members.members.noLevel')}</span>
                ),
            }),
          ]
        : []),
      column.accessor('joinedAt', {
        header: t('members.members.joined'),
        size: 140,
        cell: ({ getValue }) => <span className="text-sm">{fmtDate(getValue())}</span>,
      }),
      column.display({
        id: 'open',
        size: 56,
        enableSorting: false,
        cell: ({ row }) => (
          <span className="flex justify-end pr-2 opacity-50">
            <CaretRight
              size={16}
              aria-label={t('members.members.openValue', {
                value: nameOf(row.original),
              })}
            />
          </span>
        ),
      }),
    ],
    [levelsOn, slug, cameFrom, t],
  );

  const search = (next: MemberFilters) => {
    setTrigger('search');
    url.set({ q: next.q, level: next.levelId });
  };

  return (
    <>
      <PageHeader
        title={t('members.members.members')}
        description={t('members.members.membersEnrolledInThisOrganizationsLoyalt')}
        actions={<ExportButton dataset="members" />}
      />
      <TeamPageNote />

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          search(draft);
        }}
      >
        <label className="input min-w-64 flex-1">
          <MagnifyingGlass size={16} className="opacity-50" aria-hidden />
          <input
            type="search"
            aria-label={t('members.members.searchMembers')}
            placeholder={t('members.members.searchByNameEmailOrPhone')}
            value={draft.q}
            onChange={(event) => setDraft({ ...draft, q: event.target.value })}
          />
        </label>
        {levels && levels.length > 0 && (
          <Select
            label={t('members.members.level')}
            filterDefault=""
            className="w-44"
            value={draft.levelId}
            onValueChange={(levelId) => {
              const next = { ...draft, levelId };
              setDraft(next);
              search(next);
            }}
            options={[
              { value: '', label: t('members.members.allLevels') },
              ...levels.map((level) => ({ value: level.id, label: level.name })),
            ]}
          />
        )}
        <Button type="submit" className="btn-primary" loading={loadingBy('search')}>
          {t('members.members.search')}
        </Button>
        {filtered && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setDraft(noFilters);
              search(noFilters);
            }}
          >
            {t('members.members.clear')}
          </button>
        )}
      </form>

      {list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : !rows ? (
        <Loader
          variant="loading2"
          size="lg"
          block
          className="min-h-64"
          showLabel
          label={t('members.members.fetchingMembersLatestInfo')}
        />
      ) : !rows.length && !filtered && cursors.length === 1 ? (
        <NoMembers />
      ) : (
        // The last page stays, dimmed, while the next page or search loads.
        <div className={cn('animate-reveal', list.isPlaceholderData && 'opacity-60')}>
          <Table
            data={rows}
            columns={columns}
            emptyMessage={
              filtered
                ? t('members.members.noMembersMatchThisSearch')
                : t('members.members.noMembersHaveEnrolledYet')
            }
            rowProps={(member) => ({
              tabIndex: 0,
              className: 'cursor-pointer hover:bg-primary/5 focus-visible:outline-primary',
              onClick: () => setOpen(member.id),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setOpen(member.id);
                }
              },
            })}
          />
        </div>
      )}

      {rows && (cursors.length > 1 || list.data?.nextCursor) && (
        <nav
          aria-label={t('members.members.memberPages')}
          className="flex items-center justify-between gap-3"
        >
          <span className="text-sm opacity-60">
            {t('members.members.pageLengthPageSizePerPage', {
              length: cursors.length,
              PAGE_SIZE: PAGE_SIZE,
            })}
          </span>
          <div className="flex gap-2">
            <Button
              className="btn-sm"
              disabled={cursors.length === 1 || list.isFetching}
              loading={loadingBy('previous')}
              onClick={() => {
                setTrigger('previous');
                setCursors((stack) => stack.slice(0, -1));
              }}
            >
              {t('members.members.previous')}
            </Button>
            <Button
              className="btn-sm"
              disabled={!list.data?.nextCursor || list.isFetching}
              loading={loadingBy('next')}
              onClick={() => {
                setTrigger('next');
                setCursors((stack) => [...stack, list.data!.nextCursor!]);
              }}
            >
              {t('members.members.next')}
            </Button>
          </div>
        </nav>
      )}
    </>
  );
}
