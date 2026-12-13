import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowsClockwise } from 'phosphor-react';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';

/**
 * A company that applied while the national business register was down has no legal name or
 * address yet, and Core refuses to approve it until a System Admin fills them in from the register.
 */
export function RegisterFill({ organizationId }: { organizationId: string }) {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  const fill = useMutation({
    mutationFn: () => unwrap(api.platform.fillFromRegister({ organizationId })),
    onSuccess: async () => {
      notify.success(t('requests.registerFill.filled'));
      await queryClient.invalidateQueries({
        queryKey: ['partners', 'organization', organizationId],
      });
    },
    onError: (cause) => notify.error(cause, t('requests.registerFill.couldNotFill')),
  });
  return (
    <div
      role="status"
      className="alert alert-warning alert-soft flex flex-wrap items-center gap-3 text-sm"
    >
      <p className="flex-1">{t('requests.registerFill.notFilledYet')}</p>
      <Button
        type="button"
        className="btn-sm btn-warning"
        icon={ArrowsClockwise}
        loading={fill.isPending}
        onClick={() => fill.mutate()}
      >
        {t('requests.registerFill.lookUp')}
      </Button>
    </div>
  );
}
