'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { SegmentedProgress } from '@/components/ui/SegmentedProgress';
import { StatusLabel } from '@/components/ui/StatusLabel';
import type { ConsoleView, StaffTicketView } from '@/domain/types';
import { formatTime, minutesBetween } from '@/lib/format';
import { formatElapsed } from '@/lib/staff';
import { useMe } from '@/services/react';

function Panel({ title, id, aside, children }: { title: string; id: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-lg border border-border bg-surface p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-body font-medium text-fg">
          {title}
        </h2>
        {aside}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** QueueRow: number, name and wait, priority marker. Never a category or reason. */
export function QueueRow({ ticket, now }: { ticket: StaffTicketView; now: Date | null }) {
  const waited = now ? minutesBetween(ticket.joinedAt, now) : undefined;
  return (
    <li className="flex items-center gap-4 py-3">
      <span className="tabular w-14 shrink-0 text-title font-semibold text-fg">{ticket.number}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-medium text-fg">{ticket.studentName}</span>
        <span className="tabular block text-micro text-fg-subtle">
          Joined {formatTime(ticket.joinedAt)}
          {waited !== undefined ? ` · waiting ${waited} min` : ''}
        </span>
      </span>
      {ticket.queue === 'priority' ? (
        <span className="shrink-0 text-caption font-medium text-fg">
          <span aria-hidden="true" className="text-accent">◆</span> Priority
        </span>
      ) : null}
    </li>
  );
}

export function UpNextPanel({ view, now }: { view: ConsoleView; now: Date | null }) {
  return (
    <Panel
      title="Up next"
      id="up-next"
      aside={
        <Link href="/attendant/queues" className="text-caption text-fg-muted underline underline-offset-4 hover:text-fg">
          Full queue
        </Link>
      }
    >
      {view.upNext.length === 0 ? (
        <p className="text-body text-fg-muted">No one is waiting.</p>
      ) : (
        <ol className="-my-3 divide-y divide-border">
          {view.upNext.map((ticket) => (
            <QueueRow key={ticket.id} ticket={ticket} now={now} />
          ))}
        </ol>
      )}
    </Panel>
  );
}

/** The last services ended here: who ended them, so a handover or complaint can be checked. */
export function RecentPanel({ view }: { view: ConsoleView }) {
  const me = useMe();
  const myId = me.status === 'ready' ? me.data?.id : undefined;
  return (
    <Panel title="Recent services" id="recent-services">
      {view.recent.length === 0 ? (
        <p className="text-body text-fg-muted">No services ended at this counter yet today.</p>
      ) : (
        <ol className="-my-3 divide-y divide-border">
          {view.recent.map((r) => (
            <li key={r.ticketId} className="flex items-center gap-4 py-3">
              <span className="tabular w-14 shrink-0 text-title-sm font-semibold text-fg">{r.number}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body text-fg">{r.studentName}</span>
                <span className="tabular block text-micro text-fg-subtle">
                  {r.outcome === 'served' ? 'Ended' : 'Missed'} {formatTime(r.endedAt)}
                  {r.calledAt ? ` · ${formatElapsed(Date.parse(r.endedAt) - Date.parse(r.calledAt))} at the counter` : ''}
                </span>
              </span>
              <span className="shrink-0 text-right text-micro text-fg-muted">
                {r.endedBy === 'auto' ? 'Automatically' : r.endedBy ? (r.endedBy.id === myId ? 'By you' : `By ${r.endedBy.name.split(' ')[0]}`) : ''}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

export function QueuesPanel({ view }: { view: ConsoleView }) {
  const { priorityStreak: streak, priorityStreakLimit: limit } = view;
  const owed = streak >= limit && view.waiting.general > 0;
  return (
    <Panel title="Queues" id="queues">
      <dl className="grid grid-cols-2 gap-4">
        <div>
          <dt className="text-micro text-fg-subtle">General</dt>
          <dd className="tabular mt-1 text-figure-sm font-semibold text-fg">{view.waiting.general}</dd>
        </div>
        <div>
          <dt className="text-micro text-fg-subtle">Priority</dt>
          <dd className="tabular mt-1 text-figure-sm font-semibold text-fg">{view.waiting.priority}</dd>
        </div>
      </dl>
      <SegmentedProgress
        className="mt-5"
        label="Priority calls in a row"
        total={limit}
        done={Math.min(streak, limit)}
        valueText={`${streak} of ${limit} priority calls in a row`}
      >
        <span className="text-caption text-fg-muted">
          <span className="tabular font-medium text-fg">{Math.min(streak, limit)}</span> of {limit} priority in a row
        </span>
      </SegmentedProgress>
      <p className="mt-2 text-micro text-fg-subtle">
        {owed
          ? 'Next call goes to the general queue.'
          : `After ${limit} priority calls in a row, one general student is called.`}
      </p>
    </Panel>
  );
}

const SERVICE_LABEL = {
  open: { glyph: 'live', tone: 'success', text: 'Open' },
  paused: { glyph: 'pending', tone: 'warning', text: 'Paused' },
  closed: { glyph: 'x', tone: 'neutral', text: 'Closed to new students' },
} as const;

export function ServicePanel({
  view,
  pending,
  offline,
  onChange,
}: {
  view: ConsoleView;
  pending: boolean;
  offline: boolean;
  /** `close` asks for confirmation first, in the console. */
  onChange: (change: 'pause' | 'resume' | 'close' | 'open') => void;
}) {
  const label = SERVICE_LABEL[view.serviceState];
  return (
    <Panel title="Service" id="service">
      <StatusLabel glyph={label.glyph} tone={label.tone}>
        {label.text}
      </StatusLabel>
      <p className="tabular mt-1 text-micro text-fg-subtle">
        {view.openCounters} {view.openCounters === 1 ? 'counter' : 'counters'} open
        {view.serviceState === 'closed' ? ' · students already waiting are still served' : ''}
      </p>
      {offline ? <p className="mt-2 text-micro text-fg-subtle">Available when you&apos;re back online.</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {view.serviceState === 'open' ? (
          <Button size="sm" variant="secondary" icon="pause" onClick={() => onChange('pause')} loading={pending} disabled={offline}>
            Pause queue
          </Button>
        ) : null}
        {view.serviceState === 'paused' ? (
          <Button size="sm" icon="play" onClick={() => onChange('resume')} loading={pending} disabled={offline}>
            Resume
          </Button>
        ) : null}
        {view.serviceState !== 'closed' ? (
          <Button size="sm" variant="ghost" icon="stop" onClick={() => onChange('close')} disabled={pending || offline}>
            Close queue
          </Button>
        ) : (
          <Button size="sm" variant="secondary" icon="play" onClick={() => onChange('open')} loading={pending} disabled={offline}>
            Reopen queue
          </Button>
        )}
      </div>
    </Panel>
  );
}

export function SpeakerPanel({ view, now }: { view: ConsoleView; now: Date | null }) {
  const { speaker } = view;
  const last = speaker.history[0];
  const seen = now && speaker.lastSeenAt ? now.getTime() - Date.parse(speaker.lastSeenAt) : undefined;
  const state =
    speaker.state === 'offline'
      ? { glyph: 'pending' as const, tone: 'neutral' as const, text: 'Offline' }
      : speaker.state === 'failing'
        ? { glyph: 'alert' as const, tone: 'danger' as const, text: 'Not playing' }
        : { glyph: 'live' as const, tone: 'success' as const, text: 'Online' };
  return (
    <Panel
      title="Speaker"
      id="speaker"
      aside={
        <Link href="/attendant/speaker" className="text-caption text-fg-muted underline underline-offset-4 hover:text-fg">
          Details
        </Link>
      }
    >
      <StatusLabel glyph={state.glyph} tone={state.tone}>
        {state.text}
      </StatusLabel>
      <p className="tabular mt-1 text-micro text-fg-subtle">
        {speaker.state === 'offline'
          ? `Last seen ${speaker.lastSeenAt ? formatTime(speaker.lastSeenAt) : 'unknown'}. Calls still show on students' screens.`
          : seen !== undefined
            ? `Heartbeat ${formatElapsed(seen)} ago`
            : ' '}
      </p>
      {last ? (
        <p className="mt-3 text-caption text-fg-muted">
          <span className="tabular">{formatTime(last.at)}</span> · {last.text}{' '}
          <span className={last.delivered ? 'text-fg-subtle' : 'font-medium text-danger'}>
            {last.delivered ? 'Played' : 'Not played'}
          </span>
        </p>
      ) : null}
    </Panel>
  );
}
