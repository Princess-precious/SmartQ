'use client';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { ControlBar } from '@/components/ui/ControlBar';
import { Figure } from '@/components/ui/Figure';
import { StatusLabel } from '@/components/ui/StatusLabel';
import type { ConsoleView, StaffTicketView } from '@/domain/types';
import { formatTime } from '@/lib/format';
import { formatElapsed, missedState, speakElapsed } from '@/lib/staff';

export type ConsoleAction = 'next' | 'again' | 'missed' | 'served';

interface NowServingProps {
  view: ConsoleView;
  now: Date | null;
  pending?: ConsoleAction;
  /** Actions can't reach the server (offline or reconnecting). */
  offline: boolean;
  onAction: (action: ConsoleAction) => void;
  /** Replay an announcement the speaker failed to play. */
  onReplay: (announcementId: string) => void;
  replaying?: boolean;
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-xs border border-border-strong px-1 font-sans text-micro text-fg-muted">
      {children}
    </kbd>
  );
}

function QueueMarker({ ticket }: { ticket: StaffTicketView }) {
  return ticket.queue === 'priority' ? (
    <span className="inline-flex items-center gap-1.5 text-caption font-medium text-fg">
      <span aria-hidden="true" className="text-accent">◆</span> Priority
    </span>
  ) : (
    <span className="text-caption text-fg-muted">General</span>
  );
}

function CalledMeta({ ticket, now }: { ticket: StaffTicketView; now: Date | null }) {
  const since = now && ticket.firstCalledAt ? now.getTime() - Date.parse(ticket.firstCalledAt) : undefined;
  return (
    <p className="tabular text-caption text-fg-muted">
      Called {ticket.firstCalledAt ? formatTime(ticket.firstCalledAt) : ''}
      {since !== undefined ? (
        <>
          {' · '}
          <span aria-hidden="true">{formatElapsed(since)} ago</span>
          <span className="sr-only">{speakElapsed(since)} ago</span>
        </>
      ) : null}
      {ticket.callCount > 1 && ticket.lastCalledAt ? ` · called again ${formatTime(ticket.lastCalledAt)}` : ''}
    </p>
  );
}

