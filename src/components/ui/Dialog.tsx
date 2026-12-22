'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { IconButton } from './IconButton';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** The consequence, stated plainly. */
  description?: ReactNode;
  children?: ReactNode;
  /** Buttons in reading order: cancel first, confirm last. */
  actions?: ReactNode;
  /**
   * `sheet` slides up from the bottom of the student column; `center` is a confirm dialog;
   * `side` is a bottom sheet on phones and a right-hand drawer, 480 wide, from md (staff).
   */
  variant?: 'center' | 'sheet' | 'side';
  /** Prevent closing while an action is pending. */
  dismissible?: boolean;
}

/**
 * Native <dialog>: focus is trapped, Esc closes, the page behind is inert,
 * and focus returns to the trigger on close.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  actions,
  variant = 'center',
  dismissible = true,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.matches(':modal')) {
      // Next keeps hidden routes mounted; a dialog opened while hidden can be left
      // open but not modal. Reopen it properly.
      if (dialog.open) dialog.close();
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      data-surface={variant === 'center' ? 'paper' : undefined}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={(event) => {
        if (dismissible && event.target === event.currentTarget) onClose();
      }}
      className={cn(
        'sq-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto bg-surface text-fg shadow-overlay',
        variant === 'center' && 'max-w-110 rounded-lg',
        variant === 'sheet' && 'sq-sheet mb-0 max-w-(--student-column) rounded-t-xl',
        variant === 'side' &&
          'sq-sheet sq-side mb-0 max-w-(--student-column) rounded-t-xl md:mt-0 md:mr-0 md:h-dvh md:max-h-dvh md:max-w-120 md:rounded-none md:rounded-l-xl',
      )}
    >
      <div className={cn('p-6', variant !== 'center' && 'pb-safe')}>
        {variant !== 'center' ? (
          <span
            aria-hidden="true"
            className={cn('mx-auto -mt-2 mb-4 block h-1 w-10 rounded-full bg-border-strong', variant === 'side' && 'md:hidden')}
          />
        ) : null}
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-title-sm font-medium">
            {title}
          </h2>
          {dismissible ? (
            <IconButton icon="x" label="Close" size="sm" tone="plain" onClick={onClose} className="-mt-2 -mr-2" />
          ) : null}
        </div>
        {description ? (
          <div id={descriptionId} className="mt-2 text-body text-fg-muted">
            {description}
          </div>
        ) : null}
        {children ? <div className="mt-5">{children}</div> : null}
        {actions ? (
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{actions}</div>
        ) : null}
      </div>
    </dialog>
  );
}
