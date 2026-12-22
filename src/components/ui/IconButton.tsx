import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './Icon';

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> {
  icon: IconName;
  /** Required: the button has no visible text. */
  label: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'glass' | 'plain';
}

const SIZES = { sm: 'size-10', md: 'size-12', lg: 'size-14' } as const;
const ICON_SIZES = { sm: 18, md: 20, lg: 22 } as const;

/** Round icon button, as the close button in reference image 2. */
export function IconButton({ icon, label, size = 'md', tone = 'glass', className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full text-fg',
        'transition-[background-color,transform] duration-(--dur-fast) ease-standard active:scale-95',
        tone === 'glass' ? 'bg-surface-glass hover:bg-surface-hover' : 'hover:bg-surface-hover',
        SIZES[size],
        className,
      )}
      {...rest}
    >
      <Icon name={icon} size={ICON_SIZES[size]} />
    </button>
  );
}