/** The focal paper card: who is at the counter now, and the three calling actions. */
export function NowServing({ view, now, pending, offline, onAction, onReplay, replaying }: NowServingProps) {
  const current = view.counter.current;
  const next = view.upNext[0];
  const paused = view.serviceState === 'paused';
  const waitingTotal = view.waiting.general + view.waiting.priority;
  const lastAnnouncement = view.speaker.history[0];
  const undelivered =
    current && lastAnnouncement && !lastAnnouncement.delivered && lastAnnouncement.text.includes(current.number)
      ? lastAnnouncement
      : undefined;

  const missed = current && now ? missedState(current, now) : undefined;
  const missedReason =
    !current
      ? 'No one is called.'
      : missed && !missed.allowed && Number.isFinite(missed.waitMs)
        ? `Available in ${formatElapsed(missed.waitMs)}, or after calling again.`
        : undefined;

  const primaryLabel = current
    ? next && !paused
      ? `End service, call ${next.number}`
      : 'End service'
    : next
      ? `Call next ${next.number}`
      : 'Call next';
  const primaryBlocked = offline
    ? 'You are offline. Actions resume when the connection is back.'
    : paused
      ? 'The queue is paused. Resume it to call.'
      : !current && !next
        ? 'No one is waiting.'
        : undefined;

  return (
    <section
      data-surface="paper"
      aria-labelledby="now-serving"
      className="flex flex-col rounded-lg bg-surface p-5 text-fg sm:p-7"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="now-serving" className="text-title-sm font-medium">
          Now serving
        </h2>
        {current ? (
          <StatusLabel glyph={current.callCount > 1 ? 'alert' : 'live'} tone={current.callCount > 1 ? 'warning' : 'accent'}>
            Called {current.callCount}×
          </StatusLabel>
        ) : (
          <StatusLabel glyph="pending">No one called</StatusLabel>
        )}
      </div>

      <div className="mt-6 min-h-52 sm:mt-8">
        {current ? (
          <div key={current.id} className="animate-enter-up">
            <Figure size="xl" parts={[{ value: current.number }]} spoken={`Number ${current.number}`} />
            <p className="mt-4 line-clamp-2 text-title font-semibold break-words">{current.studentName}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <QueueMarker ticket={current} />
              <CalledMeta ticket={current} now={now} />
            </div>
            {view.autoEndAt ? (
              <p className="tabular mt-2 text-micro text-fg-subtle">
                Ends automatically at {formatTime(view.autoEndAt)}
                {now ? ` (in ${formatElapsed(Math.max(0, Date.parse(view.autoEndAt) - now.getTime()))})` : ''} if you don&apos;t end it
              </p>
            ) : null}
          </div>
        ) : (
          <div>
            <p className="text-title-lg font-semibold text-fg-subtle">
              {waitingTotal === 0 ? 'Queue is empty' : paused ? 'Queue paused' : 'Ready to call'}
            </p>
            <p className="mt-3 text-body-lg text-fg-muted">
              {waitingTotal === 0
                ? 'No one is waiting in either queue.'
                : next
                  ? (
                      <>
                        Next is <span className="tabular font-medium text-fg">{next.number}</span>, {next.studentName}.
                      </>
                    )
                  : null}
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-3">
        {paused ? (
          <Banner tone="warning">The queue is paused. Students keep their place; no one is called until you resume.</Banner>
        ) : null}
        {view.serviceState === 'closed' && waitingTotal > 0 ? (
          <Banner tone="info">
            The queue is closed to new students. {waitingTotal} {waitingTotal === 1 ? 'is' : 'are'} still waiting to be served.
          </Banner>
        ) : null}
        {undelivered ? (
          <Banner
            tone="danger"
            role="alert"
            action={
              <Button size="sm" variant="secondary" loading={replaying} disabled={offline} onClick={() => onReplay(undelivered.id)}>
                Replay
              </Button>
            }
          >
            The speaker couldn&apos;t announce {current?.number}. Call the number out; it is on the student&apos;s screen.
          </Banner>
        ) : null}
      </div>

      <div className="mt-6 pb-1">
        <ControlBar
          label="Calling"
          start={{
            icon: 'refresh',
            label: 'Again',
            onClick: () => onAction('again'),
            disabled: !current || offline,
            disabledReason: offline ? primaryBlocked : 'No one is called.',
            loading: pending === 'again',
          }}
          primary={{
            icon: current ? 'check' : 'arrow-right',
            label: primaryLabel,
            onClick: () => onAction('next'),
            disabled: !!primaryBlocked,
            disabledReason: primaryBlocked,
            loading: pending === 'next',
          }}
          end={{
            icon: 'x',
            label: 'Missed',
            onClick: () => onAction('missed'),
            disabled: !!missedReason || offline,
            disabledReason: offline ? primaryBlocked : missedReason,
            loading: pending === 'missed',
          }}
        />
        <p className="tabular mt-3 text-center text-caption font-medium" aria-hidden="true">
          {primaryLabel}
        </p>
        <p className="mt-1 text-center text-micro text-fg-subtle">
          {primaryBlocked ?? (missedReason && current ? `Missed: ${missedReason}` : null) ?? ' '}
        </p>
        <div className="mt-4 hidden flex-wrap items-center justify-center gap-x-4 gap-y-1 text-micro text-fg-subtle md:flex">
          <span><Kbd>N</Kbd> {current ? 'end service, next' : 'call next'}</span>
          <span><Kbd>A</Kbd> call again</span>
          <span><Kbd>M</Kbd> missed</span>
        </div>
        {current && (next || paused) ? (
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={() => onAction('served')}
              disabled={offline || pending !== undefined}
              className="rounded-sm text-caption text-fg-muted underline underline-offset-4 hover:text-fg disabled:opacity-40"
            >
              End service without calling next
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
