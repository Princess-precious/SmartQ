'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { StatusLabel } from '@/components/ui/StatusLabel';
import type { ApplicationPage, CodePage, Counter, PublicService, QueuePage, SpeakerStatus } from '@/domain/types';
import { speakerState } from '@/components/attendant/SpeakerScreen';
import { daysUntil, waitingFor } from '@/lib/admin';
import { formatDate } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { useLive, useMe } from '@/services/react';
import { AdminFrame } from './AdminFrame';

const SERVICE_TEXT: Record<PublicService['state'], { text: string; tone: 'success' | 'warning' | 'neutral'; glyph: 'live' | 'dot' | 'pending' }> = {
  open: { text: 'Serving', tone: 'success', glyph: 'live' },
  paused: { text: 'Paused', tone: 'warning', glyph: 'dot' },
  closed: { text: 'Closed', tone: 'neutral', glyph: 'pending' },
};

function Card({ title, id, children, action }: { title: string; id: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col rounded-lg border border-border bg-surface p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-body font-medium text-fg">
          {title}
        </h2>
        {action}
      </div>
      <div className="mt-4 flex flex-1 flex-col">{children}</div>
    </section>
  );
}

function Figure({ value, label }: { value: number | string; label: string }) {
  return (
    <p>
      <span className="tabular block text-title font-semibold text-fg">{value}</span>
      <span className="block text-caption text-fg-muted">{label}</span>
    </p>
  );
}

function Applications({ now }: { now: Date | null }) {
  // The oldest three waiting, plus counts for every tab.
  const page = useLive<ApplicationPage>((s, l) =>
    s.adminApplications.watchList({ status: 'to_review', q: '', offset: 0, limit: 3 }, l),
  );
  return (
    <Card
      title="Applications"
      id="overview-applications"
      action={
        <Link href="/admin/applications" className="rounded-sm text-caption text-fg-muted underline-offset-2 hover:text-fg hover:underline">
          All applications
        </Link>
      }
    >
      {page.status !== 'ready' ? (
        <Skeleton className="h-40" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <Figure value={page.data.counts.to_review} label="To review" />
            <Figure value={page.data.counts.more_info} label="Waiting on the student" />
          </div>
          {page.data.items.length === 0 ? (
            <p className="mt-5 text-body text-fg-muted">Nothing to review. New applications appear here as students send them.</p>
          ) : (
            <>
              <p className="mt-6 text-micro font-medium text-fg-subtle">Waiting longest</p>
              <ul className="mt-2 divide-y divide-border">
                {page.data.items.map((row) => (
                  <li key={row.id} className="flex items-baseline justify-between gap-3 py-2.5">
                    <Link
                      href={`/admin/applications/${row.id}`}
                      className="min-w-0 truncate rounded-sm text-body text-fg underline-offset-2 hover:underline"
                    >
                      {row.studentName}
                      {row.responded ? <span className="text-fg-subtle"> · replied</span> : null}
                    </Link>
                    <span className="tabular shrink-0 text-caption text-fg-muted">
                      {now ? waitingFor(row.submittedAt, now) : ''}
                    </span>
                  </li>
                ))}
              </ul>
              <ButtonLink
                href={`/admin/applications/${page.data.items[0]?.id}`}
                className="mt-5 self-start"
                trailing={<Icon name="arrow-right" size={18} />}
              >
                Open the oldest waiting
              </ButtonLink>
            </>
          )}
        </>
      )}
    </Card>
  );
}

