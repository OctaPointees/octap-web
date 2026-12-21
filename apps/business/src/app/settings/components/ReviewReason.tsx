import { t } from '@octap/shared/i18n';
import { reviewReasonParts } from '../domain/reviewReason';

/**
 * A System Admin's decision on a change request, under it: the reason picked from the list, in the
 * page's language, and their note. Nothing when there is neither.
 */
export function ReviewReason({
  request,
}: {
  request: { status: string; reviewReason: string | null; reviewReasonCode?: string | null };
}) {
  const { reason, note } = reviewReasonParts(request);
  if (!reason && !note) return null;
  return (
    <p className="text-xs opacity-70">
      {reason ? (
        <>
          {t('settings.reviewReason.systemAdmin', { reason })}
          {note && ` “${note}”`}
        </>
      ) : (
        t('settings.programSettings.systemAdminReviewreason', { reviewReason: note })
      )}
    </p>
  );
}
