import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, CheckCircle, Clock, Prohibit, XCircle } from 'phosphor-react';
import { useAuth } from '@octap/shared/authentication';
import { t } from '@octap/shared/i18n';
import { fmtDateTime } from '@/utils/format';
import { Loader } from '@/components/shared/Loader';
import { EmptyState, ErrorState } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { useAccountNotifications } from '../hooks/useAccountNotifications';
import { useOrganizationRequests, type OwnApplication } from '../hooks/useOrganizationRequests';
import { organizationPath } from '../utils';

/** The notification that told the decision, for its date: Core keeps no decision date on the list. */
const DECIDED_KIND: Record<OwnApplication['status'], string | null> = {
  PENDING: null,
  APPROVED: 'APPLICATION_APPROVED',
  REJECTED: 'APPLICATION_REJECTED',
  CANCELLED: 'APPLICATION_CANCELLED',
};

/**
 * `/applications/:requestId`: how one of the account's applications ended, opened from its
 * notification or from the "Đơn đăng ký" list. A rejected one says so in OctaP's general words (the
 * System Admin's reason stays internal), and that it takes no organization place. One still waiting
 * leads to its verification; an approved one to its organization.
 */
export default function ApplicationResultPage() {
  const { requestId } = useParams();
  const requests = useOrganizationRequests();
  const application = requests.data?.find((item) => item.id === requestId);

  return (
    <section className="mx-auto w-full max-w-(--size-article) pt-4 pb-8">
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <Link
          to="/organizations"
          className="inline-flex w-fit items-center gap-1.5 text-sm opacity-70 hover:opacity-100 hover:underline"
        >
          <ArrowLeft size={14} /> {t('organization.verificationPage.backToOrganizations')}
        </Link>
        <h1 className="text-2xl font-bold">{t('organization.applicationResult.title')}</h1>
        {requests.isPending ? (
          <Loader block />
        ) : requests.isError ? (
          <ErrorState error={requests.error} onRetry={() => void requests.refetch()} />
        ) : !application ? (
          <EmptyState
            icon={XCircle}
            title={t('organization.applicationResult.notFound')}
            description={t('organization.applicationResult.notFoundHint')}
          />
        ) : (
          <Result application={application} />
        )}
      </div>
    </section>
  );
}

function Result({ application }: { application: OwnApplication }) {
  const { identity } = useAuth();
  const notifications = useAccountNotifications();
  const decided =
    application.status === 'PENDING'
      ? null
      : notifications.data?.items.find(
          (item) =>
            item.organizationId === application.organizationId &&
            item.kind === DECIDED_KIND[application.status],
        )?.occurredAt;
  const membership = identity?.organizations.find(
    (org) => org.organizationId === application.organizationId,
  );
  const company = application.organizationType === 'COMPANY';

  return (
    <>
      <Outcome application={application}>
        {application.status === 'PENDING' ? (
          <Link to={`/verify/${application.organizationId}`} className="btn btn-primary btn-sm">
            {t('organization.applicationResult.openVerification')}
          </Link>
        ) : application.status === 'APPROVED' && membership ? (
          <Link to={organizationPath(membership.slug)} className="btn btn-primary btn-sm">
            {t('organization.applicationResult.openOrganization')}
          </Link>
        ) : null}
      </Outcome>

      <dl className="grid gap-x-6 gap-y-3 rounded-box border border-base-300 p-5 text-sm sm:grid-cols-2">
        <Fact label={t('organization.applicationResult.organization')}>{application.name}</Fact>
        <Fact label={t('organization.applicationResult.type')}>
          {company
            ? t('organization.organizationPicker.company')
            : t('organization.organizationPicker.individualOrHousehold')}
        </Fact>
        {company && application.legalName && (
          <Fact label={t('organization.applicationResult.legalName')}>{application.legalName}</Fact>
        )}
        {company && application.taxId && (
          <Fact label={t('organization.applicationResult.taxId')}>{application.taxId}</Fact>
        )}
        {application.representativeName && (
          <Fact
            label={
              company
                ? t('organization.applicationResult.representative')
                : t('organization.applicationResult.householdOwner')
            }
          >
            {application.representativeName}
          </Fact>
        )}
        <Fact label={t('organization.applicationResult.sent')}>
          {fmtDateTime(application.createdAt)}
        </Fact>
        {decided && (
          <Fact
            label={
              application.status === 'CANCELLED'
                ? t('organization.applicationResult.withdrawnAt')
                : t('organization.applicationResult.decided')
            }
          >
            {fmtDateTime(decided)}
          </Fact>
        )}
      </dl>
    </>
  );
}

const OUTCOME: Record<
  OwnApplication['status'],
  { icon: typeof CheckCircle; tone: string; card: string }
> = {
  PENDING: { icon: Clock, tone: 'text-warning', card: 'border-warning/40 bg-warning/5' },
  APPROVED: { icon: CheckCircle, tone: 'text-success', card: 'border-success/40 bg-success/5' },
  REJECTED: { icon: XCircle, tone: 'text-error', card: 'border-error/40 bg-error/5' },
  CANCELLED: { icon: Prohibit, tone: 'opacity-60', card: 'border-base-300' },
};

function Outcome({ application, children }: { application: OwnApplication; children: ReactNode }) {
  const outcome = OUTCOME[application.status];
  const Icon = outcome.icon;
  const status = application.status;
  return (
    <div className={cn('flex gap-4 rounded-box border p-5', outcome.card)}>
      <Icon size={28} weight="fill" className={cn('shrink-0', outcome.tone)} aria-hidden />
      <div className="grid min-w-0 flex-1 gap-2 text-sm">
        <h2 className="text-base font-semibold">
          {t(`organization.applicationResult.status.${status}.title`)}
        </h2>
        <p>
          {status === 'REJECTED'
            ? t('organization.organizationPicker.applicationRejected')
            : t(`organization.applicationResult.status.${status}.body`)}
        </p>
        {status === 'REJECTED' && (
          <p className="opacity-70">{t('organization.applicationResult.rejectedNoPlace')}</p>
        )}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs opacity-60">{label}</dt>
      <dd className="mt-0.5 break-words font-medium">{children}</dd>
    </div>
  );
}
