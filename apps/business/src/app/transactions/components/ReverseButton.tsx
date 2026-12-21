import { useState } from 'react';
import { ArrowCounterClockwise } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { canReverse } from '../domain/reverse';
import { useReverseTransaction } from '../hooks/useReverseTransaction';
import { ReverseDialog } from './ReverseDialog';

/** "Reverse" on a confirmed earn or redemption, for the Owner; nothing for anyone else. */
export function ReverseButton({
  transaction,
  summary,
}: {
  transaction: { id: string; transactionType: string; status: string; isSandbox?: boolean };
  summary?: string;
}) {
  const { owner } = useOrganization();
  const [open, setOpen] = useState(false);
  const reverse = useReverseTransaction(transaction.id);
  if (!canReverse(transaction, owner)) return null;
  return (
    <>
      <Button
        className="btn-sm btn-ghost text-error"
        icon={ArrowCounterClockwise}
        onClick={() => {
          reverse.reset();
          setOpen(true);
        }}
      >
        {t('transactions.reverse.reverse')}
      </Button>
      <ReverseDialog
        open={open}
        onClose={() => setOpen(false)}
        onReverse={reverse.mutateAsync}
        pending={reverse.isPending}
        error={reverse.error}
        summary={summary}
      />
    </>
  );
}
