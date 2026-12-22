import { useState } from 'react';
import { Link } from 'react-router';
import { format } from 'date-fns';
import { Crown, IdentificationCard } from 'phosphor-react';
import { useAuth } from '@octap/shared/authentication';
import { Button, ConfirmDialog, Modal } from '@octap/shared/components';
import { dateFnsLocale, t } from '@octap/shared/i18n';
import { FormField } from '@/components/shared/Controls';
import { useFounderChange, useFounderChangeActions } from '../hooks/useFounderChange';
import { founderCandidates, founderChangeActions, isOpen } from '../domain/founderChange';
import { reviewReasonText } from '@/app/settings/domain/reviewReason';
import type { TeamMember } from '../hooks/useTeam';
import { FounderChangeDialog } from './FounderChangeDialog';
import { TeamCard } from './TeamCard';

const when = (iso: string) => format(new Date(iso), 'PP', { locale: dateFnsLocale() });

/**
 * The founder: who it is, and changing it through OctaP when the business is sold or the founder
 * leaves. Shows a change that is going (waiting for OctaP, or for the new founder's eKYC) to every
 * Owner, with what each of them may do about it, and how the last one ended. Nobody is emailed:
 * this card is where the founder learns of a change someone else asked for.
 */
export function FounderChangeCard({ members }: { members?: TeamMember[] }) {
  const { identity } = useAuth();
  const me = identity?.user.id;
  const change = useFounderChange();
  const { object, cancel } = useFounderChangeActions();
  const [asking, setAsking] = useState(false);
  const [objecting, setObjecting] = useState(false);
  const [objection, setObjection] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const founder = members?.find((member) => member.founder) ?? null;
  const current = change.data ?? null;
  const actions = founderChangeActions(current, me, founder?.id ?? null);
  const candidates = founderCandidates(members);
  const open = isOpen(current);

  if (change.isPending || !members) return null;

  return (
    <TeamCard title={t('team.founderChange.founder')}>
      <div className="flex flex-col gap-3 px-5 py-4 text-sm">
        <p className="flex items-center gap-2">
          <Crown size={18} className="text-primary" />
          {founder
            ? t('team.founderChange.founderIs', { name: founder.fullName })
            : t('team.founderChange.noFounder')}
        </p>

        {open && current ? (
          <div role="status" className="alert alert-warning items-start">
            <div className="flex flex-col gap-1">
              <p className="font-medium">
                {current.state === 'PENDING'
                  ? t('team.founderChange.waitingForOctap', {
                      name: current.newFounder.fullName ?? current.newFounder.email,
                    })
                  : t('team.founderChange.waitingForEkyc', {
                      name: current.newFounder.fullName ?? current.newFounder.email,
                    })}
              </p>
              <p className="opacity-80">
                {t('team.founderChange.askedBy', {
                  name: current.requestedBy.fullName ?? current.requestedBy.email,
                  date: when(current.createdAt),
                })}
              </p>
              <p className="opacity-80">
                {t('team.founderChange.reason', { reason: current.reason })}
              </p>
              {current.objection && (
                <p>
                  {t('team.founderChange.founderObjected', { reason: current.objection.reason })}
                </p>
              )}
              <div className="mt-1 flex flex-wrap gap-2">
                {actions.mustVerify && (
                  <Link to="verify-identity" className="btn btn-primary btn-sm">
                    <IdentificationCard size={16} /> {t('team.founderChange.verifyYourIdentity')}
                  </Link>
                )}
                {actions.canObject && (
                  <Button className="btn-sm" onClick={() => setObjecting(true)}>
                    {current.objection
                      ? t('team.founderChange.changeObjection')
                      : t('team.founderChange.object')}
                  </Button>
                )}
                {actions.canCancel && (
                  <Button className="btn-ghost btn-sm" onClick={() => setCancelling(true)}>
                    {t('team.founderChange.cancelChange')}
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {current?.state === 'APPLIED' && current.appliedAt && (
              <p className="opacity-75">
                {t('team.founderChange.lastApplied', {
                  name: current.newFounder.fullName ?? current.newFounder.email,
                  date: when(current.appliedAt),
                })}
              </p>
            )}
            {current?.state === 'REJECTED' && (
              <p className="opacity-75">
                {t('team.founderChange.lastRejected', {
                  reason:
                    reviewReasonText({ status: 'REJECTED', reviewReason: current.reviewReason }) ??
                    '',
                })}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                className="btn-sm"
                disabled={candidates.length === 0}
                onClick={() => setAsking(true)}
              >
                {founder?.id === me
                  ? t('team.founderChange.changeTheFounder')
                  : t('team.founderChange.askToChangeTheFounder')}
              </Button>
              <span className="text-xs opacity-65">
                {candidates.length === 0
                  ? t('team.founderChange.makeSomeoneOwnerFirst')
                  : founder?.id === me
                    ? t('team.founderChange.hintFounder')
                    : t('team.founderChange.hintOwner')}
              </span>
            </div>
          </>
        )}
      </div>

      <FounderChangeDialog
        open={asking}
        onOpenChange={setAsking}
        candidates={candidates}
        iAmFounder={founder?.id === me}
      />

      <Modal
        open={objecting}
        onOpenChange={setObjecting}
        onExited={() => setObjection('')}
        title={t('team.founderChange.objectTitle')}
        description={t('team.founderChange.objectBody')}
        footer={
          <>
            <Button className="btn-ghost" onClick={() => setObjecting(false)}>
              {t('team.founderChange.cancel')}
            </Button>
            <Button
              type="submit"
              form="founder-objection"
              className="btn-primary"
              loading={object.isPending}
              disabled={!objection.trim()}
            >
              {t('team.founderChange.sendObjection')}
            </Button>
          </>
        }
      >
        <form
          id="founder-objection"
          onSubmit={(event) => {
            event.preventDefault();
            object.mutate(objection.trim(), { onSuccess: () => setObjecting(false) });
          }}
        >
          <FormField label={t('team.founderChange.why')}>
            <textarea
              className="textarea w-full"
              required
              maxLength={1000}
              rows={3}
              value={objection}
              onChange={(event) => setObjection(event.target.value)}
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={t('team.founderChange.cancelTitle')}
        description={t('team.founderChange.cancelBody')}
        confirmLabel={t('team.founderChange.cancelChange')}
        tone="warning"
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate(undefined, { onSuccess: () => setCancelling(false) })}
      />
    </TeamCard>
  );
}
