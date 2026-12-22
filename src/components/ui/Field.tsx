'use client';

import {
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './Icon';
import { IconButton } from './IconButton';

interface ControlProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

interface FieldProps {
  label: string;
  hint?: ReactNode;
  /** What went wrong and how to fix it. */
  error?: string;
  /** Extra text after the label, e.g. "Optional". */
  aside?: ReactNode;
  className?: string;
  children: (control: ControlProps) => ReactNode;
}

/** Label → control → hint or error. Wires ids and ARIA for the control. */
export function Field({ label, hint, error, aside, className, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cn('grid gap-2', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-caption font-medium text-fg">
          {label}
        </label>
        {aside ? <span className="text-micro text-fg-subtle">{aside}</span> : null}
      </div>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-micro text-danger animate-fade-in">
          <Icon name="alert" size={14} className="mt-px shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-micro text-fg-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const controlClasses = cn(
  'w-full rounded-md border border-border-strong bg-surface-sunken px-4 text-input text-fg',
  'placeholder:text-fg-subtle hover:border-fg-subtle focus-visible:border-fg',
  'aria-invalid:border-danger transition-colors duration-(--dur-fast) ease-standard',
  'disabled:cursor-not-allowed disabled:opacity-50',
);

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> &
  Pick<FieldProps, 'label' | 'hint' | 'error' | 'aside'> & { fieldClassName?: string };

export function TextInput({ label, hint, error, aside, fieldClassName, className, ...input }: InputProps) {
  return (
    <Field label={label} hint={hint} error={error} aside={aside} className={fieldClassName}>
      {(control) => <input {...control} {...input} className={cn(controlClasses, 'h-12', className)} />}
    </Field>
  );
}

export function PasswordInput({ label, hint, error, aside, fieldClassName, className, ...input }: Omit<InputProps, 'type'>) {
  const [visible, setVisible] = useState(false);
  return (
    <Field label={label} hint={hint} error={error} aside={aside} className={fieldClassName}>
      {(control) => (
        <div className="relative">
          <input
            {...control}
            {...input}
            type={visible ? 'text' : 'password'}
            className={cn(controlClasses, 'h-12 pr-14', className)}
          />
          <IconButton
            icon={visible ? 'eye-off' : 'eye'}
            label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            size="sm"
            tone="plain"
            onClick={() => setVisible((v) => !v)}
            className="absolute top-1 right-1"
          />
        </div>
      )}
    </Field>
  );
}

type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> &
  Pick<FieldProps, 'label' | 'hint' | 'error' | 'aside'> & { fieldClassName?: string };

/** Grows with its content up to ~8 lines; shows a count near the limit. */
export function Textarea({ label, hint, error, aside, fieldClassName, className, maxLength, value, ...rest }: TextareaProps) {
  const length = typeof value === 'string' ? value.length : 0;
  const showCount = maxLength !== undefined && length >= maxLength * 0.8;
  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      className={fieldClassName}
      aside={
        showCount ? (
          <span className="tabular" aria-live="polite">
            {length} of {maxLength}
          </span>
        ) : (
          aside
        )
      }
    >
      {(control) => (
        <textarea
          {...control}
          {...rest}
          value={value}
          maxLength={maxLength}
          className={cn(
            controlClasses,
            'min-h-28 max-h-[13.5rem] resize-none py-3 [field-sizing:content]',
            className,
          )}
        />
      )}
    </Field>
  );
}