function Codes({ now }: { now: Date | null }) {
  const page = useLive<CodePage>((s, l) => s.adminCodes.watchList({ status: 'expiring', q: '', offset: 0, limit: 4 }, l));
  return (
    <Card
      title="Priority codes"
      id="overview-codes"
      action={
        <Link
          href="/admin/priority-students"
          className="rounded-sm text-caption text-fg-muted underline-offset-2 hover:text-fg hover:underline"
        >
          Students and codes
        </Link>
      }
    >
      {page.status !== 'ready' ? (
        <Skeleton className="h-40" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <Figure value={page.data.counts.active + page.data.counts.expiring} label="Codes that work now" />
            <Figure value={page.data.counts.expiring} label="End within 14 days" />
          </div>
          {page.data.items.length === 0 ? (
            <p className="mt-5 text-body text-fg-muted">No code ends in the next 14 days.</p>
          ) : (
            <>
              <p className="mt-6 text-micro font-medium text-fg-subtle">Ending soon</p>
              <ul className="mt-2 divide-y divide-border">
                {page.data.items.map((row) => (
                  <li key={row.code} className="flex items-baseline justify-between gap-3 py-2.5">
                    <Link
                      href={`/admin/applications/${row.applicationId}`}
                      className="min-w-0 truncate rounded-sm text-body text-fg underline-offset-2 hover:underline"
                    >
                      {row.studentName}
                    </Link>
                    <span className="tabular shrink-0 text-caption text-fg-muted">
                      {row.validUntil ? `${formatDate(row.validUntil)}${now ? `, ${daysUntil(row.validUntil, now)}` : ''}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Card>
  );
}

function Cafeteria() {
  const service = useLive<PublicService>((s, l) => s.queue.watchPublic(l));
  const general = useLive<QueuePage>((s, l) => s.staffQueue.watchPage({ kind: 'general', offset: 0, limit: 1 }, l));
  const priority = useLive<QueuePage>((s, l) => s.staffQueue.watchPage({ kind: 'priority', offset: 0, limit: 1 }, l));
  const counters = useLive<Counter[]>((s, l) => s.counters.watchList(l));
  const speaker = useLive<SpeakerStatus>((s, l) => s.devices.watchSpeaker(l));
  const ready =
    service.status === 'ready' &&
    general.status === 'ready' &&
    priority.status === 'ready' &&
    counters.status === 'ready' &&
    speaker.status === 'ready';
  return (
    <Card
      title="Cafeteria now"
      id="overview-cafeteria"
      action={
        <Link href="/attendant/queues" className="rounded-sm text-caption text-fg-muted underline-offset-2 hover:text-fg hover:underline">
          View queues
        </Link>
      }
    >
      {!ready ? (
        <Skeleton className="h-40" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <Figure value={general.data.total} label="Waiting, general" />
            <Figure value={priority.data.total} label="Waiting, priority" />
          </div>
          <dl className="mt-6 grid gap-3 text-body">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-fg-muted">Queue</dt>
              <dd>
                <StatusLabel glyph={SERVICE_TEXT[service.data.state].glyph} tone={SERVICE_TEXT[service.data.state].tone}>
                  {SERVICE_TEXT[service.data.state].text}
                </StatusLabel>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-fg-muted">Counters open</dt>
              <dd className="tabular text-fg">
                {counters.data.filter((c) => c.open).length} of {counters.data.length}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-fg-muted">Speaker</dt>
              <dd>
                <Link
                  href="/attendant/speaker"
                  className="rounded-sm"
                  aria-label={`Speaker: ${speakerState(speaker.data).text}. Open the speaker page`}
                >
                  <StatusLabel glyph={speakerState(speaker.data).glyph} tone={speakerState(speaker.data).tone}>
                    {speakerState(speaker.data).text}
                  </StatusLabel>
                </Link>
              </dd>
            </div>
          </dl>
        </>
      )}
    </Card>
  );
}

function Overview() {
  const me = useMe();
  const now = useNow(60_000);
  const first = me.status === 'ready' ? me.data?.name.split(' ')[0] : undefined;
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-title font-semibold">{first ? `Hello, ${first}` : 'Overview'}</h1>
        <p className="mt-1 text-caption text-fg-muted">Priority access and the cafeteria at a glance. Everything here updates live.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Applications now={now} />
        <Codes now={now} />
        <Cafeteria />
      </div>
    </div>
  );
}

export function OverviewScreen() {
  return (
    <AdminFrame>
      <Overview />
    </AdminFrame>
  );
}
