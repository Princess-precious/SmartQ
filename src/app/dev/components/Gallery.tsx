'use client';

import { useState, type ReactNode } from 'react';
import { Banner } from '@/components/ui/Banner';
import { Button, ButtonLink } from '@/components/ui/Button';
import { CheckBadge } from '@/components/ui/CheckBadge';
import { ChoiceList } from '@/components/ui/ChoiceList';
import { ConnectionIndicator } from '@/components/ui/ConnectionIndicator';
import { ControlBar } from '@/components/ui/ControlBar';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { PasswordInput, Textarea, TextInput } from '@/components/ui/Field';
import { Figure } from '@/components/ui/Figure';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { KeyValue, KeyValueRow } from '@/components/ui/KeyValue';
import { List, ListRow } from '@/components/ui/List';
import { SegmentedProgress } from '@/components/ui/SegmentedProgress';
import { StatusLabel } from '@/components/ui/StatusLabel';
import { Surface } from '@/components/ui/Surface';
import { Timeline } from '@/components/ui/Timeline';
import { useToast } from '@/components/ui/Toast';
import { formatTime, formatWait } from '@/lib/format';
import { useCurrentTicket, usePublicService } from '@/services/react';

/** Fixed sample time: render must not read the clock (prerender + hydration). */
const now = '2026-12-22T10:42:00Z';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <h2 className="text-caption font-medium text-fg-subtle">{title}</h2>
      {children}
    </section>
  );
}

function LiveData() {
  const service = usePublicService();
  const current = useCurrentTicket();
  return (
    <Surface>
      <div className="flex flex-wrap items-start justify-between gap-4">
        {service.status === 'ready' ? (
          <Figure
            label={`Current wait · ${service.data.waitingTotal} waiting · queue ${service.data.state}`}
            animate
            {...formatWait(service.data.generalWait)}
          />
        ) : (
          <Skeleton className="h-24 w-56" />
        )}
        <ConnectionIndicator />
      </div>
      <p className="mt-4 text-micro text-fg-subtle">
        Your ticket:{' '}
        {current.status === 'loading'
          ? 'loading…'
          : current.data
            ? `${current.data.ticket.number} · ${current.data.ticket.status}${current.data.position ? ` · ${current.data.position.ahead} ahead` : ''}`
            : 'none (use the DEV button to sign in and force a state)'}
      </p>
    </Surface>
  );
}

