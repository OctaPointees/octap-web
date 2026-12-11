import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CaretRight, Info, MagnifyingGlass, X } from 'phosphor-react';
import { Button, createColumnHelper, Table } from '@octap/shared/components';
import { ErrorState, PageHeader, StatusBadge } from '@/components/shared/Display';
import { ExportButton } from '@/app/exports/ExportControls';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { fmtDate } from '@/utils/format';
import { MemberPanel } from './components/MemberPanel';
import { NoMembers } from './components/NoMembers';
import { initials } from './components/initials';
import { PAGE_SIZE, useMemberList, type MemberFilters, type MemberRow } from './hooks/useMembers';
import { Loader } from '@/components/shared/Loader';
import { useMembershipSettings } from '@/app/membership/hooks/useMembership';
import { maskPhone } from '@octap/shared/utils';
import { useUrlFilters } from '@/utils/useUrlFilters';
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

const column = createColumnHelper<MemberRow>();

const noFilters: MemberFilters = { q: '', externalMemberId: '', levelId: '' };

/** The `?` parameters the search keeps its filters in, so a level or a search can be linked. */
const MEMBER_PARAMS = ['q', 'external', 'level'] as const;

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
 * The organization's loyalty members. Search, external ID and level go to Core, which pages the
 * list; they live in the URL (`?q=`, `?external=`, `?level=`). The table sorts and filters the page
 * on screen. Opening a member shows their balance and activity in a side panel.
 */
export default function MembersPage() {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const url = useUrlFilters(MEMBER_PARAMS);
  const filters: MemberFilters = {
    q: url.values.q,
    externalMemberId: url.values.external,
    levelId: url.values.level,
  };
  // The search box follows the URL when a link changes it; typing only changes the draft.
  const filterKey = JSON.stringify(filters);
  const [draftState, setDraftState] = useState({ key: filterKey, draft: filters });
  const draft = draftState.key === filterKey ? draftState.draft : filters;
  const setDraft = (next: MemberFilters) => setDraftState({ key: filterKey, draft: next });
  // Pages belong to one search: a new one starts again at the first page.
  const [paging, setPaging] = useState({ key: filterKey, cursors: [''] });
  const cursors = paging.key === filterKey ? paging.cursors : [''];
  const setCursors = (change: (stack: string[]) => string[]) =>
    setPaging({ key: filterKey, cursors: change(cursors) });
  // The panel keeps the last member while it slides away; `panelOpen` alone closes it.
  const [selected, setSelected] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const setOpen = (memberId: string) => {
    setSelected(memberId);
    setPanelOpen(true);
  };
  // `?open=<id>` (from an evidence view or a link) opens that member once per link; closing the
  // panel drops the parameter.
  const [params, setParams] = useSearchParams();
  const openId = params.get('open');
  const [openedId, setOpenedId] = useState<string | null>(null);
  if (openId && openId !== openedId) {
    setOpenedId(openId);
    setOpen(openId);
  }
  // Gone from the URL (closed, or another link): the same member can be opened again.
  if (!openId && openedId) setOpenedId(null);
  const closePanel = () => {
    setPanelOpen(false);
    if (openId)
      setParams(
        (current) => {
          current.delete('open');
          return current;
        },
        { replace: true },
      );
  };
  // Which control asked for the page now loading, so only that button shows it.
  const [trigger, setTrigger] = useState<'search' | 'previous' | 'next'>('search');
  const list = useMemberList(filters, cursors.at(-1)!);
  const rows = list.data?.items;
  // Levels show only while they are on.
  const membership = useMembershipSettings().data;
  const levels = membership && membership.mode !== 'OFF' ? membership.levels : null;
  const levelsOn = !!levels;
  const filtered = !!(filters.q || filters.externalMemberId || filters.levelId);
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
            const name = member.displayName ?? member.email ?? t('members.members.unnamedMember');
            return (
              <span className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                >
                  {initials(name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{name}</span>
                  <span className="block truncate text-xs opacity-60">
                    {member.email ??
                      maskPhone(member.phoneNumber) ??
                      t('members.members.noContactDetails')}
                  </span>
                </span>
              </span>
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
      column.accessor('externalMemberId', {
        header: t('members.members.externalId'),
        size: 200,
        cell: ({ getValue }) =>
          getValue() ? (
            <span className="font-mono text-sm">{getValue()}</span>
          ) : (
            <span className="text-sm opacity-50">{t('members.members.notLinked')}</span>
          ),
      }),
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
                value: row.original.displayName ?? 'member',
              })}
            />
          </span>
        ),
      }),
    ],
    [levelsOn, t],
  );

  const search = (next: MemberFilters) => {
    setTrigger('search');
    url.set({ q: next.q, external: next.externalMemberId, level: next.levelId });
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
            placeholder={t('members.members.searchByNameEmailPhoneOr')}
            value={draft.q}
            onChange={(event) => setDraft({ ...draft, q: event.target.value })}
          />
        </label>
        <input
          aria-label={t('members.members.externalMemberId')}
          className="input w-56 font-mono"
          placeholder={t('members.members.externalMemberId')}
          value={draft.externalMemberId}
          onChange={(event) => setDraft({ ...draft, externalMemberId: event.target.value })}
        />
        {levels && levels.length > 0 && (
          <select
            aria-label={t('members.members.level')}
            className="select w-44"
            value={draft.levelId}
            onChange={(event) => {
              const next = { ...draft, levelId: event.target.value };
              setDraft(next);
              search(next);
            }}
          >
            <option value="">{t('members.members.allLevels')}</option>
            {levels.map((level) => (
              <option key={level.id} value={level.id}>
                {level.name}
              </option>
            ))}
          </select>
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
      ) : !rows || list.isPlaceholderData ? (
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
        <div className="animate-reveal">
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

      <MemberPanel open={panelOpen} memberId={selected} onClose={closePanel} />
    </>
  );
}
