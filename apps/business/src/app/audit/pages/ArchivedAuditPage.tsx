import { useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import { useAuth } from '@octap/shared/authentication';
import { t } from '@octap/shared/i18n';
import { PageHeader } from '@/components/shared/Display';
import { fmtDate } from '@/utils/format';
import { DayPanel } from '../components/DayPanel';
import { HowToCheck } from '../components/HowToCheck';
import { SealedRecords } from '../components/SealedRecords';
import { AuditScopeContext, type AuditScope } from '../context/AuditScope';
import { SEALED_DAY_PARAM } from '../domain/audit';

/**
 * An archived organization's sealed records (#19), read-only: its Owners still list the sealed
 * days, check one and export them, as Core allows. Nothing else of the organization opens. Only an
 * Owner's identity lists the organization in `archivedOrganizations`; anyone else goes back to the
 * list.
 */
export default function ArchivedAuditPage() {
  const { slug = '' } = useParams();
  const { identity } = useAuth();
  const [params, setParams] = useSearchParams();
  const [howTo, setHowTo] = useState(false);
  const organization = identity?.archivedOrganizations?.find((org) => org.slug === slug);
  const scope = useMemo<AuditScope | null>(
    () =>
      organization
        ? { organizationId: organization.organizationId, slug, owner: true, archived: true }
        : null,
    [organization, slug],
  );
  if (!organization || !scope) return <Navigate to="/organizations" replace />;

  const openDay = params.get(SEALED_DAY_PARAM);
  const setDay = (periodId: string | null) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (periodId) next.set(SEALED_DAY_PARAM, periodId);
        else next.delete(SEALED_DAY_PARAM);
        return next;
      },
      { replace: true },
    );

  return (
    <AuditScopeContext.Provider value={scope}>
      <div className="mx-auto flex w-full max-w-(--size-article) flex-col gap-4 pt-4">
        <Link to="/organizations" className="link w-fit text-sm opacity-75">
          {t('audit.archived.back')}
        </Link>
        <PageHeader
          title={t('audit.archived.title', { name: organization.name })}
          description={t('audit.archived.description', { date: fmtDate(organization.closedAt) })}
        />
        <div className="animate-reveal">
          <SealedRecords onOpen={setDay} onHowTo={() => setHowTo(true)} />
        </div>
        <DayPanel periodId={openDay} onClose={() => setDay(null)} onHowTo={() => setHowTo(true)} />
        <HowToCheck open={howTo} onClose={() => setHowTo(false)} />
      </div>
    </AuditScopeContext.Provider>
  );
}
