import { useState } from 'react';
import type { RequestLogCategory } from '@octap/internal-sdk';
import type { ConsoleCredential } from '@octap/services';
import { Button } from '@octap/shared/components';
import { isActiveKey, isSandboxKey } from '@/app/api-keys/domain/keys';
import {
  CATEGORY_LABELS,
  hasRequestFilters,
  METHODS,
  NO_REQUEST_FILTERS,
  STATUS_FILTERS,
  type RequestLogFilters,
} from '@octap/shared/request-log';
import { t } from '@octap/shared/i18n';

function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium opacity-80">
      {label}
      <select
        className="select select-sm w-full font-normal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** "Checkout (octap_live_ab…)", noting a sandbox or revoked key. */
const keyLabel = (key: ConsoleCredential) =>
  [
    `${key.name} (${key.keyPrefix}…)`,
    isSandboxKey(key) && 'sandbox',
    !isActiveKey(key) && 'revoked',
  ]
    .filter(Boolean)
    .join(', ');

/** Live keys' calls, or sandbox keys' (OCT-433). */
const ENVIRONMENTS = [
  {
    value: '',
    get label() {
      return t('request-log.filters.liveAndSandbox');
    },
  },
  {
    value: 'LIVE',
    get label() {
      return t('request-log.filters.live');
    },
  },
  {
    value: 'SANDBOX',
    get label() {
      return t('request-log.filters.sandbox');
    },
  },
] as const;

/** Narrows every view on the page: by status, method, area, environment, API key and route. */
export function Filters({
  value,
  keys,
  onChange,
}: {
  value: RequestLogFilters;
  keys: ConsoleCredential[];
  onChange: (filters: RequestLogFilters) => void;
}) {
  const [route, setRoute] = useState(value.route);
  return (
    <form
      className="grid grid-cols-2 items-end gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-[repeat(5,minmax(0,1fr))_minmax(0,1.5fr)_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        onChange({ ...value, route });
      }}
    >
      <Choice
        label={t('request-log.filters.status')}
        value={value.status}
        options={STATUS_FILTERS}
        onChange={(status) => onChange({ ...value, status })}
      />
      <Choice
        label={t('request-log.filters.method')}
        value={value.method}
        options={[
          { value: '', label: t('request-log.filters.any') },
          ...METHODS.map((m) => ({ value: m, label: m })),
        ]}
        onChange={(method) => onChange({ ...value, method })}
      />
      <Choice
        label={t('request-log.filters.area')}
        value={value.category}
        options={[
          { value: '', label: t('request-log.filters.everyArea') },
          ...(Object.keys(CATEGORY_LABELS) as RequestLogCategory[]).map((category) => ({
            value: category,
            label: CATEGORY_LABELS[category],
          })),
        ]}
        onChange={(category) => onChange({ ...value, category: category as RequestLogCategory })}
      />
      <Choice
        label={t('request-log.filters.environment')}
        value={value.environment}
        options={ENVIRONMENTS}
        onChange={(environment) =>
          onChange({ ...value, environment: environment as RequestLogFilters['environment'] })
        }
      />
      <Choice
        label={t('request-log.filters.apiKey')}
        value={value.credentialId}
        options={[
          { value: '', label: t('request-log.filters.everyKey') },
          ...keys.map((key) => ({
            value: key.id,
            label: keyLabel(key),
          })),
        ]}
        onChange={(credentialId) => onChange({ ...value, credentialId })}
      />
      <label className="col-span-2 flex min-w-0 flex-col gap-1 text-xs font-medium opacity-80 md:col-span-1 xl:col-span-2 2xl:col-span-1">
        {t('request-log.filters.route')}
        <span className="flex gap-2">
          <input
            className="input input-sm w-full font-mono font-normal"
            placeholder="/v1/credits/earn"
            value={route}
            onChange={(event) => setRoute(event.target.value)}
          />
          <Button type="submit" className="btn-sm btn-soft">
            {t('request-log.filters.filter')}
          </Button>
        </span>
      </label>
      {hasRequestFilters(value) && (
        <Button
          className="btn-sm btn-ghost"
          onClick={() => {
            setRoute('');
            onChange(NO_REQUEST_FILTERS);
          }}
        >
          {t('request-log.filters.clearFilters')}
        </Button>
      )}
    </form>
  );
}
