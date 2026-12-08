import { Modal } from '@octap/shared/components';
import { DOCS } from '@/components/layout/docs';
import { DocsLink } from '@/components/shared/DocsLink';
import { VERIFY_COMMAND } from '../domain/audit';

/**
 * The short how-to an Owner shows their auditor: the file needs no OctaP account to check, only
 * Node.js and the public ledger.
 */
export function HowToCheck({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="How your auditor checks a day"
      description="They need no OctaP account, and they don't have to trust OctaP."
    >
      <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm">
        <li>Download the day from Sealed records and send them the file.</li>
        <li>
          On any computer with Node.js, they run:
          <pre className="mt-1 overflow-x-auto rounded-box bg-base-200 p-3 font-mono text-xs">
            {VERIFY_COMMAND} octap-records-….json
          </pre>
        </li>
        <li>
          The tool rebuilds the day from the records in the file and reads the seal from the public
          ledger itself. It answers <strong>MATCH</strong> when the records are the ones sealed, or
          says which part changed.
        </li>
      </ol>
      <p className="mt-4 text-sm opacity-70">
        Each day is chained to the one before, so a day can't be swapped for another without the
        check showing it.
      </p>
      <div className="mt-2">
        <DocsLink href={DOCS.verifySealedDay}>Auditor guide</DocsLink>
      </div>
    </Modal>
  );
}
