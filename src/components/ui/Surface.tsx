import type { ElementType, HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type SurfaceTone = 'raised' | 'paper' | 'glass';

const TONES: Record<SurfaceTone, string> = {
  raised: 'bg-surface border border-border',
  paper: 'bg-surface',
  glass: 'bg-surface-glass border border-border-strong',
};

const PADDING = {
  none: '',
  sm: 'p-4',
  md: 'p-5 md:p-6',
  lg: 'p-5 sm:p-7',
} as const;

const RADIUS = { lg: 'rounded-lg', xl: 'rounded-xl' } as const;

interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  tone?: SurfaceTone;
  pad?: keyof typeof PADDING;
  radius?: keyof typeof RADIUS;
  as?: ElementType;
  children: ReactNode;
}

/**
 * The only way to make a panel. `paper` switches the token context to light,
 * so everything inside re-maps automatically. Never nest one Surface in another.
 */
export function Surface({ tone = 'raised', pad = 'md', radius = 'lg', as: As = 'div', className, children, ...rest }: SurfaceProps) {
  return (
    <As
      data-surface={tone === 'paper' ? 'paper' : undefined}
      className={cn(TONES[tone], PADDING[pad], RADIUS[radius], className)}
      {...rest}
    >
      {children}
    </As>
  );
}
