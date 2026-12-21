import type { ComponentProps, ReactNode } from 'react';
import { Field } from '@base-ui/react/field';
import { cn } from '../utils';

type FieldProps = {
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  /** Beside the label, on its right and outside it, such as a character count. */
  aside?: ReactNode;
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
export function FormField({ label, error, hint, aside, children, className, name }: FieldProps) {
  const labelNode = <Field.Label className="text-sm font-medium">{label}</Field.Label>;
  return (
    <Field.Root name={name} className={cn('flex flex-col gap-1', className)}>
      {aside == null ? (
        labelNode
      ) : (
        <div className="flex items-baseline justify-between gap-2">
          {labelNode}
          {aside}
        </div>
      )}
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

type ControlProps = ComponentProps<typeof Field.Control> & { invalid?: boolean };

/** Input that participates in the surrounding Base UI Field (label/aria wiring). */
export function TextInput({ className, invalid, ...props }: ControlProps) {
  return (
    <Field.Control
      {...props}
      aria-invalid={invalid || undefined}
      className={cn('input w-full', invalid && 'input-error', className as string)}
    />
  );
}

/** A multi-line TextInput: the same label/aria wiring, as a textarea. */
export function TextArea({ className, invalid, rows, ...props }: ControlProps & { rows?: number }) {
  return (
    <Field.Control
      {...props}
      render={<textarea rows={rows} />}
      aria-invalid={invalid || undefined}
      className={cn('textarea w-full', invalid && 'textarea-error', className as string)}
    />
  );
}
