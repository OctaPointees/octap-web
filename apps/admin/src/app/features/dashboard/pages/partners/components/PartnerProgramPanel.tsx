import { format } from 'date-fns';
import { Scales, Warning } from 'phosphor-react';
import type { PlatformOrganizationsDetailResponse } from '@octap/internal-sdk';
import { useExitValue } from '@octap/shared/components';
import {
  EvidenceMarker,
  EvidencePanel,
  formatEvidenceRef,
  parseEvidenceRef,
  stateOfRecord,
  useEvidenceLink,
} from '@octap/shared/evidence';
import { usePartnerEvidence } from '../usePartnerEvidence';
import { percentFromBps } from '../../requests/program';
import { usePartnerBudget } from '../usePartnerBudget';

const points = new Intl.NumberFormat('en-US');
const when = (iso: string) => format(new Date(iso), 'dd/MM/yyyy - hh:mm aa');

function Term({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-base-content/60">{label}</dt>
      <dd className="mt-1 font-medium tabular-nums">{value}</dd>
      {hint && <dd className="mt-0.5 text-xs text-base-content/55">{hint}</dd>}
    </div>
  );
}

/**
 * The organization's loyalty program on one page with the organization (OCT-348): how setting it up
 * went, its terms, its budget and its top-ups. The Owner proposes every change; they are reviewed
 * in Change Requests.
 */
export function PartnerProgramPanel({ org }: { org: PlatformOrganizationsDetailResponse }) {
  const program = org.program;
  const setup = org.provisioning;
  const active = program?.status === 'ACTIVE';
  const budget = usePartnerBudget(org.id, active);
  const unknown = setup?.status === 'UNKNOWN';
  const evidence = useEvidenceLink();

  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Loyalty program</h2>
        {active && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => evidence.open({ kind: 'program' })}
          >
            <Scales size={16} aria-hidden />
            Check the rules on the ledger
          </button>
        )}
      </div>
      <p className="mb-4 text-sm text-base-content/60">
        {program
          ? active
            ? 'Live. Members earn points under these terms.'
            : 'Being set up on the blockchain.'
          : 'No program yet. The Owner proposes its terms, and they show in Change Requests.'}
      </p>

      {unknown && (
        <div role="alert" className="alert alert-warning alert-soft mb-4 text-sm">
          <Warning size={18} aria-hidden />
          <span>
            <strong>Being checked.</strong> Setting up the program may have partly reached the
            chain. Check the chain for this organization before doing anything; it is never retried
            on its own.
          </span>
        </div>
      )}

      {program && (
        <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
          <Term
            label="Earn rate"
            value={percentFromBps(program.earnBps)}
            hint={`${points.format(program.earnBps)} bps, policy version ${program.policyVersion}`}
          />
          <Term
            label="Points last"
            value={`${points.format(program.expiryDays)} days`}
            hint="Fixed once the program exists"
          />
          <Term label="Starting budget" value={`${points.format(program.initialBudget)} points`} />
          <Term
            label="Budget cap"
            value={`${points.format(program.budgetCap)} points`}
            hint={
              budget.data
                ? `${points.format(budget.data.topUpHeadroom)} more can be added without review`
                : 'Top-ups up to it need no review'
            }
          />
          <Term
            label="Budget left"
            value={
              !active
                ? 'Not yet'
                : budget.data
                  ? `${points.format(budget.data.remaining)} of ${points.format(budget.data.capacity)}`
                  : budget.isPending
                    ? 'Loading'
                    : 'Unavailable'
            }
            hint={
              budget.data
                ? `${budget.data.shards.length} part${budget.data.shards.length === 1 ? '' : 's'}`
                : undefined
            }
          />
          {budget.data && (
            <div className="sm:col-span-2 lg:col-span-4">
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => evidence.open({ kind: 'budget' })}
              >
                <Scales size={14} aria-hidden />
                Check the budget on the ledger
              </button>
            </div>
          )}
        </dl>
      )}

      {setup && (
        <dl className="mt-5 grid gap-x-8 gap-y-5 border-t border-base-300 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <Term label="Set-up status" value={setup.status} />
          <Term label="Set-up updated" value={when(setup.updatedAt)} />
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-sm text-base-content/60">Operation ID</dt>
            <dd className="mt-1 break-all font-mono text-xs">{setup.operationId}</dd>
            {setup.errorMessage && (
              <dd className="mt-1 text-xs text-error">{setup.errorMessage}</dd>
            )}
          </div>
        </dl>
      )}

      {budget.data && (
        <div className="mt-5 border-t border-base-300 pt-4">
          <h3 className="mb-2 text-sm font-semibold">Top-ups</h3>
          {budget.data.recentTopUps.length ? (
            <ul className="flex flex-col gap-1.5 text-sm">
              {budget.data.recentTopUps.map((topUp) => (
                <li key={topUp.operationId} className="flex flex-wrap justify-between gap-x-4">
                  <span className="font-medium tabular-nums">
                    +{points.format(topUp.amount)} points
                  </span>
                  <span className="flex items-center gap-2 text-base-content/60">
                    {when(topUp.createdAt)}
                    <EvidenceMarker
                      state={stateOfRecord(topUp.ledger)}
                      onOpen={() => evidence.open({ kind: 'topUp', topUpId: topUp.operationId })}
                    />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-base-content/60">No top-ups yet.</p>
          )}
        </div>
      )}
      <PartnerEvidence organizationId={org.id} storeName={org.name} />
    </section>
  );
}

/** The ledger evidence `?evidence=` opens over the partner's page. */
function PartnerEvidence({
  organizationId,
  storeName,
}: {
  organizationId: string;
  storeName: string;
}) {
  const { ref, close } = useEvidenceLink();
  // Kept as text, which compares by value: the ref is a new object on every render.
  const shown = parseEvidenceRef(useExitValue(ref && formatEvidenceRef(ref)));
  const query = usePartnerEvidence(organizationId, shown, storeName);
  return (
    <EvidencePanel
      open={!!ref}
      onOpenChange={(open) => !open && close()}
      evidence={query.data}
      loading={query.isPending && !!shown}
      error={query.error}
      onRetry={() => void query.refetch()}
    />
  );
}
