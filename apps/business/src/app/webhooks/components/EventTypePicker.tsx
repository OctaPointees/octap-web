import { useId } from 'react';
import { cn } from '@/utils/cn';
import { SUBSCRIBABLE_EVENT_TYPES, type EventChoice } from '../domain/webhooks';
import { t } from '@octap/shared/i18n';

/** The picker's groups, by the first part of an event's type. */
const GROUPS: { label: string; prefixes: string[] }[] = [
  {
    get label() {
      return t('webhooks.eventTypePicker.points');
    },

    prefixes: ['credits'],
  },
  {
    get label() {
      return t('webhooks.eventTypePicker.vouchers');
    },

    prefixes: ['voucher'],
  },
  {
    get label() {
      return t('webhooks.eventTypePicker.members');
    },

    prefixes: ['member', 'membership'],
  },
  {
    get label() {
      return t('webhooks.eventTypePicker.programAndBudget');
    },

    prefixes: ['program', 'budget'],
  },
  {
    get label() {
      return t('webhooks.eventTypePicker.license');
    },

    prefixes: ['license'],
  },
];

const groupOf = (type: string) =>
  GROUPS.find((group) => group.prefixes.includes(type.split('.')[0]))?.label ??
  t('webhooks.eventTypePicker.other');

/** The groups in order, each with its events; a type no group names falls under "Other". */
const grouped = () =>
  [...GROUPS.map((group) => group.label), t('webhooks.eventTypePicker.other')]
    .map((label) => ({
      label,
      events: SUBSCRIBABLE_EVENT_TYPES.filter(({ type }) => groupOf(type) === label),
    }))
    .filter((group) => group.events.length > 0);

/**
 * Every event, or only some, grouped as the guide lists them. A test event always goes through, so
 * it isn't offered.
 */
export function EventTypePicker({
  value,
  onChange,
  error,
}: {
  value: EventChoice;
  onChange: (value: EventChoice) => void;
  error?: string;
}) {
  const name = useId();
  const toggle = (type: string, on: boolean) => {
    const chosen = new Set(value.chosen);
    if (on) chosen.add(type);
    else chosen.delete(type);
    onChange({ all: false, chosen });
  };

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{t('webhooks.eventTypePicker.events')}</legend>
      <label className="flex cursor-pointer items-start gap-2 text-sm">
        <input
          type="radio"
          name={name}
          className="radio radio-primary radio-sm mt-0.5"
          checked={value.all}
          onChange={() => onChange({ ...value, all: true })}
        />
        <span>
          {t('webhooks.eventTypePicker.everyEvent')}
          <span className="block text-xs opacity-65">
            {t('webhooks.eventTypePicker.includingOnesOctapAddsLater')}
          </span>
        </span>
      </label>
      <label className="flex cursor-pointer items-start gap-2 text-sm">
        <input
          type="radio"
          name={name}
          className="radio radio-primary radio-sm mt-0.5"
          checked={!value.all}
          onChange={() => onChange({ ...value, all: false })}
        />
        {t('webhooks.eventTypePicker.onlyTheEventsIChoose')}
      </label>
      {!value.all && (
        <div
          className={cn(
            'ml-6 flex max-h-64 flex-col gap-3 overflow-y-auto rounded-field border p-3',
            error ? 'border-error' : 'border-base-300',
          )}
        >
          {grouped().map((group) => (
            <div key={group.label} className="flex flex-col gap-1">
              <span className="text-xs font-semibold opacity-70">{group.label}</span>
              {group.events.map(({ type, meaning }) => (
                <label key={type} className="flex cursor-pointer items-start gap-2" title={meaning}>
                  <input
                    type="checkbox"
                    className="checkbox checkbox-primary checkbox-xs mt-0.5"
                    checked={value.chosen.has(type)}
                    onChange={(event) => toggle(type, event.target.checked)}
                  />
                  <span className="min-w-0">
                    <code className="font-mono text-xs">{type}</code>
                    <span className="block text-xs opacity-60">{meaning}</span>
                  </span>
                </label>
              ))}
            </div>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="ml-6 text-sm text-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}