export function Gallery() {
  const toast = useToast();
  const [ahead, setAhead] = useState(12);
  const [category, setCategory] = useState<'health' | 'mobility' | undefined>();
  const [notes, setNotes] = useState('');
  const [dialog, setDialog] = useState<'center' | 'sheet' | null>(null);

  return (
    <main id="main" className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-12 px-4 py-10 pb-28 md:px-8">
      <header>
        <p className="text-caption text-fg-subtle">Development</p>
        <h1 className="text-title-lg font-bold">Component gallery</h1>
        <nav aria-label="Templates" className="mt-4 flex flex-wrap gap-2">
          <ButtonLink href="/dev/templates/form" size="sm" variant="secondary">Form template</ButtonLink>
          <ButtonLink href="/dev/templates/status" size="sm" variant="secondary">Status template (signed in)</ButtonLink>
          <ButtonLink href="/denied" size="sm" variant="secondary">Permission denied</ButtonLink>
          <ButtonLink href="/missing-page" size="sm" variant="secondary">Not found</ButtonLink>
        </nav>
      </header>

      <Section title="Live mock data">
        <LiveData />
      </Section>

      <Section title="Figure (roll on change)">
        <div className="flex flex-wrap items-end gap-10">
          <Figure size="xl" parts={[{ value: '042' }]} spoken="Number 042" label="Your number" />
          <Figure
            size="md"
            animate
            parts={[{ value: String(ahead), unit: 'ahead' }]}
            spoken={`${ahead} people ahead`}
          />
          <Figure size="lg" parts={[{ value: '6', unit: 'h' }, { value: '12', unit: 'min' }]} spoken="6 hours 12 minutes" />
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setAhead((a) => Math.max(0, a - 1))}>
            One fewer ahead
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setAhead((a) => a + 3)}>
            Three more ahead
          </Button>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button>Join the queue</Button>
          <Button variant="secondary" icon="download">
            Approval letter
          </Button>
          <Button variant="ghost">Not now</Button>
          <Button variant="danger">Leave queue</Button>
          <Button loading>Joining</Button>
          <Button disabled>Unavailable</Button>
          <Button size="lg">Join general queue</Button>
          <IconButton icon="x" label="Close" />
          <IconButton icon="copy" label="Copy code" size="sm" />
        </div>
      </Section>

      <Section title="Paper focal card (reference 1 pattern)">
        <Surface tone="paper" pad="lg">
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-title-sm font-medium">
              Approved <span className="text-body text-fg-subtle">by Mrs. Grace Udo</span>
            </h3>
            <CheckBadge />
          </div>
          <div className="mt-6 grid gap-8 md:grid-cols-[1fr_auto]">
            <div>
              <Figure label="Decided in" size="lg" parts={[{ value: '6', unit: 'h' }, { value: '12', unit: 'min' }]} spoken="6 hours 12 minutes" />
              <p className="mt-4 text-body-lg font-medium">You can join the priority queue.</p>
              <p className="text-body-lg text-fg-muted">Your code works until May 30, 2027.</p>
            </div>
            <Timeline
              label="Application history"
              items={[
                { id: '1', at: now, time: '10:31 am', title: 'Application sent', sub: 'by you' },
                { id: '2', at: now, time: '10:32 am', title: 'Evidence checked', sub: 'Clifford Health Centre letter' },
                { id: '3', at: now, time: '4:44 pm', title: 'Approved', sub: 'Code issued', state: 'current' },
              ]}
            />
          </div>
          <hr className="my-6 border-border" />
          <KeyValueRow action={<Button variant="secondary" icon="copy">Copy code</Button>}>
            <KeyValue label="Priority code" value={<span className="tabular">7K4M-29QX</span>} />
            <KeyValue label="Valid" value="Oct 22, 2026 – May 30, 2027" />
            <KeyValue label="Last used" />
          </KeyValueRow>
          <div className="mt-6">
            <ControlBar
              label="Ticket controls"
              start={{ icon: 'refresh', label: 'Call again', onClick: () => toast({ message: 'Called 042 again' }) }}
              primary={{ icon: 'check', label: 'Served, call next', onClick: () => toast({ message: 'Served 042' }) }}
              end={{ icon: 'x', label: 'Missed', onClick: () => {}, disabled: true, disabledReason: 'Call again first, or wait 2 minutes' }}
            />
          </div>
        </Surface>
      </Section>

      <Section title="Raised panel · list · progress · status">
        <Surface>
          <div className="flex items-center justify-between gap-4">
            <p className="text-caption text-fg-subtle">Your application</p>
            <SegmentedProgress total={4} done={1} showCurrent label="Application progress" valueText="Step 2 of 4">
              Step <b>2</b> of 4
            </SegmentedProgress>
          </div>
          <List className="mt-3">
            <ListRow leading={<Icon name="check" />} title="Support type" sub="Mobility" trailing="Step 1" />
            <ListRow
              leading={<Icon name="file" />}
              title="Surgery-discharge-summary.pdf"
              sub="668 KB · uploaded 10:42 am"
              sub2="Only cafeteria administrators can see this file"
              trailing="Step 3"
            />
            <ListRow title="A very long title that should wrap to two lines and then truncate cleanly when the screen is narrow enough to need it" href="#" />
          </List>
          <div className="mt-4 flex flex-wrap gap-5">
            <StatusLabel glyph="check" tone="success">Approved</StatusLabel>
            <StatusLabel glyph="pending">Awaiting review</StatusLabel>
            <StatusLabel glyph="alert" tone="warning">More information needed</StatusLabel>
            <StatusLabel glyph="x" tone="danger">Not approved</StatusLabel>
            <StatusLabel glyph="blocked" tone="danger">Revoked</StatusLabel>
            <StatusLabel glyph="dot" tone="accent">Almost your turn</StatusLabel>
          </div>
          <div className="mt-4 flex gap-3">
            <CheckBadge state="pending" />
            <CheckBadge state="alert" />
            <CheckBadge state="blocked" />
          </div>
        </Surface>
      </Section>

      <Section title="Forms (paper)">
        <Surface tone="paper" pad="lg" className="grid max-w-(--student-column) gap-5">
          <TextInput label="Matric number" placeholder="CU/22/CSC/0142" autoComplete="username" />
          <PasswordInput label="Password" error="That matric number or password doesn't match. Check both and try again." />
          <ChoiceList
            legend="What makes the queue hard for you?"
            name="category"
            value={category}
            onChange={setCategory}
            options={[
              { value: 'health', label: 'A health condition', description: 'For example sickle cell, diabetes, pregnancy' },
              { value: 'mobility', label: 'Moving or standing', description: 'For example crutches, a wheelchair, recovery from surgery' },
            ]}
          />
          <Textarea label="Tell us more" maxLength={60} value={notes} onChange={(e) => setNotes(e.target.value)} hint="A sentence or two is enough." />
        </Surface>
      </Section>

      <Section title="Banners · empty · skeleton">
        <Banner tone="warning" title="Serving is paused">
          You keep your place. Wait times resume when serving restarts.
        </Banner>
        <Banner tone="danger" role="alert" action={<Button size="sm" variant="secondary">Try again</Button>}>
          {"You're offline. Check your data or Wi-Fi, then try again."}
        </Banner>
        <Banner tone="info">Updated {formatTime(now)}</Banner>
        <EmptyState title="No one is waiting." action={<Button>Join the queue</Button>}>
          {"Join now and you'll be called next."}
        </EmptyState>
        <div className="grid gap-2">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
      </Section>

      <Section title="Overlays">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setDialog('center')}>
            Confirm dialog
          </Button>
          <Button variant="secondary" onClick={() => setDialog('sheet')}>
            Bottom sheet
          </Button>
          <Button
            variant="secondary"
            onClick={() => toast({ message: 'You left the queue.', action: { label: 'Undo', onClick: () => {} } })}
          >
            Toast with undo
          </Button>
        </div>
        <Dialog
          open={dialog === 'center'}
          onClose={() => setDialog(null)}
          title="Leave the queue?"
          description="You'll lose your place: 12 people are ahead of you. You can join again, but at the back."
          actions={
            <>
              <Button variant="ghost" onClick={() => setDialog(null)}>
                Stay in queue
              </Button>
              <Button variant="danger-solid" onClick={() => setDialog(null)}>
                Leave queue
              </Button>
            </>
          }
        />
        <Dialog
          open={dialog === 'sheet'}
          onClose={() => setDialog(null)}
          variant="sheet"
          title="Leave the queue?"
          description="You'll lose your place. You can join again, but at the back."
          actions={
            <>
              <Button variant="ghost" onClick={() => setDialog(null)}>
                Stay in queue
              </Button>
              <Button variant="danger" onClick={() => setDialog(null)}>
                Leave queue
              </Button>
            </>
          }
        />
      </Section>

      <Section title="Moment surface (gradient)">
        <div data-surface="moment" className="rounded-xl p-5 sm:p-8" style={{ background: 'var(--gradient-moment)' }}>
          <p className="text-title-lg font-bold">{"It's your turn"}</p>
          <Figure size="hero" parts={[{ value: '042' }]} spoken="Number 042" />
          <p className="text-title font-semibold">Go to counter 2</p>
          <div className="mt-8">
            <ControlBar
              label="Ticket controls"
              start={{ icon: 'arrow-left', label: 'Back', onClick: () => {} }}
              primary={{ icon: 'check', label: "I'm on my way", onClick: () => {} }}
              end={{ icon: 'x', label: 'Leave', onClick: () => {} }}
            />
          </div>
        </div>
      </Section>
    </main>
  );
}
