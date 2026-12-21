import { CalendarBlank, ListChecks } from 'phosphor-react';
import type { MemberPortalProgramRules } from '@octap/internal-sdk';
import { Card } from '@/app/layout/MemberShell';
import { rulesInForce, upcomingChanges } from '../rules-words';
import { t } from '@octap/shared/i18n';

/**
 * "How points work here": the rules in force, then each change the shop announced, as "From 1 Feb
 * 2027, …". Left out when the shop runs no live program.
 */
export function ShopRules({ rules }: { rules: MemberPortalProgramRules | null | undefined }) {
  if (!rules) return null;
  const changes = upcomingChanges(rules);
  return (
    <Card>
      <h2 className="flex items-center gap-2 font-semibold">
        <ListChecks size={18} aria-hidden />
        {t('portal.rules.title')}
      </h2>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
        {rulesInForce(rules.current).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {changes.map((change) => (
        <div
          key={change.effectiveAt}
          className="flex gap-2 rounded-field bg-info/10 p-3 text-sm"
          role="note"
        >
          <CalendarBlank size={16} className="mt-0.5 shrink-0 text-info" aria-hidden />
          <ul className="flex flex-col gap-1">
            {change.sentences.map((sentence) => (
              <li key={sentence}>{sentence}</li>
            ))}
          </ul>
        </div>
      ))}
    </Card>
  );
}
