import { XCircle } from 'phosphor-react';
import type { ProgramRulesVersion } from '@octap/internal-sdk';
import { Button } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { Card, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { countOf } from '@/utils/count';
import { fmtDate, fmtVnd } from '@/utils/format';
import {
  percentFromBps,
  RULE_KIND_REQUEST,
  ruleVersionSummary,
  type RuleKindRequest,
} from '../domain/program';
import { useProgramRules } from '../hooks/useProgramRequests';

/** How long points last in one version, in words. */
const expiryOf = (version: ProgramRulesVersion) =>
  version.expiryMonths !== null
    ? countOf(version.expiryMonths, 'month')
    : version.expiryDays !== null
      ? countOf(version.expiryDays, 'day')
      : t('settings.programSetupWizard.neverExpire');

/** One version in a row: what changed, and from when; an announced one, with its cancel. */
function VersionRow({
  version,
  upcoming,
  onCancel,
}: {
  version: ProgramRulesVersion;
  upcoming?: boolean;
  onCancel?: () => void;
}) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2 text-sm">
      <span>
        <span className="font-medium">{ruleVersionSummary(version)}</span>
        {!version.favourable && version.change !== 'SET_UP' && (
          <span className="ml-2 text-xs opacity-60">{t('settings.rulesVersions.afterNotice')}</span>
        )}
      </span>
      <span className="flex items-center gap-3">
        <span className="text-xs opacity-70">
          {upcoming
            ? t('settings.rulesVersions.from', { date: fmtDate(version.effectiveAt) })
            : fmtDate(version.effectiveAt)}
        </span>
        {onCancel && (
          <Button className="btn-ghost btn-xs" icon={XCircle} onClick={onCancel}>
            {t('settings.rulesVersions.cancelTheAnnouncedChange')}
          </Button>
        )}
      </span>
    </li>
  );
}

/**
 * The program's rules as versions: the rules in force now, changes announced with the date they
 * apply ("From 20 Jan 2027"), and every version before. Members see the same rules and dates. The
 * Owner (`onCancel`) can cancel an announced change: the change dialog opens with the value in force.
 */
export function RulesVersions({
  onCancel,
  canCancel,
  showCurrent = true,
}: {
  onCancel?: (type: RuleKindRequest) => void;
  canCancel?: (type: RuleKindRequest) => boolean;
  /** Off where the rules in force already show above, as figures: only their date stays. */
  showCurrent?: boolean;
} = {}) {
  const rules = useProgramRules({ enabled: true });
  if (rules.error) return <ErrorState error={rules.error} onRetry={() => void rules.refetch()} />;
  if (!rules.data) return <Loader label={t('settings.rulesVersions.loading')} block />;
  const { current, upcoming, history } = rules.data;
  return (
    <Card dense title={t('settings.rulesVersions.title')}>
      <div className="flex flex-col gap-5">
        <section>
          <h3 className="text-sm font-semibold">
            {t('settings.rulesVersions.inForce', { date: fmtDate(current.effectiveAt) })}
          </h3>
          {showCurrent && (
            <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 xl:grid-cols-4">
              <div>
                <dt className="opacity-60">{t('settings.programSettings.earnRate2')}</dt>
                <dd className="font-medium">{percentFromBps(current.earnBps)}</dd>
              </div>
              <div>
                <dt className="opacity-60">{t('settings.programSettings.s1PointIsWorth')}</dt>
                <dd className="font-medium">{fmtVnd(current.pointValueVnd)}</dd>
              </div>
              <div>
                <dt className="opacity-60">{t('settings.programSettings.pointsLast')}</dt>
                <dd className="font-medium">{expiryOf(current)}</dd>
              </div>
              <div>
                <dt className="opacity-60">{t('settings.rulesVersions.noticePeriod')}</dt>
                <dd className="font-medium">{countOf(current.noticeDays, 'day')}</dd>
              </div>
            </dl>
          )}
        </section>
        <section>
          <h3 className="text-sm font-semibold">{t('settings.rulesVersions.comingUp')}</h3>
          {upcoming.length ? (
            <ul className="divide-y divide-base-300">
              {upcoming.map((version) => {
                const type = version.change === 'SET_UP' ? null : RULE_KIND_REQUEST[version.change];
                const cancellable = !!onCancel && !!type && (canCancel?.(type) ?? true);
                return (
                  <VersionRow
                    key={version.version}
                    version={version}
                    upcoming
                    onCancel={cancellable ? () => onCancel(type) : undefined}
                  />
                );
              })}
            </ul>
          ) : (
            <p className="mt-1 text-sm opacity-60">
              {t('settings.rulesVersions.nothingAnnounced')}
            </p>
          )}
        </section>
        {history.length > 0 && (
          <details>
            <summary className="cursor-pointer text-sm font-semibold">
              {t('settings.rulesVersions.history', { count: history.length })}
            </summary>
            <ul className="mt-1 divide-y divide-base-300">
              {history.map((version) => (
                <VersionRow key={version.version} version={version} />
              ))}
            </ul>
          </details>
        )}
      </div>
    </Card>
  );
}
