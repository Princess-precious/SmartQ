'use client';

import { useRef, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem<V extends string> {
  value: V;
  label: string;
  count?: number;
}

interface TabsProps<V extends string> {
  label: string;
  items: TabItem<V>[];
  value: V;
  onChange: (value: V) => void;
  /** id of the panel the tabs control. */
  panelId: string;
  className?: string;
}

/** In-page tabs: role=tablist with roving tabindex; arrows, Home and End move and select. */
export function Tabs<V extends string>({ label, items, value, onChange, panelId, className }: TabsProps<V>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKey(event: KeyboardEvent, index: number) {
    const last = items.length - 1;
    const target =
      event.key === 'ArrowRight' ? (index === last ? 0 : index + 1)
      : event.key === 'ArrowLeft' ? (index === 0 ? last : index - 1)
      : event.key === 'Home' ? 0
      : event.key === 'End' ? last
      : undefined;
    if (target === undefined) return;
    event.preventDefault();
    const item = items[target];
    if (!item) return;
    onChange(item.value);
    refs.current[target]?.focus();
  }

  return (
    <div role="tablist" aria-label={label} className={cn('flex gap-6 overflow-x-auto', className)}>
      {items.map((item, index) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="tab"
            id={`${panelId}-tab-${item.value}`}
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            onKeyDown={(e) => onKey(e, index)}
            className={cn(
              'relative h-11 shrink-0 rounded-sm text-caption font-medium whitespace-nowrap',
              selected ? 'text-fg' : 'text-fg-subtle hover:text-fg-muted',
            )}
          >
            {item.label}
            {item.count !== undefined ? <span className="tabular ml-1.5 text-fg-subtle"><span className="sr-only">, </span>{item.count}</span> : null}
            <span
              aria-hidden="true"
              className={cn(
                'absolute bottom-1 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-fg transition-opacity duration-(--dur-base)',
                selected ? 'opacity-100' : 'opacity-0',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
