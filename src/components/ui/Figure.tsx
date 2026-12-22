'use client';

import { useState, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import type { FigurePart } from '@/lib/format';

export type FigureSize = 'sm' | 'md' | 'lg' | 'xl' | 'hero';

const SIZES: Record<FigureSize, string> = {
  sm: 'text-figure-sm',
  md: 'text-figure-md',
  lg: 'text-figure-lg',
  xl: 'text-figure-xl',
  hero: 'text-figure-hero',
};

/** Weight per size: staff-scale figures are 600, the big student figures 700. */
const WEIGHTS: Record<FigureSize, string> = {
  sm: 'font-semibold',
  md: 'font-semibold',
  lg: 'font-semibold',
  xl: 'font-bold',
  hero: 'font-bold',
};

interface FigureProps {
  parts: FigurePart[];
  /** Full text for screen readers, e.g. "10 to 15 minutes". */
  spoken: string;
  size?: FigureSize;
  label?: string;
  /** Roll digits when the value changes. */
  animate?: boolean;
  className?: string;
  style?: CSSProperties;
}

function numericValue(parts: FigurePart[]): number | undefined {
  const match = parts[0]?.value.match(/\d+/);
  return match ? Number(match[0]) : undefined;
}

/**
 * The hero type: a tabular number with small grey units, as in "6 h 12 min".
 * When the value changes, the old value rolls out and the new one in,
 * upward when the number shrinks (you're moving forward).
 */
export function Figure({ parts, spoken, size = 'lg', label, animate = false, className, style }: FigureProps) {
  const key = parts.map((p) => `${p.prefix ?? ''}${p.value}${p.unit ?? ''}`).join(' ');
  const [shown, setShown] = useState({ key, parts, previous: undefined as FigurePart[] | undefined, direction: 1 });

  if (shown.key !== key) {
    const before = numericValue(shown.parts);
    const after = numericValue(parts);
    setShown({
      key,
      parts,
      previous: animate ? shown.parts : undefined,
      direction: before !== undefined && after !== undefined && after < before ? -1 : 1,
    });
  }

  return (
    <div className={className} style={style}>
      {label ? <p className="mb-2 text-micro text-fg-subtle">{label}</p> : null}
      <p className={cn('figure relative overflow-hidden', SIZES[size], WEIGHTS[size])}>
        <span className="sr-only">{spoken}</span>
        <span aria-hidden="true" className="relative inline-block">
          {shown.previous ? (
            <span
              key={`out-${shown.key}`}
              className="figure-roll-out absolute inset-0"
              style={{ '--roll': `${shown.direction * 100}%` } as CSSProperties}
            >
              <Parts parts={shown.previous} />
            </span>
          ) : null}
          <span
            key={`in-${shown.key}`}
            className={cn('inline-block', shown.previous && 'figure-roll-in')}
            style={{ '--roll': `${shown.direction * -100}%` } as CSSProperties}
          >
            <Parts parts={shown.parts} />
          </span>
        </span>
      </p>
    </div>
  );
}

function Parts({ parts }: { parts: FigurePart[] }) {
  return parts.map((part, index) => (
    <span key={index} className={cn(index > 0 && 'ml-[0.22em]')}>
      {part.prefix ? (
        <span className="mr-[0.14em] text-[0.42em] font-medium tracking-normal text-fg-unit">{part.prefix}</span>
      ) : null}
      {part.value}
      {part.unit ? (
        <span className="ml-[0.12em] text-[0.42em] font-medium tracking-normal text-fg-unit">{part.unit}</span>
      ) : null}
    </span>
  ));
}
