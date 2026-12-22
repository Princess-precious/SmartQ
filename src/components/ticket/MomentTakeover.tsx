'use client';

import { useEffect, useRef, useState } from 'react';
import { useAnnounce } from '@/components/ui/Announcer';
import { Button } from '@/components/ui/Button';
import { Figure } from '@/components/ui/Figure';
import type { Ticket } from '@/domain/types';
import { counterName } from '@/lib/format';
import { chime, useTitleFlash, useWakeLock, vibrate } from './alerts';

const CALL_PATTERN = [400, 150, 400, 150, 800];

/**
 * "It's your turn": the one place the ember gradient is used. Full screen,
 * the ticket number at hero size, the counter in words. Each new call
 * (including "called again") vibrates, chimes and announces once.
 */
export function MomentTakeover({ ticket, alertsOn }: { ticket: Ticket; alertsOn: boolean }) {
  const announce = useAnnounce();
  const [silencedCall, setSilencedCall] = useState(0);
  const silenced = silencedCall === ticket.callCount;
  const heading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  // A real modal: the page behind is inert and focus can't leave.
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);
  const again = ticket.callCount > 1;
  const counter = counterName(ticket.counterLabel);

  useWakeLock(true);
  useTitleFlash(silenced ? undefined : `Your turn · ${counter}`);

  useEffect(() => {
    heading.current?.focus();
    announce(
      `${again ? 'Called again. ' : ''}It's your turn. Ticket ${ticket.number}. Go to ${counter} now.`,
      { politeness: 'assertive' },
    );
    if (alertsOn) {
      vibrate(CALL_PATTERN);
      chime();
    }
    // Re-run per call, not per render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket.callCount]);

  return (
    <dialog
      ref={dialog}
      data-surface="moment"
      role="alertdialog"
      aria-labelledby="moment-title"
      // Being called can't be dismissed with Escape; it ends when you're served.
      onCancel={(event) => event.preventDefault()}
      className="moment-in fixed inset-0 m-0 flex h-dvh max-h-none w-full max-w-none flex-col overflow-y-auto border-0 bg-(image:--gradient-moment) p-0 text-fg backdrop:bg-transparent"
    >
      <div className="mx-auto flex w-full max-w-(--student-column) flex-1 flex-col px-5 pt-[max(env(safe-area-inset-top),1.5rem)] pb-safe">
        <p className="text-caption font-semibold tracking-[0.08em] uppercase">
          {again ? 'Called again · last call' : 'Now serving'}
        </p>
        <div className="flex flex-1 flex-col justify-center gap-6 py-8">
          <h1 id="moment-title" ref={heading} tabIndex={-1} className="text-title-lg font-bold outline-none">
            It&apos;s your turn.
          </h1>
          <Figure size="hero" label="Ticket" parts={[{ value: ticket.number }]} spoken={`Ticket ${ticket.number}`} />
          <p className="text-title font-semibold">Go to {counter} now.</p>
          {again ? (
            <p className="max-w-[34ch] text-body-lg">
              If you can&apos;t get there soon, the attendant may mark you missed. You could then rejoin at the back.
            </p>
          ) : (
            <p className="max-w-[34ch] text-body-lg">Show this screen to the attendant.</p>
          )}
        </div>
        <div className="pb-4">
          {silenced ? (
            <p className="text-center text-caption font-medium">Alert stopped. This screen stays until you&apos;re served.</p>
          ) : (
            <Button
              size="lg"
              fullWidth
              icon="stop"
              onClick={() => {
                setSilencedCall(ticket.callCount);
                if ('vibrate' in navigator) navigator.vibrate(0);
              }}
            >
              Stop alert
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}
