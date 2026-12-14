import { ArrowLeft } from 'phosphor-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { t } from '@octap/shared/i18n';
import { ChangeRequestReview } from './components/ChangeRequestActions';
import { useChangeRequests } from './hooks';
import { requestBackPath } from './queue';

/**
 * `/requests/:id`: one change request on its own page, inside the dashboard, with room for an
 * organization's application and its identity check. Back, or a decision, returns to the list in
 * the view it came from (`?status=`), or to the partner's page it was opened from (`?from=`).
 */
export function RequestPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const requests = useChangeRequests();
  const back = requestBackPath(params);
  const fromPartner = params.has('from');
  const request = requests.data?.find((item) => item.id === id);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link to={back} className="link link-hover flex items-center gap-1.5 self-start text-sm">
        <ArrowLeft size={14} aria-hidden />
        {fromPartner
          ? t('requests.requestPage.backToOrganization')
          : t('requests.requestPage.backToRequests')}
      </Link>
      {requests.isPending ? (
        <p className="text-sm opacity-70">{t('requests.requests.loadingChangeRequests')}</p>
      ) : requests.isError ? (
        <div role="alert" className="alert alert-error">
          {requests.error instanceof Error
            ? requests.error.message
            : t('requests.requestPage.couldNotLoad')}
        </div>
      ) : !request ? (
        <p className="rounded-box border border-dashed border-base-300 p-8 text-center text-sm opacity-70">
          {t('requests.requestPage.notFound')}
        </p>
      ) : (
        <ChangeRequestReview
          key={request.id}
          request={request}
          onDone={() => void navigate(back)}
        />
      )}
    </div>
  );
}
