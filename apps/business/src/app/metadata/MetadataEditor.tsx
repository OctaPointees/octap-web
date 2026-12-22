import { Plus, Trash } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { METADATA_LIMITS, newRow, type MetadataRow } from './metadata';

/**
 * Key and value rows for a voucher's or campaign's metadata, folded away until opened, since most
 * stores never need it. Says plainly that OctaP doesn't act on it.
 */
export function MetadataEditor({
  rows,
  onChange,
  disabled,
  error,
}: {
  rows: MetadataRow[];
  onChange: (rows: MetadataRow[]) => void;
  disabled?: boolean;
  error?: string | null;
}) {
  const filled = rows.filter((row) => row.key.trim() || row.value.trim()).length;
  const edit = (id: number, change: Partial<MetadataRow>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...change } : row)));
  return (
    <details className="group rounded-field border border-base-300" open={filled > 0 || !!error}>
      <summary className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm font-medium">
        <span>
          {t('components.metadata.title')}{' '}
          <span className="font-normal opacity-50">{t('components.metadata.optional')}</span>
        </span>
        {filled > 0 && (
          <span className="text-xs font-normal opacity-60">
            {t('components.metadata.count', { count: filled })}
          </span>
        )}
      </summary>
      <div className="flex flex-col gap-2 px-3 pb-3">
        <p className="text-xs opacity-65">{t('components.metadata.hint')}</p>
        {rows.map((row) => (
          <div key={row.id} className="flex items-start gap-2">
            <input
              className="input input-sm w-2/5"
              value={row.key}
              placeholder={t('components.metadata.keyPlaceholder')}
              aria-label={t('components.metadata.key')}
              maxLength={METADATA_LIMITS.keyLength}
              autoComplete="off"
              spellCheck={false}
              disabled={disabled}
              onChange={(event) => edit(row.id, { key: event.target.value })}
            />
            <input
              className="input input-sm flex-1"
              value={row.value}
              placeholder={t('components.metadata.valuePlaceholder')}
              aria-label={t('components.metadata.value')}
              maxLength={METADATA_LIMITS.valueLength}
              autoComplete="off"
              disabled={disabled}
              onChange={(event) => edit(row.id, { value: event.target.value })}
            />
            <Button
              className="btn-ghost btn-square btn-sm"
              aria-label={t('components.metadata.remove', { key: row.key || '…' })}
              disabled={disabled}
              onClick={() => onChange(rows.filter((other) => other.id !== row.id))}
            >
              <Trash size={16} aria-hidden />
            </Button>
          </div>
        ))}
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        <div>
          <Button
            className="btn-ghost btn-sm"
            disabled={disabled || rows.length >= METADATA_LIMITS.keys}
            onClick={() => onChange([...rows, newRow()])}
          >
            <span className="flex items-center gap-1">
              <Plus size={14} aria-hidden />
              {t('components.metadata.add')}
            </span>
          </Button>
        </div>
      </div>
    </details>
  );
}

/** The saved labels, read-only, on a voucher's or campaign's page. Nothing when there are none. */
export function MetadataList({ rows }: { rows: MetadataRow[] }) {
  if (!rows.length) return null;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm opacity-70">{t('components.metadata.title')}</span>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {rows.map((row) => (
          <div key={row.id} className="contents">
            <dt className="font-mono text-xs leading-6 opacity-70">{row.key}</dt>
            <dd className="break-words">{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs opacity-55">{t('components.metadata.hint')}</p>
    </div>
  );
}
