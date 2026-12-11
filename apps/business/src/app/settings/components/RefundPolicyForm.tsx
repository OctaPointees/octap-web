import { useState } from 'react';
import { Info, Warning } from 'phosphor-react';
import type { VoucherRefundPolicyDto } from '@octap/internal-sdk';
import { FormField, Segmented, Switch, TextInput } from '@/components/shared/Controls';
import { ErrorState } from '@/components/shared/Display';
import {
  MAX_REFUND_WINDOW_DAYS,
  refundRuleChanges,
  refundWindowError,
  toRefundDraft,
  toRefundRules,
  type RefundDraft,
  type RefundRuleChange,
} from '../domain/refundPolicy';
import { usePublishRefundPolicy, useRefundPolicy } from '../hooks/useRefundPolicy';
import { PublishRefundPolicyDialog } from './PublishRefundPolicyDialog';
import { RefundPolicyHistory } from './RefundPolicyHistory';
import { SettingsForm } from './SettingsForms';
import { Loader } from '@/components/shared/Loader';
import { t } from '@octap/shared/i18n';

/** The Owner's refund policy: the current rules and every version published before them. */
export function RefundPolicySection() {
  const policy = useRefundPolicy();
  if (policy.isPending)
    return (
      <Loader
        label={t('settings.refundPolicyForm.loadingRefundPolicy')}
        block
        className="min-h-48"
      />
    );
  if (policy.isError) return <ErrorState error={policy.error} onRetry={() => policy.refetch()} />;
  return (
    <div className="flex flex-col gap-4">
      <RefundPolicyForm policy={policy.data} />
      <RefundPolicyHistory />
    </div>
  );
}

