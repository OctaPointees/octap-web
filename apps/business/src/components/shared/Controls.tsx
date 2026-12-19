import { Field } from '@base-ui/react/field';
import { Switch as BaseSwitch } from '@base-ui/react/switch';
import { Tabs } from '@base-ui/react/tabs';
import { Check, Copy } from 'phosphor-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@octap/shared/components';
import { cn } from '../../utils/cn';
import { t } from '@octap/shared/i18n';

/* ---------------------------------------------------------------- Segmented */

type SegmentedProps<T extends string> = {
  value: T;
  onValueChange: (v: T) => void;
  options: { label: ReactNode; value: T }[];
  size?: 'sm' | 'md';
  /** Stretches across its column, as tall as a text box, for use among form fields. */
  fill?: boolean;
  /** Shows the choice but won't change it, such as a setting that is fixed now. */
  disabled?: boolean;
  className?: string;
};

/**
 * Pill-style tab bar (Base UI Tabs), used for filters and view switches. The indicator slides to
 * the chosen tab, except with the keyboard, where it moves at once.
 */
export function Segmented<T extends string>({
  value,
  onValueChange,
  options,
  size = 'sm',
  fill,
  disabled,
  className,
}: SegmentedProps<T>) {
  return (
    <Tabs.Root
      value={value}
      onValueChange={(v) => onValueChange(v as T)}
      className={cn('max-w-full', className)}
    >
      <Tabs.List
        className={cn(
          // Never wider than its space: on a phone, more tabs than fit scroll sideways instead of
          // pushing the page wider than the screen.
          'relative z-0 inline-flex max-w-full gap-1 overflow-x-auto rounded-field border border-base-300 bg-base-100 p-1 scrollbar-thin',
          // DaisyUI sizes a text box as ten times `--size-field`; the list takes the same height.
          { 'flex h-[calc(var(--size-field)*10)] w-full': fill },
        )}
      >
        {options.map((o) => (
          <Tabs.Tab
            key={o.value}
            value={o.value}
            disabled={disabled}
            className={cn(
              'inline-flex min-w-20 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-field px-3 font-medium whitespace-nowrap opacity-70 outline-none transition-[opacity,color] duration-(--motion-fast) select-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 data-active:font-bold data-active:text-primary-content data-active:opacity-100',
              size === 'sm' ? 'h-7 text-xs' : 'h-9 text-sm',
              // Fills the list's height, so the whole bar is as tall as a text box.
              { 'h-auto flex-1 self-stretch': fill },
              disabled && 'cursor-not-allowed hover:opacity-70 data-disabled:opacity-50',
            )}
          >
            {o.label}
          </Tabs.Tab>
        ))}
        <Tabs.Indicator className="absolute top-1/2 left-0 -z-1 h-(--active-tab-height) w-(--active-tab-width) translate-x-(--active-tab-left) -translate-y-1/2 rounded-field bg-primary transition-[translate,width,height] duration-(--motion-base) ease-move [:has(:focus-visible)>&]:transition-none" />
      </Tabs.List>
    </Tabs.Root>
  );
}

/* ------------------------------------------------------------------- Switch */

type SwitchProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: ReactNode;
  description?: ReactNode;
};

export function Switch({ checked, onCheckedChange, disabled, label, description }: SwitchProps) {
  return (
    <label
      className={cn(
        'flex items-center justify-between gap-4',
        disabled ? 'opacity-50' : 'cursor-pointer',
      )}
    >
      {(label || description) && (
        <span>
          {label && <span className="block text-sm font-medium">{label}</span>}
          {description && <span className="block text-xs opacity-60">{description}</span>}
        </span>
      )}
      <BaseSwitch.Root
        checked={checked}
        disabled={disabled}
        onCheckedChange={(c) => onCheckedChange(c)}
        className="relative flex h-6 w-11 shrink-0 rounded-full bg-base-300 p-0.5 transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 data-checked:bg-primary"
      >
        <BaseSwitch.Thumb className="size-5 rounded-full bg-base-100 shadow transition-transform duration-150 data-checked:translate-x-5" />
      </BaseSwitch.Root>
    </label>
  );
}

/* ---------------------------------------------------------------- FormField */

type FieldProps = {
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
  name?: string;
};

/**
 * Base UI Field wrapper; server-side errors are shown via `error`.
 * We deliberately don't set `invalid` on Field.Root: Base UI's Form blocks
 * submission while a field is invalid, which would prevent resubmitting
 * after the API rejects a value.
 */
export function FormField({ label, error, hint, children, className, name }: FieldProps) {
  return (
    <Field.Root name={name} className={cn('flex flex-col gap-1', className)}>
      <Field.Label className="text-sm font-medium">{label}</Field.Label>
      {children}
      {error ? (
        <Field.Error match className="text-xs text-error">
          {error}
        </Field.Error>
      ) : (
        hint && <Field.Description className="text-xs opacity-60">{hint}</Field.Description>
      )}
    </Field.Root>
  );
}

/** Input that participates in the surrounding Base UI Field (label/aria wiring). */
export function TextInput({
  className,
  invalid,
  ...props
}: React.ComponentProps<typeof Field.Control> & { invalid?: boolean }) {
  return (
    <Field.Control
      {...props}
      aria-invalid={invalid || undefined}
      className={cn('input w-full', invalid && 'input-error', className as string)}
    />
  );
}

/* ------------------------------------------------------------------ Copying */

export function CopyButton({
  value,
  label,
  size = 'xs',
}: {
  value: string;
  label?: string;
  /** `sm` for rows where the button is the main action, such as the member panel's IDs. */
  size?: 'xs' | 'sm';
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      className={cn('btn-ghost min-w-0', size === 'sm' ? 'btn-sm btn-square text-lg' : 'btn-xs')}
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
      aria-label={t('components.controls.copyValue', {
        value: label ?? 'value',
      })}
    >
      <span className="flex items-center gap-1">
        {copied ? <Check className="text-success" /> : <Copy />}
        {label}
      </span>
    </Button>
  );
}
