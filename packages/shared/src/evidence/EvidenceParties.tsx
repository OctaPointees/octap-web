import { ArrowRight, ShieldCheck, Storefront } from 'phosphor-react';
import { cn } from '../utils';
import type { EvidenceParties as Parties, EvidenceParty, PartyRole } from './model';
import { t } from '../i18n';

const ROLE: Record<PartyRole, { label: string; avatar: string }> = {
  member: {
    get label() {
      return t('evidence.evidenceParties.member');
    },

    avatar: 'bg-primary/12 text-primary',
  },
  store: {
    get label() {
      return t('evidence.evidenceParties.store');
    },

    avatar: 'bg-secondary/10 text-secondary',
  },
  octap: {
    get label() {
      return t('evidence.evidenceParties.platform');
    },

    avatar: 'bg-accent/12 text-accent',
  },
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('');

function Avatar({ party }: { party: EvidenceParty }) {
  return (
    <span
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
        ROLE[party.role].avatar,
      )}
      aria-hidden
    >
      {party.role === 'store' ? (
        <Storefront size={20} weight="duotone" />
      ) : party.role === 'octap' ? (
        <ShieldCheck size={20} weight="duotone" />
      ) : (
        initials(party.name) || '?'
      )}
    </span>
  );
}

function Party({ party }: { party: EvidenceParty }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-box border border-base-300 bg-base-100 p-3">
      <Avatar party={party} />
      <div className="min-w-0">
        <p className="text-xs opacity-60">{ROLE[party.role].label}</p>
        <p className="truncate font-semibold" title={party.name}>
          {party.name}
        </p>
        <p className="text-xs opacity-70">{party.detail}</p>
      </div>
    </div>
  );
}

/** Who took part in a record: one party, or two with what moved from the first to the second. */
export function EvidenceParties({ parties }: { parties: Parties }) {
  if (!parties.to) return <Party party={parties.from} />;
  return (
    <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      <Party party={parties.from} />
      <div className="flex flex-col items-center gap-1 px-1 text-center">
        <span className="flex size-8 items-center justify-center rounded-full bg-base-200">
          <ArrowRight size={16} weight="bold" className="max-sm:rotate-90" aria-hidden />
        </span>
        {parties.moved && (
          <span className="max-w-28 text-xs leading-tight font-medium opacity-80">
            {parties.moved}
          </span>
        )}
      </div>
      <Party party={parties.to} />
    </div>
  );
}
