'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createId } from '@/lib/id';
import { Icon } from './Icon';

interface ToastInput {
  message: string;
  action?: { label: string; onClick: () => void };
  /** A hard deadline (e.g. an undo window): the toast closes on time, even when hovered. */
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: string;
}

const MAX_TOASTS = 3;
const DURATION_MS = 5000;
const DURATION_WITH_ACTION_MS = 8000;

const ToastContext = createContext<(toast: ToastInput) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

function ToastView({ toast, onDone }: { toast: ToastItem; onDone: (id: string) => void }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(toast.durationMs ?? (toast.action ? DURATION_WITH_ACTION_MS : DURATION_MS));
  const hardDeadline = toast.durationMs !== undefined;

  useEffect(() => {
    if (paused && !hardDeadline) return;
    const started = Date.now();
    const timer = setTimeout(() => onDone(toast.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [paused, hardDeadline, toast.id, onDone]);

  return (
    <li
      className="pointer-events-auto flex w-full items-center gap-3 rounded-md border border-border bg-surface px-4 py-3 shadow-toast animate-enter-up"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <p className="min-w-0 flex-1 text-caption text-fg">{toast.message}</p>
      {toast.action ? (
        <button
          type="button"
          className="shrink-0 rounded-sm px-2 py-1 text-caption font-semibold text-fg underline-offset-4 hover:underline"
          onClick={() => {
            toast.action?.onClick();
            onDone(toast.id);
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      <button
        type="button"
        aria-label="Dismiss"
        className="-mr-1 shrink-0 rounded-sm p-1 text-fg-subtle hover:text-fg"
        onClick={() => onDone(toast.id)}
      >
        <Icon name="x" size={16} />
      </button>
    </li>
  );
}

/** Toasts slide up from the bottom; announced politely; Undo where it makes sense. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const dismiss = useCallback((id: string) => setToasts((all) => all.filter((t) => t.id !== id)), []);
  const show = useCallback(
    (toast: ToastInput) => setToasts((all) => [...all, { ...toast, id: createId('toast') }].slice(-MAX_TOASTS)),
    [],
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      <ol
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-(--z-toast) mx-auto flex w-full max-w-(--student-column) flex-col gap-2 px-4 pb-safe md:right-6 md:left-auto md:mx-0"
      >
        {toasts.map((toast) => (
          <ToastView key={toast.id} toast={toast} onDone={dismiss} />
        ))}
      </ol>
    </ToastContext.Provider>
  );
}
