import { useMutation } from '@tanstack/react-query';
import type { ConsoleLedgerReverseInput } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { useOrganization } from '@/app/organization/hooks/useOrganization';

/**
 * The Owner reverses one transaction. Core asks for a code from their email first; the shared email
 * code dialog answers and sends it again. Everything on screen reloads after, since the balance,
 * the list and the trace all change.
 */
export function useReverseTransaction(transactionId: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    mutationFn: (body: ConsoleLedgerReverseInput) =>
      unwrap(api.console.reverse({ organizationId, transactionId, body })),
    onSuccess: () => notify.success(t('transactions.reverse.reversed')),
  });
}
