'use client';

import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './Icon';

export interface Choice<V extends string> {
  value: V;
  label: string;
  description?: ReactNode;
  /** Shown but not selectable, e.g. a counter someone else holds. */
  disabled?: boolean;
}

interface ChoiceListProps<V extends string> {
  legend: string;
  hint?: ReactNode;
  error?: string;
  name: string;
  options: Choice<V>[];
  value: V | undefined;
  onChange: (value: V) => void;
}

/** Radio choices as typographic rows, not tile cards. Native radios keep keyboard behaviour. */
export function ChoiceList<V extends string>({ legend, hint, error, name, options, value, onChange }: ChoiceListProps<V>) {
  const id = useId();
  return (
    <fieldset aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}>
      <legend className="text-caption font-medium text-fg">{legend}</legend>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-micro text-fg-subtle">
          {hint}
        </p>
      ) : null}
      <div className="mt-2 divide-y divide-border border-y border-border">
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={cn('group flex items-start gap-3 py-3.5', option.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer')}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                disabled={option.disabled}
                onChange={() => onChange(option.value)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors duration-(--dur-fast)',
                  'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus',
                  checked ? 'border-fg bg-fg text-fg-inverse' : 'border-border-strong group-hover:border-fg-subtle',
                )}
              >
                {checked ? <Icon name="check" size={14} strokeWidth={2.25} /> : null}
              </span>
              <span className="min-w-0">
                <span className={cn('block text-body', checked ? 'font-medium text-fg' : 'text-fg')}>{option.label}</span>
                {option.description ? (
                  <span className="mt-0.5 block text-micro text-fg-subtle">{option.description}</span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-2 flex items-start gap-1.5 text-micro text-danger">
          <Icon name="alert" size={14} className="mt-px shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </fieldset>
  );
}
