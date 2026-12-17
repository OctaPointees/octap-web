import { useState } from 'react';
import { Button, Modal, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { FormField } from '@/components/shared/Controls';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { useFounderChangeActions } from '../hooks/useFounderChange';
import {
  FOUNDER_CHANGE_DOCUMENT_TYPES,
  FOUNDER_CHANGE_MAX_DOCUMENTS,
  documentProblem,
} from '../domain/founderChange';
import type { TeamMember } from '../hooks/useTeam';

/**
 * Asks OctaP to make another Owner the founder, with the documents that show why: for a company,
 * the business registration naming the new legal representative, or an authorization letter and
 * the representative's CCCD; for a household, the registration naming the new head. OctaP checks
 * them by hand, and the change applies once the new founder has passed eKYC.
 */
export function FounderChangeDialog({
  open,
  onOpenChange,
  candidates,
  iAmFounder,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Active Owners other than the founder. */
  candidates: TeamMember[];
  iAmFounder: boolean;
}) {
  const { organization } = useOrganization();
  const { ask } = useFounderChangeActions();
  const [targetUserId, setTargetUserId] = useState('');
  const [reason, setReason] = useState('');
  const [documents, setDocuments] = useState<File[]>([]);
  const company = organization.organizationType === 'COMPANY';

  const reset = () => {
    setTargetUserId('');
    setReason('');
    setDocuments([]);
    ask.reset();
  };

  const choose = (files: FileList | null) => {
    const chosen = [...(files ?? [])];
    if (chosen.length > FOUNDER_CHANGE_MAX_DOCUMENTS) {
      notify.error(
        new Error(t('team.founderChange.upToFiles', { count: FOUNDER_CHANGE_MAX_DOCUMENTS })),
        t('team.founderChange.tooManyFiles'),
      );
      return false;
    }
    for (const file of chosen) {
      const problem = documentProblem(file);
      if (problem) {
        notify.error(
          new Error(
            problem === 'type'
              ? t('team.founderChange.usePdfOrPhoto')
              : t('team.founderChange.useFilesOf10MbOrLess'),
          ),
          file.name,
        );
        return false;
      }
    }
    setDocuments(chosen);
    return true;
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      onExited={reset}
      title={t('team.founderChange.changeTheFounder')}
      description={
        iAmFounder
          ? t('team.founderChange.dialogIntroFounder')
          : t('team.founderChange.dialogIntroOwner')
      }
      footer={
        <>
          <Button className="btn-ghost" onClick={() => onOpenChange(false)}>
            {t('team.founderChange.cancel')}
          </Button>
          <Button
            type="submit"
            form="founder-change"
            className="btn-primary"
            loading={ask.isPending}
            disabled={!targetUserId || !reason.trim() || documents.length === 0}
          >
            {t('team.founderChange.sendToOctap')}
          </Button>
        </>
      }
    >
      <form
        id="founder-change"
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          ask.mutate(
            { targetUserId, reason: reason.trim(), documents },
            { onSuccess: () => onOpenChange(false) },
          );
        }}
      >
        <FormField
          label={t('team.founderChange.newFounder')}
          hint={t('team.founderChange.newFounderHint')}
        >
          <select
            className="select w-full"
            required
            value={targetUserId}
            onChange={(event) => setTargetUserId(event.target.value)}
          >
            <option value="" disabled>
              {t('team.founderChange.chooseAnOwner')}
            </option>
            {candidates.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName} ({member.email})
              </option>
            ))}
          </select>
        </FormField>
        <FormField label={t('team.founderChange.why')}>
          <textarea
            className="textarea w-full"
            required
            maxLength={1000}
            rows={3}
            value={reason}
            placeholder={t('team.founderChange.whyPlaceholder')}
            onChange={(event) => setReason(event.target.value)}
          />
        </FormField>
        <FormField
          label={t('team.founderChange.documents')}
          hint={
            company
              ? t('team.founderChange.documentsCompany')
              : t('team.founderChange.documentsHousehold')
          }
        >
          <input
            type="file"
            multiple
            required
            accept={FOUNDER_CHANGE_DOCUMENT_TYPES}
            className="file-input w-full"
            onChange={(event) => {
              if (!choose(event.target.files)) event.target.value = '';
            }}
          />
        </FormField>
        {documents.length > 0 && (
          <ul className="list-disc pl-5 text-sm opacity-75">
            {documents.map((file) => (
              <li key={file.name} className="truncate">
                {file.name}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs opacity-65">{t('team.founderChange.afterApproval')}</p>
      </form>
    </Modal>
  );
}
