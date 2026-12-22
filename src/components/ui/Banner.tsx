import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './Icon';

export type BannerTone = 'info' | 'warning' | 'danger' | 'success';

const TONE: Record<BannerTone, { rule: string; icon: IconName; color: string }> = {
  info: { rule: 'border-l-info', icon: 'info', color: 'text-info' },
  warning: { rule: 'border-l-warning', icon: 'alert', color: 'text-warning' },
  danger: { rule: 'border-l-danger', icon: 'alert', color: 'text-danger' },
  success: { rule: 'border-l-success', icon: 'check', color: 'text-success' },
};

interface BannerProps {
  tone: BannerTone;
  title?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  icon?: IconName;
  className?: string;
  /** Use "alert" only for errors that need attention now. */
  role?: 'status' | 'alert';
}

export function Banner({ tone, title, children, action, icon, className, role = 'status' }: BannerProps) {
  const t = TONE[tone];
  return (
    <div
      role={role}
      className={cn(
        'flex items-start gap-3 rounded-md border border-l-[3px] border-border bg-surface-sunken px-4 py-3',
        t.rule,
        className,
      )}
    >
      <Icon name={icon ?? t.icon} size={18} className={cn('mt-0.5 shrink-0', t.color)} />
      <div className="min-w-0 flex-1 text-caption text-fg-muted">
        {title ? <p className="mb-0.5 font-medium text-fg">{title}</p> : null}
        <div>{children}</div>
      </div>
      {action ? <div className="shrink-0 self-center">{action}</div> : null}
    </div>
  );
}
