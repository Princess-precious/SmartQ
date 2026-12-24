'use client';

import { useEffect, useRef, useState } from 'react';
import { useAnnounce } from '@/components/ui/Announcer';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { RULES } from '@/domain/rules';
import type { ConsoleView, Counter } from '@/domain/types';
import { isShortcut, missedState } from '@/lib/staff';
import { useNow } from '@/lib/useNow';
import { errorMessage } from '@/services/errorCopy';
import { isServiceError } from '@/services/errors';
import { useConnection, useLive, useServices } from '@/services/react';
import { QueuesPanel, RecentPanel, ServicePanel, SpeakerPanel, UpNextPanel } from './ConsolePanels';
import { NowServing, type ConsoleAction } from './NowServing';

/** Leave room for the request to reach the server inside its undo window. */
const UNDO_TOAST_MS = RULES.callNextUndoMs - 2000;

interface ConsoleProps {
  counter: Counter;
  onChangeCounter: () => void;
  onRelease: () => void;
  releasing: boolean;
}

/** T6: the serving console. Focal "Now serving" card on the left, panels on the right. */
export function Console({ counter, onChangeCounter, onRelease, releasing }: ConsoleProps) {
  const services = useServices();
  const toast = useToast();
  const announce = useAnnounce();
  const now = useNow(1000);
  const connection = useConnection();
  const offline = connection !== undefined && connection.state !== 'live';
  const live = useLive<ConsoleView>((s, l) => s.counters.watchConsole(counter.id, l));
  const [pending, setPending] = useState<ConsoleAction>();
  const [servicePending, setServicePending] = useState(false);
  const [replaying, setReplaying] = useState(false);

  async function replay(id: string) {
    setReplaying(true);
    try {
      const result = await services.devices.retryAnnouncement(id);
      announce(result.delivered ? 'Announcement played.' : "The speaker still didn't play it. Call the number out.", {
        politeness: result.delivered ? 'polite' : 'assertive',
      });
    } catch (error) {
      toast({ message: errorMessage(error) });
    } finally {
      setReplaying(false);
    }
  }

  // Read the freshest view and state from the keyboard handler without re-binding it.
  const latest = useRef({ view: live.status === 'ready' ? live.data : undefined, pending, offline, now });
  useEffect(() => {
    latest.current = { view: live.status === 'ready' ? live.data : undefined, pending, offline, now };
  });

  async function undo(previous?: string, called?: string) {
    try {
      await services.counters.undoCallNext(counter.id);
      announce(previous ? `Undone. ${previous} is back at the counter; ${called} is back in the queue.` : `Undone. ${called} is back in the queue.`);
    } catch (error) {
      toast({ message: errorMessage(error) });
    }
  }

  // Set synchronously, so a double press can't send two calls before the next render.
  const inFlight = useRef(false);

  async function run(action: ConsoleAction) {
    const { view } = latest.current;
    if (!view || inFlight.current) return;
    inFlight.current = true;
    const before = view.counter.current;
    setPending(action);
    try {
      if (action === 'next') {
        const after = await services.counters.callNext(counter.id, { completeCurrent: !!before, expectCurrent: before?.id ?? null });
        const called = after.counter.current;
        const message = called
          ? before
            ? `${before.number} ended. Now serving ${called.number} at counter ${counter.label}.`
            : `${called.number} called to counter ${counter.label}.`
          : `${before?.number} ended. No one else is waiting.`;
        announce(message);
        if (called && after.undo) {
          toast({
            message,
            durationMs: UNDO_TOAST_MS,
            action: { label: 'Undo', onClick: () => undo(after.undo?.previousNumber, called.number) },
          });
        }
        const heard = after.speaker.history[0];
        if (called && heard && !heard.delivered) {
          announce(`The speaker couldn't announce ${called.number}. Call the number out.`, { politeness: 'assertive' });
        }
      } else if (action === 'again') {
        await services.counters.callAgain(counter.id);
        announce(`${before?.number} called again.`);
      } else if (action === 'missed') {
        await services.counters.missed(counter.id, { expectCurrent: before?.id });
        announce(`${before?.number} marked missed. They can rejoin at the back of their queue.`);
      } else {
        await services.counters.served(counter.id, { expectCurrent: before?.id });
        announce(`${before?.number} ended.`);
      }
    } catch (error) {
      const message =
        isServiceError(error) && error.code === 'invalid_state'
          ? 'Another screen on this counter acted first. Nothing changed here; this is the latest.'
          : errorMessage(error);
      toast({ message });
      announce(message, { politeness: 'assertive' });
    } finally {
      inFlight.current = false;
      setPending(undefined);
    }
  }

  // The time limit ended a service on its own (Settings → automatic end): say so once.
  const lastEnded = live.status === 'ready' ? live.data.recent[0] : undefined;
  const seenEnded = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!lastEnded) return;
    const first = seenEnded.current === undefined;
    if (seenEnded.current === lastEnded.ticketId) return;
    seenEnded.current = lastEnded.ticketId;
    if (first || lastEnded.endedBy !== 'auto') return;
    const nowServing = live.status === 'ready' ? live.data.counter.current : undefined;
    const message = `${lastEnded.number} ended automatically at the time limit.${nowServing ? ` Now serving ${nowServing.number}.` : ''}`;
    toast({ message });
    announce(message);
  }, [lastEnded, live, toast, announce]);

  // N: end service and call next · A: call again · M: missed. Ignored in fields and dialogs.
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!isShortcut(event)) return;
      const key = event.key.toLowerCase();
      const { view, offline: down, now: at } = latest.current;
      if (!view || down || !['n', 'a', 'm'].includes(key)) return;
      const current = view.counter.current;
      if (key === 'a' && !current) return;
      if (key === 'm' && (!current || !at || !missedState(current, at).allowed)) return;
      if (key === 'n' && (view.serviceState === 'paused' || (!current && view.upNext.length === 0))) return;
      event.preventDefault();
      runRef.current(key === 'n' ? 'next' : key === 'a' ? 'again' : 'missed');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const [confirmClose, setConfirmClose] = useState(false);
  const SERVICE_DONE = { pause: 'Queue paused.', resume: 'Queue resumed.', close: 'Queue closed to new students.', open: 'Queue reopened.' } as const;

  async function setService(change: 'pause' | 'resume' | 'close' | 'open') {
    if (change === 'close' && !confirmClose) {
      setConfirmClose(true);
      return;
    }
    setServicePending(true);
    try {
      await services.serviceControl[change]();
      announce(SERVICE_DONE[change]);
      setConfirmClose(false);
    } catch (error) {
      toast({ message: errorMessage(error) });
    } finally {
      setServicePending(false);
    }
  }

  const waitingNow = live.status === 'ready' ? live.data.waiting.general + live.data.waiting.priority : 0;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="counter-title" tabIndex={-1} className="tabular text-title font-semibold outline-none">
          Counter {counter.label}
        </h1>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={onChangeCounter}>
            Change counter
          </Button>
          <Button size="sm" variant="ghost" onClick={onRelease} loading={releasing} disabled={offline}>
            Hand back counter
          </Button>
        </div>
      </div>

      {live.status === 'loading' ? (
        <div className="grid gap-3 lg:grid-cols-12">
          <Skeleton className="h-120 lg:col-span-7" />
          <Skeleton className="h-120 lg:col-span-5" />
        </div>
      ) : (
        <div className="grid items-start gap-3 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <NowServing
              view={live.data}
              now={now}
              pending={pending}
              offline={offline}
              onAction={run}
              onReplay={replay}
              replaying={replaying}
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            <UpNextPanel view={live.data} now={now} />
            <RecentPanel view={live.data} />
            <QueuesPanel view={live.data} />
            <ServicePanel view={live.data} pending={servicePending} offline={offline} onChange={setService} />
            <SpeakerPanel view={live.data} now={now} />
          </div>
        </div>
      )}

      <Dialog
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        dismissible={!servicePending}
        title="Close the queue?"
        description={
          waitingNow > 0
            ? `No one new can join. The ${waitingNow} ${waitingNow === 1 ? 'student' : 'students'} already waiting stay in line and are still served.`
            : 'No one new can join. You can reopen it at any time.'
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmClose(false)} disabled={servicePending}>
              Keep it open
            </Button>
            <Button variant="danger" onClick={() => setService('close')} loading={servicePending}>
              Close queue
            </Button>
          </>
        }
      />
    </div>
  );
}
