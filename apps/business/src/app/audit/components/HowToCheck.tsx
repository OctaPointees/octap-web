import { Modal } from '@octap/shared/components';
import { DOCS } from '@/components/layout/docs';
import { DocsLink } from '@/components/shared/DocsLink';
import { VERIFY_COMMAND, VERIFY_HISTORY_COMMAND } from '../domain/audit';
import { t } from '@octap/shared/i18n';

/**
 * The short how-to an Owner shows their auditor: the file needs no OctaP account to check, only
 * Node.js and the public ledger.
 */
export function HowToCheck({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={t('audit.howToCheck.howYourAuditorChecksADay')}
      description={t('audit.howToCheck.theyNeedNoOctapAccountAnd')}
    >
      <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm">
        <li>{t('audit.howToCheck.downloadTheDayFromSealedRecords')}</li>
        <li>
          {t('audit.howToCheck.onAnyComputerWithNodeJs')}
          <pre className="mt-1 overflow-x-auto rounded-box bg-base-200 p-3 font-mono text-xs">
            {VERIFY_COMMAND} octap-records-….json
          </pre>
        </li>
        <li>
          {t('audit.howToCheck.theToolRebuildsTheDayFrom')} <strong>MATCH</strong>{' '}
          {t('audit.howToCheck.whenTheRecordsAreTheOnes')}
        </li>
      </ol>
      <p className="mt-4 text-sm opacity-70">{t('audit.howToCheck.eachDayIsChainedToThe')}</p>
      <p className="mt-2 text-sm opacity-70">{t('audit.howToCheck.everyDayAlsoKeepsABackup')}</p>
      <pre className="mt-1 overflow-x-auto rounded-box bg-base-200 p-3 font-mono text-xs">
        {`${VERIFY_HISTORY_COMMAND} octap-history-….json`}
      </pre>
      <div className="mt-2">
        <DocsLink href={DOCS.verifySealedDay}>{t('audit.howToCheck.auditorGuide')}</DocsLink>
      </div>
    </Modal>
  );
}
