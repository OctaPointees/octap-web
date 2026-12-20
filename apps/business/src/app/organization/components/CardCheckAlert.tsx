import { WarningCircle } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { cardIssueText, type CardCheck } from '../data/verification';

/**
 * What a card check found in CCCD photos that won't do: why, and how to take them again. The person may
 * still go on: the attempt then likely goes to review and uses a try.
 */
export function CardCheckAlert({
  check,
  busy,
  onContinue,
}: {
  check: CardCheck;
  busy: boolean;
  onContinue: () => void;
}) {
  return (
    <div role="alert" className="alert alert-warning items-start">
      <WarningCircle size={20} className="shrink-0" />
      <div className="grid gap-2">
        <p className="font-medium">{t('organization.cardCheck.title')}</p>
        <ul className="list-disc pl-5 text-sm">
          {check.issues.map((issue) => (
            <li key={issue}>{cardIssueText(issue)}</li>
          ))}
        </ul>
        <p className="text-sm">{t('organization.cardCheck.retake')}</p>
        <Button className="btn-ghost btn-sm w-fit" disabled={busy} onClick={onContinue}>
          {t('organization.cardCheck.continueAnyway')}
        </Button>
      </div>
    </div>
  );
}
