import { useEffect, useState } from 'react';
import { LockSimple } from 'phosphor-react';
import { useSearchParams } from 'react-router';
import { Segmented } from '@/components/shared/Controls';
import { EmptyState, PageHeader } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { fmtDateTime } from '@/utils/format';
import { ExportButton } from '@/app/exports/ExportControls';
import { ActionHistory } from './components/ActionHistory';
import { AuditExplainer } from './components/AuditExplainer';
import { DayPanel } from './components/DayPanel';
import { HowToCheck } from './components/HowToCheck';
import { SealedRecords } from './components/SealedRecords';
import {
  HISTORY_PARAMS,
  NO_HISTORY_FILTERS,
  SEALED_AT_PARAM,
  SEALED_DAY_PARAM,
  type AuditTab,
  type HistoryFilters,
} from './domain/audit';
import { useSealedDayAt } from './hooks/useAudit';

const TABS: { value: AuditTab; label: string }[] = [
  { value: 'history', label: 'Action history' },
  { value: 'sealed', label: 'Sealed records' },
];

/**
 * The organization's records for an auditor (OCT-349): who did what, and each day sealed on a
 * public ledger that an auditor checks with their own tool. Owner only, as Core reads them. The
 * tab, the history filters and the open day live in the URL, so other pages link straight in.
 */
export default function AuditPage() {
  const { owner } = useOrganization();
  const [params, setParams] = useSearchParams();
  const [howTo, setHowTo] = useState(false);

  const tab: AuditTab = params.get('tab') === 'sealed' ? 'sealed' : 'history';
  const filters = HISTORY_PARAMS.reduce<HistoryFilters>(
    (picked, key) => ({ ...picked, [key]: params.get(key) ?? '' }),
    NO_HISTORY_FILTERS,
  );
  const openDay = params.get(SEALED_DAY_PARAM);
  const at = tab === 'sealed' ? params.get(SEALED_AT_PARAM) : null;
  const dayAt = useSealedDayAt(owner ? at : null);

  const update = (change: (next: URLSearchParams) => void) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        change(next);
        return next;
      },
      { replace: true },
    );

  // A link from a transaction's evidence names an instant: open the day that holds it once found.
  const foundId = dayAt.found?.id;
  useEffect(() => {
    if (!foundId) return;
    update((next) => {
      next.delete(SEALED_AT_PARAM);
      next.set(SEALED_DAY_PARAM, foundId);
    });
    // `update` is rebuilt each render; the effect only follows the day found.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foundId]);

  const setTab = (value: AuditTab) =>
    update((next) => {
      next.set('tab', value);
      next.delete(SEALED_AT_PARAM);
    });
  const setFilters = (value: HistoryFilters) =>
    update((next) => {
      for (const key of HISTORY_PARAMS) {
        if (value[key]) next.set(key, value[key]);
        else next.delete(key);
      }
    });
  const setDay = (periodId: string | null) =>
    update((next) => {
      if (periodId) next.set(SEALED_DAY_PARAM, periodId);
      else next.delete(SEALED_DAY_PARAM);
    });

  if (!owner)
    return (
      <>
        <PageHeader title="Audit" />
        <EmptyState
          icon={LockSimple}
          title="You can't view this section"
          description="Only the organization's Owner can see its action history and sealed records."
        />
      </>
    );

  return (
    <>
      <PageHeader
        title="Audit"
        description="Who did what in your organization, and each day's records sealed for your auditor."
        actions={
          <>
            {tab === 'history' && <ExportButton dataset="audit-log" />}
            <Segmented size="md" value={tab} onValueChange={setTab} options={TABS} />
          </>
        }
      />
      <div className="animate-reveal flex flex-col gap-4">
        <AuditExplainer />
        {at && !dayAt.found && !dayAt.searching && !dayAt.error && (
          <div role="status" className="alert alert-soft text-sm">
            The day holding {fmtDateTime(at)} hasn't been sealed yet. It is sealed shortly after it
            ends at midnight UTC.
          </div>
        )}
        {tab === 'history' ? (
          <ActionHistory filters={filters} onChange={setFilters} />
        ) : (
          <SealedRecords onOpen={setDay} onHowTo={() => setHowTo(true)} />
        )}
      </div>
      <DayPanel periodId={openDay} onClose={() => setDay(null)} onHowTo={() => setHowTo(true)} />
      <HowToCheck open={howTo} onClose={() => setHowTo(false)} />
    </>
  );
}
