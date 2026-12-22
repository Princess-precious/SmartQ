'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { StatusPage } from '@/components/student/templates';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { CheckBadge } from '@/components/ui/CheckBadge';
import { Figure } from '@/components/ui/Figure';
import { Timeline, type TimelineItem } from '@/components/ui/Timeline';
import type { Ticket } from '@/domain/types';
import { counterName, formatTime, minutesBetween } from '@/lib/format';
import { errorMessage } from '@/services/errorCopy';
import { useServices } from '@/services/react';

function history(ticket: Ticket): TimelineItem[] {
  const items: TimelineItem[] = [
    { id: 'joined', at: ticket.joinedAt, time: formatTime(ticket.joinedAt), title: `Joined the ${ticket.queue} queue` },
  ];
  if (ticket.firstCalledAt) {
    items.push({
      id: 'called',
      at: ticket.firstCalledAt,
      time: formatTime(ticket.firstCalledAt),
      title: `Called to ${counterName(ticket.counterLabel)}`,
      sub: ticket.callCount > 1 ? `Called ${ticket.callCount} times` : undefined,
    });
  }
  if (ticket.servedAt) items.push({ id: 'end', at: ticket.servedAt, time: formatTime(ticket.servedAt), title: 'Served', state: 'current' });
  if (ticket.missedAt) items.push({ id: 'end', at: ticket.missedAt, time: formatTime(ticket.missedAt), title: 'Marked missed', state: 'danger' });
  if (ticket.cancelledAt) items.push({ id: 'end', at: ticket.cancelledAt, time: formatTime(ticket.cancelledAt), title: 'Cancelled', state: 'warning' });
  return items;
}

const CANCEL_COPY = {
  student_left: { title: 'You left the queue', body: 'Join again any time. You start at the back.' },
  queue_closed: { title: 'The queue closed', body: "The cafeteria closed the queue before your turn. We're sorry. Join again when it reopens." },
  staff: { title: 'Your ticket was cancelled', body: 'The cafeteria cancelled it. If you think this is a mistake, speak to the attendant.' },
} as const;

/** Served, missed and cancelled: what happened, and the one thing to do next. */
export function EndState({ ticket }: { ticket: Ticket }) {
  const services = useServices();
  const router = useRouter();
  const [pending, setPending] = useState<'rejoin' | 'done'>();
  const [error, setError] = useState<string>();

  async function run(kind: 'rejoin' | 'done') {
    setPending(kind);
    setError(undefined);
    try {
      if (kind === 'rejoin') {
        await services.tickets.rejoin(ticket.id);
      } else {
        await services.tickets.dismiss(ticket.id);
        router.push('/');
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(undefined);
    }
  }

  const done = (
    <Button size="lg" fullWidth variant={ticket.status === 'served' ? 'primary' : 'ghost'} loading={pending === 'done'} onClick={() => run('done')}>
      Done
    </Button>
  );
  const rejoin = (label: string) => (
    <Button size="lg" fullWidth loading={pending === 'rejoin'} onClick={() => run('rejoin')}>
      {label}
    </Button>
  );

  let body;
  let actions;
  if (ticket.status === 'served') {
    const waited = minutesBetween(ticket.joinedAt, ticket.firstCalledAt ?? ticket.servedAt ?? ticket.joinedAt);
    body = (
      <>
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-title-sm font-medium">Served</h1>
          <CheckBadge />
        </div>
        <Figure className="mt-6" label="You waited" size="lg" parts={[{ value: String(waited), unit: 'min' }]} spoken={`${waited} minutes`} />
        <p className="mt-4 text-body-lg font-medium">Enjoy your meal.</p>
      </>
    );
    actions = done;
  } else if (ticket.status === 'missed') {
    body = (
      <>
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-title-sm font-medium">You missed your turn</h1>
          <CheckBadge state="alert" />
        </div>
        <p className="mt-4 text-body-lg">
          Ticket {ticket.number} was called {ticket.callCount === 1 ? 'once' : `${ticket.callCount} times`} at{' '}
          {counterName(ticket.counterLabel)}.
        </p>
        <p className="mt-1 text-body text-fg-muted">You can rejoin now at the back of the {ticket.queue} queue.</p>
      </>
    );
    actions = (
      <>
        {rejoin(`Rejoin the ${ticket.queue} queue`)}
        {done}
      </>
    );
  } else {
    const copy = CANCEL_COPY[ticket.cancelReason ?? 'staff'];
    body = (
      <>
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-title-sm font-medium">{copy.title}</h1>
          <CheckBadge state="blocked" />
        </div>
        <p className="mt-4 text-body-lg text-fg-muted">{copy.body}</p>
      </>
    );
    actions =
      ticket.cancelReason === 'queue_closed' ? (
        done
      ) : (
        <>
          {rejoin('Join again')}
          {done}
        </>
      );
  }

  return (
    <StatusPage
      actions={actions}
      detail={
        <section aria-label="Ticket history">
          <p className="tabular mb-4 text-caption text-fg-muted">Ticket {ticket.number}</p>
          <Timeline label="Ticket history" items={history(ticket)} />
        </section>
      }
    >
      {error ? <Banner tone="danger" role="alert" className="mb-4">{error}</Banner> : null}
      {body}
    </StatusPage>
  );
}
