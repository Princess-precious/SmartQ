import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './Icon';

export type StatusTone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent' | 'info';
export type StatusGlyph = 'check' | 'pending' | 'alert' | 'x' | 'blocked' | 'live' | 'dot';

const TONE_COLOR: Record<StatusTone, string> = {
  neutral: 'text-fg-subtle',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  accent: 'text-accent',
  info: 'text-info',
};

function Glyph({ glyph }: { glyph: StatusGlyph }) {
  switch (glyph) {
    case 'check':
      return <Icon name="check" size={16} />;
    case 'alert':
      return <Icon name="alert" size={16} />;
    case 'x':
      return <Icon name="x" size={16} />;
    case 'blocked':
      return <Icon name="ban" size={16} />;
    case 'pending':
      return <span className="block size-2.5 rounded-full border-[1.5px] border-current" />;
    case 'live':
    case 'dot':
      return <span className="block size-2 rounded-full bg-current" />;
  }
}

interface StatusLabelProps {
  glyph: StatusGlyph;
  tone?: StatusTone;
  children: ReactNode;
  size?: 'caption' | 'title-sm';
  className?: string;
}

/** Status is glyph + word, never colour alone and never a pill. */
export function StatusLabel({ glyph, tone = 'neutral', children, size = 'caption', className }: StatusLabelProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2',
        size === 'caption' ? 'text-caption font-medium' : 'text-title-sm font-medium',
        className,
      )}
    >
      <span className={cn('inline-flex size-4 shrink-0 items-center justify-center', TONE_COLOR[tone])} aria-hidden="true">
        <Glyph glyph={glyph} />
      </span>
      <span className="text-fg">{children}</span>
    </span>
  );
}