function RefundPolicyForm({ policy }: { policy: VoucherRefundPolicyDto }) {
  const publish = usePublishRefundPolicy();
  const [base, setBase] = useState(policy);
  const [draft, setDraft] = useState(() => toRefundDraft(policy));
  const [review, setReview] = useState<RefundRuleChange[] | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [notice, setNotice] = useState('');
  const [savedAt, setSavedAt] = useState<number | null>(null);

  // A new version arrived: start from it, and say so if it replaced edits that weren't this one.
  if (policy.version !== base.version) {
    const edited = toRefundRules(draft, base);
    const lostEdits =
      edited === null ||
      (refundRuleChanges(base, edited).length > 0 && refundRuleChanges(policy, edited).length > 0);
    setNotice(
      lostEdits
        ? t('settings.refundPolicyForm.anotherOwnerPublishedVersionVersionRevie', {
            version: policy.version,
          })
        : '',
    );
    setBase(policy);
    setDraft(toRefundDraft(policy));
    setReview(null);
    setShowErrors(false);
  }

  const rules = toRefundRules(draft, base);
  const changes = rules ? refundRuleChanges(base, rules) : [];
  const dirty = rules === null || changes.length > 0;
  const windowError = refundWindowError(draft);
  const set = (next: Partial<RefundDraft>) => {
    setDraft((current) => ({ ...current, ...next }));
    setNotice('');
  };

  return (
    <>
      <SettingsForm
        dirty={dirty}
        busy={publish.isPending}
        savedAt={savedAt}
        submitLabel={t('settings.refundPolicyForm.reviewAndPublish')}
        note="Applies to vouchers activated from now on. Live vouchers keep their terms."
        onCancel={() => {
          setDraft(toRefundDraft(base));
          setShowErrors(false);
          setNotice('');
        }}
        onSubmit={(event) => {
          event.preventDefault();
          setShowErrors(true);
          if (rules && changes.length > 0) setReview(changes);
        }}
      >
        {notice && (
          <p role="status" className="alert alert-warning alert-soft text-sm">
            <Warning size={16} aria-hidden />
            {notice}
          </p>
        )}
        <p className="flex items-start gap-2 text-sm opacity-70">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            {t('settings.refundPolicyForm.refundsArentMadeInTheConsole')}{' '}
            <code className="font-mono text-xs">{t('settings.refundPolicyForm.write')}</code>{' '}
            {t('settings.refundPolicyForm.apiKey')}
            <code className="font-mono text-xs">
              {t('settings.refundPolicyForm.postV1CreditsTransactionsIdReverse')}
            </code>
            {t('settings.refundPolicyForm.andTheseRulesDecideWhatIt')}
          </span>
        </p>

        <div className="flex flex-col gap-4">
          <h3 className="text-sm font-semibold">
            {t('settings.refundPolicyForm.whichVouchersCanBeRefunded')}
          </h3>
          <Switch
            label={t('settings.refundPolicyForm.unused')}
            description={t('settings.refundPolicyForm.cancelsTheVoucherAndReturnsThe')}
            checked={draft.allowUnused}
            onCheckedChange={(allowUnused) => set({ allowUnused })}
          />
          <div className="ml-4 border-l border-base-300 pl-4">
            <Switch
              label={t('settings.refundPolicyForm.returnToStock')}
              description={t('settings.refundPolicyForm.aRefundedVoucherCanBeClaimed')}
              checked={draft.restockUnused}
              disabled={!draft.allowUnused}
              onCheckedChange={(restockUnused) => set({ restockUnused })}
            />
          </div>
          <Switch
            label={t('settings.refundPolicyForm.expired')}
            description={t('settings.refundPolicyForm.returnsThePointsTheVoucherStays')}
            checked={draft.allowExpired}
            onCheckedChange={(allowExpired) => set({ allowExpired })}
          />
          <Switch
            label={t('settings.refundPolicyForm.alreadyUsed')}
            description={t('settings.refundPolicyForm.anExceptionForPuttingRightA')}
            checked={draft.allowRedeemed}
            onCheckedChange={(allowRedeemed) => set({ allowRedeemed })}
          />
          {draft.allowRedeemed && (
            <p className="alert alert-warning alert-soft text-sm">
              <Warning size={16} aria-hidden />
              {t('settings.refundPolicyForm.customersCanGetTheirPointsBack')}
            </p>
          )}
          <p className="text-sm opacity-70">
            {t('settings.refundPolicyForm.forABookingCancelledInTime')}
            <code className="font-mono text-xs">
              {t('settings.refundPolicyForm.postV1RewardsClaimsIdReissue')}
            </code>
            {t('settings.refundPolicyForm.theCustomerGetsANewVoucher')}
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">{t('settings.refundPolicyForm.refundWindow')}</h3>
          <Segmented
            value={draft.limited ? 'days' : 'none'}
            onValueChange={(value) => set({ limited: value === 'days' })}
            options={[
              { value: 'none', label: 'No limit' },
              { value: 'days', label: 'Limited' },
            ]}
          />
          {draft.limited && (
            <FormField
              label={t('settings.refundPolicyForm.daysAfterClaiming')}
              className="sm:max-w-xs"
              error={showErrors || draft.windowDays.trim() ? windowError : undefined}
              hint={t('settings.refundPolicyForm.s1ToMaxRefundWindowDays', {
                MAX_REFUND_WINDOW_DAYS: MAX_REFUND_WINDOW_DAYS,
              })}
            >
              <TextInput
                value={draft.windowDays}
                inputMode="numeric"
                placeholder="e.g. 30"
                invalid={!!windowError && (showErrors || !!draft.windowDays.trim())}
                onChange={(event) => set({ windowDays: event.target.value })}
              />
            </FormField>
          )}
        </div>
      </SettingsForm>

      <PublishRefundPolicyDialog
        changes={review}
        allowsUsedRefunds={!base.allowRedeemed && draft.allowRedeemed}
        loading={publish.isPending}
        onClose={() => setReview(null)}
        onConfirm={(reason) => {
          if (!rules) return;
          publish.mutate(
            { baseVersion: base.version, rules, reason },
            {
              onSuccess: () => {
                setSavedAt(Date.now());
                setReview(null);
              },
            },
          );
        }}
      />
    </>
  );
}
