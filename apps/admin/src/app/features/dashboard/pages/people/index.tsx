import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Info, MagnifyingGlass } from 'phosphor-react';
import { fmt, t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';
import { memberStatusLabel } from '../partners/members';
import { usePeople } from './usePeople';

/** An organization that isn't running, by its status; another status reads as Core sends it. */
function organizationStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    SUSPENDED: t('people.suspended'),
    ARCHIVED: t('people.archived'),
    PENDING_APPROVAL: t('people.pendingApproval'),
  };
  return labels[status] ?? status;
}

/** Core's message, or a plain fallback. */
const failureText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/**
 * `/people`: find one person across OctaP by their exact email or phone number, and see every
 * organization they are a member of (Hiếu, 2026-12-22). Opening a membership goes to that
 * organization's member page. Each search that finds someone is recorded in the audit log of every
 * organization it shows.
 */
export function PeoplePage() {
  // Draws again when the language changes.
  useTranslation();
  // Kept in the page, never in the URL: an email or phone number stays out of the browser's history,
  // and a reload doesn't search (and record) again.
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState('');
  const people = usePeople(q);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setQ(draft.trim());
  };

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{t('people.title')}</h1>
        <p className="text-sm opacity-70">{t('people.intro')}</p>
      </header>
      <p className="flex items-center gap-2 text-sm opacity-70">
        <Info size={16} aria-hidden className="shrink-0" />
        {t('people.recorded')}
      </p>

      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-72 flex-1 flex-col gap-1 text-sm">
          <span>{t('people.searchLabel')}</span>
          <input
            className="input input-bordered w-full"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('people.searchPlaceholder')}
            autoComplete="off"
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>
          <MagnifyingGlass size={16} aria-hidden />
          {t('people.search')}
        </button>
      </form>

      {!q ? null : people.isPending ? (
        <span className="loading loading-spinner" aria-label={t('people.searching')} />
      ) : people.isError ? (
        <p role="alert" className="alert alert-error text-sm">
          {failureText(people.error, t('people.failed'))}
        </p>
      ) : people.data.people.length === 0 ? (
        <p role="status" className="rounded-box border border-base-300 p-5 text-sm">
          {t('people.noOne')}
        </p>
      ) : (
        people.data.people.map((person) => (
          <article
            key={person.customerId}
            className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold break-all">{person.email ?? t('people.noEmail')}</h2>
              <span className="text-sm opacity-70">
                {t('people.accountSince', { date: fmt.date(person.createdAt) })}
                {person.status !== 'ACTIVE' && ` · ${memberStatusLabel(person.status)}`}
              </span>
            </div>
            {person.memberships.length === 0 ? (
              <p className="text-sm opacity-70">{t('people.noMemberships')}</p>
            ) : (
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>{t('people.organization')}</th>
                    <th>{t('people.nameGiven')}</th>
                    <th>{t('people.status')}</th>
                    <th className="text-right">{t('people.joined')}</th>
                  </tr>
                </thead>
                <tbody>
                  {person.memberships.map((membership) => (
                    <tr key={membership.memberId}>
                      <td>
                        <Link
                          className="link link-hover font-medium"
                          to={`/partners/${membership.organizationId}/members/${membership.memberId}`}
                        >
                          {membership.organizationName}
                        </Link>
                        {membership.organizationStatus !== 'ACTIVE' && (
                          <span className="badge badge-ghost badge-sm ml-2">
                            {organizationStatusLabel(membership.organizationStatus)}
                          </span>
                        )}
                      </td>
                      <td>{membership.displayName ?? '—'}</td>
                      <td>{memberStatusLabel(membership.status)}</td>
                      <td className="text-right tabular-nums">{fmt.date(membership.joinedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </article>
        ))
      )}
    </section>
  );
}
