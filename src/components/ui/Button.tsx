import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './Icon';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-solid';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-fg-inverse hover:bg-primary-hover',
  secondary: 'bg-surface text-fg border border-border-strong hover:bg-surface-hover',
  ghost: 'text-fg hover:bg-surface-hover',
  danger: 'bg-surface text-danger border border-border-strong hover:bg-surface-hover',
  'danger-solid': 'bg-danger text-fg-inverse hover:opacity-90',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-caption',
  md: 'h-11 px-4 text-body',
  lg: 'h-13 px-5 text-body-lg',
};

interface StyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

export function buttonClasses({ variant = 'primary', size = 'md', fullWidth }: StyleOptions = {}): string {
  return cn(
    'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium',
    'transition-[background-color,border-color,color,opacity,transform] duration-(--dur-fast) ease-standard',
    'active:scale-[0.98] aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:active:scale-100',
    VARIANTS[variant],
    SIZES[size],
    fullWidth && 'w-full',
  );
}

interface ContentProps {
  icon?: IconName;
  loading?: boolean;
  trailing?: ReactNode;
  children: ReactNode;
}

function ButtonContent({ icon, loading, trailing, children }: ContentProps) {
  return (
    <>
      {loading ? <Spinner /> : icon ? <Icon name={icon} /> : null}
      <span>{children}</span>
      {trailing ? <span className="tabular opacity-70">{trailing}</span> : null}
    </>
  );
}

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>,
    StyleOptions,
    ContentProps {}

/**
 * Disabled and loading buttons stay focusable (aria-disabled) so they can
 * explain themselves through aria-describedby.
 */
export function Button({
  variant,
  size,
  fullWidth,
  icon,
  loading,
  trailing,
  children,
  className,
  disabled,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps) {
  const inert = disabled || loading;
  return (
    <button
      type={type}
      aria-disabled={inert || undefined}
      aria-busy={loading || undefined}
      className={cn(buttonClasses({ variant, size, fullWidth }), className)}
      onClick={(event) => {
        if (inert) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      {...rest}
    >
      <ButtonContent icon={icon} loading={loading} trailing={trailing}>
        {children}
      </ButtonContent>
    </button>
  );
}

type LinkProps = ComponentProps<typeof Link>;

export interface ButtonLinkProps extends Omit<LinkProps, 'children'>, StyleOptions, Omit<ContentProps, 'loading'> {}

export function ButtonLink({ variant, size, fullWidth, icon, trailing, children, className, ...rest }: ButtonLinkProps) {
  return (
    <Link className={cn(buttonClasses({ variant, size, fullWidth }), className)} {...rest}>
      <ButtonContent icon={icon} trailing={trailing}>
        {children}
      </ButtonContent>
    </Link>
  );
}
