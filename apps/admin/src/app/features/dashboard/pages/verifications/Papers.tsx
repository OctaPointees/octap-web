import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { verificationKeys } from './hooks';
import { ReasonOptions } from '../requests/components/ReasonOptions';

/** What to check in an uploaded authorization letter, before approving. */
export function LetterChecklist() {
  return (
    <section className="grid gap-2 rounded-box border border-warning/40 bg-warning/5 p-4 text-sm">
      <h3 className="font-semibold">{t('dashboard.verifications.authorization.title')}</h3>
      <p className="opacity-80">{t('dashboard.verifications.authorization.check')}</p>
      <ol className="ml-5 list-decimal opacity-80">
        {(['signer', 'names', 'scope', 'dated', 'seal', 'consent'] as const).map((key) => (
          <li key={key}>{t(`dashboard.verifications.authorization.checklist.${key}`)}</li>
        ))}
      </ol>
    </section>
  );
}

/**
 * On an application in Requests: sends a certificate or authorization papers back with a reason, to correct
 * and send again. The application stays open; approving it there approves the papers with it.
 */
export function SendPapersBack({
  organizationId,
  onDone,
}: {
  organizationId: string;
  /** Runs once they are sent back: an application then leaves the list until corrected ones come. */
  onDone?: () => void;
}) {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  // A new picker once sent back, so nothing stays picked.
  const [round, setRound] = useState(0);
  const sendBack = useMutation({
    mutationFn: () =>
      unwrap(api.platform.rejectVerifications({ organizationId, body: { reason: reason.trim() } })),
    onSuccess: () => {
      notify.success(t('dashboard.verifications.papers.sentBackDone'));
      setReason('');
      setRound((value) => value + 1);
      void queryClient.invalidateQueries({ queryKey: verificationKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
      onDone?.();
    },
    onError: (cause) => notify.error(cause, t('dashboard.verifications.decisionNotSaved')),
  });
  return (
    <section className="grid gap-2 rounded-box border border-base-300 p-3 text-sm">
      <ReasonOptions
        key={round}
        list="sendBack"
        label={t('dashboard.verifications.papers.sendBackHint')}
        onChange={setReason}
        disabled={sendBack.isPending}
      />
      <div className="flex justify-end">
        <Button
          className="btn-outline btn-sm"
          loading={sendBack.isPending}
          disabled={!reason.trim() || sendBack.isPending}
          onClick={() => sendBack.mutate()}
        >
          {t('dashboard.verifications.papers.sendBack')}
        </Button>
      </div>
    </section>
  );
}
