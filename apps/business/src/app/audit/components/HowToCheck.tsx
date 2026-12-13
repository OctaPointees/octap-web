import { DownloadSimple } from 'phosphor-react';
import { Button, Modal } from '@octap/shared/components';
import { DOCS } from '@/components/layout/docs';
import { DocsLink } from '@/components/shared/DocsLink';
import { VERIFY_COMMAND, VERIFY_HISTORY_COMMAND } from '../domain/audit';
import { useDownloadHistory } from '../hooks/useAudit';
import { t } from '@octap/shared/i18n';

/**
 * The two ways to check a sealed day. The first needs nothing from OctaP: the Owner's own copy in
 * Google Drive, the computer's own SHA-256 tool and a public Sui explorer. The second uses OctaP's
 * open-source checker on a downloaded file.
 */
export function HowToCheck({ open, onClose }: { open: boolean; onClose: () => void }) {
  const history = useDownloadHistory();
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={t('audit.howToCheck.title')}
      description={t('audit.howToCheck.description')}
    >
      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">{t('audit.howToCheck.withoutOctap')}</h3>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
          <li>{t('audit.howToCheck.withoutOctapStep1')}</li>
          <li>{t('audit.howToCheck.withoutOctapStep2')}</li>
          <li>{t('audit.howToCheck.withoutOctapStep3')}</li>
        </ol>
        <p className="text-sm opacity-70">{t('audit.howToCheck.withoutOctapNote')}</p>
        <DocsLink href={DOCS.verifyWithoutOctap}>{t('audit.howToCheck.stepByStep')}</DocsLink>
      </section>

      <section className="mt-5 flex flex-col gap-2 border-t border-base-300 pt-4">
        <h3 className="font-semibold">{t('audit.howToCheck.withTheChecker')}</h3>
        <p className="text-sm opacity-70">{t('audit.howToCheck.withTheCheckerText')}</p>
        <pre className="overflow-x-auto rounded-box bg-base-200 p-3 font-mono text-xs">
          {`${VERIFY_COMMAND} octap-records-….json\n${VERIFY_HISTORY_COMMAND} octap-history-….json`}
        </pre>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <DocsLink href={DOCS.verifySealedDay}>{t('audit.howToCheck.auditorGuide')}</DocsLink>
          <Button
            className="btn-outline btn-sm border-base-300"
            loading={history.isPending}
            onClick={() => history.mutate()}
          >
            <DownloadSimple size={16} className="mr-1.5" aria-hidden />{' '}
            {t('audit.howToCheck.downloadFullHistory')}
          </Button>
        </div>
        {history.error && (
          <p role="alert" className="text-sm text-error">
            {history.error instanceof Error ? history.error.message : String(history.error)}
          </p>
        )}
      </section>
    </Modal>
  );
}
