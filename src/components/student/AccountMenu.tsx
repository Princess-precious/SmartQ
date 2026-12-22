'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import type { Me } from '@/domain/types';
import { cn } from '@/lib/cn';
import { isStaff } from '@/lib/roles';
import { errorMessage } from '@/services/errorCopy';
import { useServices } from '@/services/react';

const itemClasses =
  'flex h-11 w-full items-center rounded-sm px-3 text-left text-body text-fg hover:bg-surface-hover focus-visible:bg-surface-hover';

/** Initials avatar that opens who-am-I, the student's own links (not for staff) and sign out. */
export function AccountMenu({ me }: { me: Me }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const toast = useToast();
  const services = useServices();
  const [signingOut, setSigningOut] = useState(false);
  const staff = isStaff(me.role);

  useEffect(() => {
    if (!open) return;
    const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    items()[0]?.focus();
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      const list = items();
      const index = list.indexOf(document.activeElement as HTMLElement);
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        list[(index + step + list.length) % list.length]?.focus();
      } else if (event.key === 'Tab') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        className="flex size-11 items-center justify-center rounded-full"
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-avatar-bg text-caption font-semibold text-avatar-fg">
          {me.initials}
        </span>
        <span className="sr-only">Account: {me.name}</span>
      </button>
      <div
        id={menuId}
        role="menu"
        aria-label="Account"
        hidden={!open}
        className={cn(
          'absolute top-full right-0 z-(--z-dropdown) mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-md border border-border bg-surface p-1.5 shadow-overlay',
          open && 'animate-scale-in origin-top-right',
        )}
      >
        <div className="px-3 pt-2 pb-3">
          <p className="line-clamp-2 text-body font-medium break-words text-fg" title={me.name}>
            {me.name}
          </p>
          {me.matricNumber ? <p className="tabular text-micro text-fg-subtle">{me.matricNumber}</p> : null}
          {staff ? (
            <p className="text-micro text-fg-subtle">
              {me.role === 'admin' ? 'Administrator' : 'Attendant'} · {me.email}
            </p>
          ) : null}
        </div>
        <div className="border-t border-border pt-1.5">
          {staff ? null : (
            <>
              <Link role="menuitem" href="/ticket" className={itemClasses} onClick={() => setOpen(false)}>
                My ticket
              </Link>
              <Link role="menuitem" href="/priority" className={itemClasses} onClick={() => setOpen(false)}>
                Priority access
              </Link>
            </>
          )}
          <button
            role="menuitem"
            type="button"
            className={itemClasses}
            aria-busy={signingOut || undefined}
            onClick={async () => {
              setSigningOut(true);
              // Leave first, so a guarded page doesn't bounce to sign-in.
              router.replace(staff ? '/staff/sign-in' : '/');
              try {
                await services.auth.signOut();
                setOpen(false);
              } catch (error) {
                toast({ message: errorMessage(error) });
              } finally {
                setSigningOut(false);
              }
            }}
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  );
}

