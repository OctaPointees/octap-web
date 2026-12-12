import { useId, useState } from 'react';
import type { ConsoleCredential } from '@octap/services';
import { Button, Modal } from '@octap/shared/components';
import { TextInput } from '@/components/shared/Controls';
import { useRenameApiKey } from '../hooks/useApiKeys';
import { t } from '@octap/shared/i18n';

/** Renames a key. Stays mounted so it can animate; the name is filled in when a key is opened. */
export function RenameKeyDialog({
  apiKey,
  onRenamed,
  onClose,
}: {
  apiKey: ConsoleCredential | null;
  onRenamed: (id: string) => void;
  onClose: () => void;
}) {
  const rename = useRenameApiKey();
  const formId = useId();
  const [name, setName] = useState('');
  const [openedId, setOpenedId] = useState<string | null>(null);
  if (apiKey && apiKey.id !== openedId) {
    setOpenedId(apiKey.id);
    setName(apiKey.name);
  }
  const trimmed = name.trim();
  const canSave = !!apiKey && !!trimmed && trimmed !== apiKey.name;

  return (
    <Modal
      open={!!apiKey}
      onOpenChange={(next) => !next && onClose()}
      onExited={() => setOpenedId(null)}
      title={t('api-keys.renameKeyDialog.renameApiKey')}
      description={t('api-keys.renameKeyDialog.theNewNameOnlyChangesHow')}
      size="sm"
      footer={
        <>
          <Button className="btn-ghost" onClick={onClose}>
            {t('api-keys.renameKeyDialog.cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            className="btn-primary"
            disabled={!canSave}
            loading={rename.isPending}
          >
            {t('api-keys.renameKeyDialog.saveName')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave && !rename.isPending)
            rename.mutate(
              { id: apiKey.id, name: trimmed },
              {
                onSuccess: ({ id }) => {
                  onRenamed(id);
                  onClose();
                },
              },
            );
        }}
      >
        <label className="flex flex-col gap-1 text-sm">
          {t('api-keys.renameKeyDialog.keyName')}
          <TextInput
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
          />
        </label>
      </form>
    </Modal>
  );
}
