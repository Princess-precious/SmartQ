'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { Tabs } from '@/components/ui/Tabs';
import type { QueueListKind, QueuePage, StaffTicketView } from '@/domain/types';
import { formatTime, minutesBetween } from '@/lib/format';
import { useFlip } from '@/lib/useFlip';
import { useNow } from '@/lib/useNow';
import { useServices } from '@/services/react';
import { AttendantFrame } from './AttendantFrame';

const PAGE = 50;

const KINDS: { value: QueueListKind; label: string }[] = [
  { value: 'order', label: 'Calling order' },
  { value: 'general', label: 'General' },
  { value: 'priority', label: 'Priority' },
];

const EMPTY: Record<QueueListKind, string> = {
  order: 'No one is waiting in either queue.',
  general: 'No one is waiting in the general queue.',
  priority: 'No one is waiting in the priority queue.',
};

function usePage(kind: QueueListKind, offset: number, limit: number): QueuePage | undefined {
  const services = useServices();
  const key = `${kind}:${offset}:${limit}`;
  const [state, setState] = useState<{ key: string; page: QueuePage }>();
  useEffect(
    () => services.staffQueue.watchPage({ kind, offset, limit }, (page) => setState({ key, page })),
    [services, kind, offset, limit, key],
  );
  // While a new page loads, keep showing the old one of the same list, so the pager (and focus) stay put.
  // A different list shows nothing until it answers, rather than the previous tab's rows.
  return state && state.page.kind === kind ? state.page : undefined;
}

function Row({ ticket, position, now }: { ticket: StaffTicketView; position: number; now: Date | null }) {
  const waited = now ? minutesBetween(ticket.joinedAt, now) : undefined;
  return (
    <li data-flip-id={ticket.id} className="flex items-center gap-4 bg-surface px-5 py-3 md:px-6">
      <span className="tabular w-8 shrink-0 text-right text-caption text-fg-subtle">{position}</span>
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
      ) : (
        <span className="hidden shrink-0 text-caption text-fg-subtle sm:inline">General</span>
      )}
    </li>
  );
}

function Queues() {
  const [kind, setKind] = useState<QueueListKind>('order');
  const [offset, setOffset] = useState(0);
  const now = useNow(30_000);
  const page = usePage(kind, offset, PAGE);
  const counts = {
    order: usePage('order', 0, 0)?.total,
    general: usePage('general', 0, 0)?.total,
    priority: usePage('priority', 0, 0)?.total,
  };
  const list = useRef<HTMLOListElement>(null);
  useFlip(list, page ? `${page.kind}:${page.offset}:${page.items.map((t) => t.id).join(',')}` : '');

  // The server clamps an offset past the end (the list shrank as students were called).
  const shownOffset = page?.offset ?? offset;

  function choose(next: QueueListKind) {
    setKind(next);
    setOffset(0);
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="text-title font-semibold">Queues</h1>
          <p className="mt-1 text-caption text-fg-muted">
            Read-only. Students are called from the console, in calling order, so the 2:1 rule holds.
          </p>
        </div>
      </div>
      <Tabs
        label="Queue"
        panelId="queue-panel"
        value={kind}
        onChange={choose}
        items={KINDS.map((k) => ({ ...k, count: counts[k.value] }))}
        className="border-b border-border"
      />
      <section
        id="queue-panel"
        role="tabpanel"
        aria-labelledby={`queue-panel-tab-${kind}`}
        className="overflow-hidden rounded-lg border border-border bg-surface"
      >
        {!page ? (
          <div className="grid gap-2 p-5">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : page.total === 0 ? (
          <EmptyState title={EMPTY[kind]} className="py-12">
            New students appear here as they join.
          </EmptyState>
        ) : (
          <>
            <ol ref={list} className="relative divide-y divide-border" aria-label={`${KINDS.find((k) => k.value === kind)?.label}, ${page.total} waiting`}>
              {page.items.map((ticket, i) => (
                <Row key={ticket.id} ticket={ticket} position={page.offset + i + 1} now={now} />
              ))}
            </ol>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 md:px-6">
              <p className="tabular text-caption text-fg-muted" aria-live="polite">
                Showing {page.offset + 1}–{page.offset + page.items.length} of {page.total}
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={shownOffset === 0} onClick={() => setOffset(Math.max(0, shownOffset - PAGE))}>
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page.offset + page.items.length >= page.total}
                  onClick={() => setOffset(shownOffset + PAGE)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export function QueuesScreen() {
  return (
    <AttendantFrame>
      <Queues />
    </AttendantFrame>
  );
}
