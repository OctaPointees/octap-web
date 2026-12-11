import { useState } from 'react';
import { useForm } from '@tanstack/react-form';
import { Field } from '@base-ui/react';
import {
  ArrowClockwise,
  Buildings,
  CheckCircle,
  Clock,
  ListBullets,
  MagnifyingGlass,
  PaperPlaneRight,
  Rows,
} from 'phosphor-react';
import { formatDistanceToNow } from 'date-fns';

import { Button } from '@octap/shared/components';

import { ColumnMenu } from '@/components/shared/ColumnMenu';
import { StickyBar } from '@/components/shared/StickyBar';
import { StatFilter } from '@/components/shared/StatFilter';

import { usePartnersData } from '../PartnersDataContext';
import { PARTNER_COLUMNS } from '../types';

const DefaultFilterValue = { query: '' };
type FilterTypes = typeof DefaultFilterValue;

interface ISearchAndFilterProps {
  onSubmit?: (props: FilterTypes) => Promise<void>;
}

export function PartnerFiltersPanel({ onSubmit: handleSubmit }: ISearchAndFilterProps) {
  const [formLoading, setFormLoading] = useState(false);
  const {
    orgs,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    reload,
    reloading,
    updatedAt,
    isCompact,
    setIsCompact,
    hiddenColumns,
    toggleColumn,
  } = usePartnersData();

  const loading = orgs === 0;
  const hasError = orgs !== 0 && orgs.error !== null;

  const items = orgs !== 0 && !hasError ? (orgs.data?.items ?? []) : [];
  const count = loading ? '–' : hasError ? '!' : items.length.toLocaleString();

  const activeCount = items.filter((org) => org.status === 'ACTIVE').length;
  const pendingCount = items.filter((org) => org.status === 'PENDING_APPROVAL').length;

  const form = useForm({
    defaultValues: DefaultFilterValue,

    async onSubmit(state) {
      try {
        setFormLoading(true);
        setSearchQuery(state.value.query.trim());
        const pr = await handleSubmit?.(state.value);

        return pr;
      } catch (err) {
        console.error(err);
      } finally {
        setFormLoading(false);
      }
    },
  });

  return (
    <>
      <StickyBar className="flex flex-wrap items-center gap-2">
        <form
          className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            form.handleSubmit();
          }}
        >
          <form.Field name="query">
            {(f) => {
              return (
                <Field.Root className="input input-sm min-w-0 flex-1">
                  <MagnifyingGlass />
                  <Field.Control
                    value={f.state.value}
                    placeholder="Search & Filter"
                    aria-label="Search organizations"
                    onValueChange={(v) => f.setValue(v)}
                    autoComplete="false"
                    spellCheck="false"
                  />
                  <Field.Error
                    match={f.state.meta.isValid}
                    children={f.state.meta.errors.join(', ')}
                  />
                </Field.Root>
              );
            }}
          </form.Field>

          <Button
            className="btn-sm btn-primary"
            loading={formLoading}
            icon={PaperPlaneRight}
            type="submit"
          >
            Apply
          </Button>
        </form>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {updatedAt > 0 && (
            <span className="text-xs text-base-content/60 max-md:hidden">
              Updated {formatDistanceToNow(updatedAt, { addSuffix: true })}
            </span>
          )}
          <ColumnMenu columns={PARTNER_COLUMNS} hidden={hiddenColumns} onToggle={toggleColumn} />
          <Button
            type="button"
            className="btn-sm"
            icon={isCompact ? ListBullets : Rows}
            aria-pressed={isCompact}
            title={isCompact ? 'Switch to detailed table' : 'Switch to compact table'}
            onClick={() => setIsCompact(!isCompact)}
          >
            {isCompact ? 'Compact' : 'Detailed'}
          </Button>
          <Button className="btn-sm" icon={ArrowClockwise} loading={reloading} onClick={reload}>
            Reload
          </Button>
        </div>
      </StickyBar>

      <div className="grid divide-y divide-base-300 overflow-clip rounded-box border border-base-300 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <StatFilter
          icon={Buildings}
          title="Total organizations"
          value={count}
          note="All statuses"
          tone="primary"
          active={statusFilter === null}
          onClick={() => setStatusFilter(null)}
        />
        <StatFilter
          icon={CheckCircle}
          title="Active"
          value={loading || hasError ? '–' : activeCount.toLocaleString()}
          note="Active organizations"
          tone="success"
          active={statusFilter === 'ACTIVE'}
          onClick={() => setStatusFilter(statusFilter === 'ACTIVE' ? null : 'ACTIVE')}
        />
        <StatFilter
          icon={Clock}
          title="Pending approval"
          value={loading || hasError ? '–' : pendingCount.toLocaleString()}
          note="Awaiting review"
          tone="warning"
          active={statusFilter === 'PENDING_APPROVAL'}
          onClick={() =>
            setStatusFilter(statusFilter === 'PENDING_APPROVAL' ? null : 'PENDING_APPROVAL')
          }
        />
      </div>
    </>
  );
}
