import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Segmented } from '@/components/shared/Controls';
import { PageHeader } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { fmtDateTime } from '@/utils/format';
import { ExportButton } from '@/app/exports/ExportControls';
import { ActionHistory } from './components/ActionHistory';
import { AuditExplainer } from './components/AuditExplainer';
import { DayPanel } from './components/DayPanel';
import { HowToCheck } from './components/HowToCheck';
import { SealedRecords } from './components/SealedRecords';
import {
  DRIVE_OUTCOME_PARAM,
  driveOutcomeOf,
  HISTORY_PARAMS,
  NO_HISTORY_FILTERS,
  SEALED_AT_PARAM,
  SEALED_DAY_PARAM,
  type AuditTab,
  type HistoryFilters,
} from './domain/audit';
import { useSealedDayAt } from './hooks/useAudit';
import { t } from '@octap/shared/i18n';

const TABS: { value: AuditTab; label: string }[] = [
  {
    value: 'history',
    get label() {
      return t('audit.audit.actionHistory');
    },
  },
  {
    value: 'sealed',
    get label() {
      return t('audit.audit.sealedRecords');
    },
  },
];

/**
 * The organization's records for an auditor (OCT-349): who did what, and each day sealed on a
 * public ledger that an auditor checks with their own tool. The Owner reads both; a Business
 * Developer reads only who changed the integration (API keys, webhooks, sandbox), as Core filters
 * it. The tab, the history filters and the open day live in the URL, so other pages link straight in.
 */
export default function AuditPage() {
  const { owner } = useOrganization();
  const [params, setParams] = useSearchParams();
  const [howTo, setHowTo] = useState(false);

  const driveOutcome = owner ? driveOutcomeOf(params.get(DRIVE_OUTCOME_PARAM)) : null;
  // Back from Google: the outcome belongs with the copy, on the sealed records.
  const tab: AuditTab = params.get('tab') === 'sealed' || driveOutcome ? 'sealed' : 'history';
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

  // A Business Developer reads the integration's part of the history; the sealed days are the Owner's.
  if (!owner)
    return (
      <>
        <PageHeader
          title={t('audit.audit.audit')}
          description={t('audit.audit.whoChangedYourApiKeysWebhooks')}
        />
        <div className="animate-reveal">
          <ActionHistory filters={filters} onChange={setFilters} />
        </div>
      </>
    );

  return (
    <>
      <PageHeader
        title={t('audit.audit.audit')}
        description={t('audit.audit.whoDidWhatYourTeamApiKeys')}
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
            {t('audit.audit.theDayHoldingAtHasntBeen', {
              at: fmtDateTime(at),
            })}
          </div>
        )}
        {tab === 'history' ? (
          <ActionHistory filters={filters} onChange={setFilters} />
        ) : (
          <SealedRecords
            onOpen={setDay}
            onHowTo={() => setHowTo(true)}
            driveOutcome={driveOutcome}
            onDriveOutcomeSeen={() => update((next) => next.delete(DRIVE_OUTCOME_PARAM))}
          />
        )}
      </div>
      <DayPanel periodId={openDay} onClose={() => setDay(null)} onHowTo={() => setHowTo(true)} />
      <HowToCheck open={howTo} onClose={() => setHowTo(false)} />
    </>
  );
}
