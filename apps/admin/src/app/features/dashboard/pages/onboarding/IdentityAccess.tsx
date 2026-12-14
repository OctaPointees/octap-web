import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ShieldWarning } from 'phosphor-react';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { Button, notify } from '@octap/shared/components';
import { dateFnsLocale, t } from '@octap/shared/i18n';

const DAYS = [7, 30, 90] as const;
const when = (iso: string) => format(new Date(iso), 'PPp', { locale: dateFnsLocale() });

/**
 * Who looked at identity files (eKYC photos, registration certificates), and the alerts OctaP raised:
 * many looks by one System Admin in an hour, or looks at an organization not in review. Another
 * System Admin resolves each with what they found. Files past their retention show here too.
 */
export function IdentityAccess() {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  const [days, setDays] = useState<(typeof DAYS)[number]>(30);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const report = useQuery({
    queryKey: ['onboarding', 'identity-access', days],
    queryFn: () => unwrap(api.platform.identityAccess({ days })),
  });
  const resolve = useMutation({
    mutationFn: (id: string) =>
      unwrap(
        api.platform.resolveIdentityAlert({
          alertId: id,
          body: { resolution: (notes[id] ?? '').trim() },
        }),
      ),
    onSuccess: () => {
      notify.success(t('dashboard.identityAccess.resolved'));
      void queryClient.invalidateQueries({ queryKey: ['onboarding', 'identity-access'] });
    },
    onError: (cause) => notify.error(cause, t('dashboard.identityAccess.notResolved')),
  });
  const data = report.data;
  const overdue = data ? data.overdue.photos + data.overdue.certificates : 0;

  return (
    <section
      id="identity-access"
      className="scroll-mt-20 rounded-box border border-base-300 bg-base-100 p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{t('dashboard.identityAccess.title')}</h2>
          <p className="mb-3 text-xs opacity-60">{t('dashboard.identityAccess.description')}</p>
        </div>
        <div className="join">
          {DAYS.map((value) => (
            <button
              key={value}
              type="button"
              className={`btn join-item btn-xs ${value === days ? 'btn-active' : ''}`}
              onClick={() => setDays(value)}
            >
              {t('dashboard.identityAccess.days', { n: value })}
            </button>
          ))}
        </div>
      </div>
      {report.isPending && (
        <p className="text-sm opacity-70" role="status">
          {t('dashboard.identityAccess.loading')}
        </p>
      )}
      {report.isError && (
        <div role="alert" className="flex items-center gap-2 text-sm text-error">
          {t('dashboard.identityAccess.couldNotLoad')}
          <Button className="btn-sm" onClick={() => void report.refetch()}>
            {t('dashboard.identityAccess.retry')}
          </Button>
        </div>
      )}
      {data && (
        <div className="grid gap-4">
          {overdue > 0 && (
            <div role="alert" className="alert alert-error text-sm">
              <ShieldWarning size={18} />
              {t('dashboard.identityAccess.overdue', {
                photos: data.overdue.photos,
                certificates: data.overdue.certificates,
              })}
            </div>
          )}
          <div>
            <h3 className="mb-2 text-sm font-medium">
              {t('dashboard.identityAccess.openAlerts', { n: data.openAlerts.length })}
            </h3>
            {data.openAlerts.length === 0 ? (
              <p className="text-sm opacity-60">{t('dashboard.identityAccess.noAlerts')}</p>
            ) : (
              <ul className="grid gap-3">
                {data.openAlerts.map((alert) => (
                  <li key={alert.id} className="grid gap-2 rounded-box bg-base-200 p-3 text-sm">
                    <p>
                      <span className="badge badge-warning badge-sm mr-2">
                        {t(`dashboard.identityAccess.kind.${alert.kind}`)}
                      </span>
                      {alert.actorEmail ?? '?'}
                      {alert.organizationName ? ` · ${alert.organizationName}` : ''}
                      <span className="ml-2 text-xs opacity-60">{when(alert.createdAt)}</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <input
                        className="input input-sm flex-1"
                        maxLength={1000}
                        placeholder={t('dashboard.identityAccess.whatYouFound')}
                        aria-label={t('dashboard.identityAccess.whatYouFound')}
                        value={notes[alert.id] ?? ''}
                        onChange={(event) =>
                          setNotes((current) => ({ ...current, [alert.id]: event.target.value }))
                        }
                      />
                      <Button
                        className="btn-sm"
                        disabled={!(notes[alert.id] ?? '').trim()}
                        loading={resolve.isPending && resolve.variables === alert.id}
                        onClick={() => resolve.mutate(alert.id)}
                      >
                        {t('dashboard.identityAccess.resolve')}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="overflow-x-auto">
            <h3 className="mb-2 text-sm font-medium">{t('dashboard.identityAccess.byAdmin')}</h3>
            {data.byActor.length === 0 ? (
              <p className="text-sm opacity-60">{t('dashboard.identityAccess.noLooks')}</p>
            ) : (
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>{t('dashboard.identityAccess.admin')}</th>
                    <th className="text-right">{t('dashboard.identityAccess.photos')}</th>
                    <th className="text-right">{t('dashboard.identityAccess.certificates')}</th>
                    <th className="text-right">{t('dashboard.identityAccess.organizations')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byActor.map((row) => (
                    <tr key={row.actorEmail ?? 'unknown'}>
                      <td>{row.actorEmail ?? '?'}</td>
                      <td className="text-right tabular-nums">{row.photos}</td>
                      <td className="text-right tabular-nums">{row.certificates}</td>
                      <td className="text-right tabular-nums">{row.organizations}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          {data.resolvedAlerts.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-medium">
                {t('dashboard.identityAccess.resolvedAlerts', { n: data.resolvedAlerts.length })}
              </summary>
              <ul className="mt-2 grid gap-1">
                {data.resolvedAlerts.map((alert) => (
                  <li key={alert.id} className="opacity-80">
                    {t(`dashboard.identityAccess.kind.${alert.kind}`)} · {alert.actorEmail ?? '?'} —{' '}
                    {alert.resolution} ({alert.resolvedByEmail ?? '?'},{' '}
                    {alert.resolvedAt ? when(alert.resolvedAt) : ''})
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
