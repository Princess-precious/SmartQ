'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { speakerState } from '@/components/attendant/SpeakerScreen';
import { Banner } from '@/components/ui/Banner';
import { ButtonLink } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Feedback';
import { Icon, type IconName } from '@/components/ui/Icon';
import { StatusLabel } from '@/components/ui/StatusLabel';
import type { AccountPage, ApplicationPage, CodePage, Counter, PublicService, QueuePage, SpeakerStatus } from '@/domain/types';
import { CATEGORY_LABEL, daysUntil, waitingFor } from '@/lib/admin';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { useLive, useMe, type Live } from '@/services/react';
import { AdminFrame } from './AdminFrame';

const SERVICE_TEXT: Record<PublicService['state'], { text: string; tone: 'success' | 'warning' | 'neutral'; glyph: 'live' | 'dot' | 'pending' }> = {
  open: { text: 'Serving', tone: 'success', glyph: 'live' },
  paused: { text: 'Paused', tone: 'warning', glyph: 'dot' },
  closed: { text: 'Closed', tone: 'neutral', glyph: 'pending' },
};

const linkClass = 'rounded-sm text-caption text-fg-muted underline-offset-2 hover:text-fg hover:underline';

function Panel({
  title,
  id,
  action,
  children,
  className,
}: {
  title: string;
  id: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn('flex flex-col rounded-lg border border-border bg-surface', className)}>
      <div className="flex items-baseline justify-between gap-3 border-b border-border px-5 py-4">
        <h2 id={id} className="text-body font-medium text-fg">
          {title}
        </h2>
        {action}
      </div>
      <div className="flex flex-1 flex-col">{children}</div>
    </section>
  );
}

/** One key figure. The whole tile is a link to where the number comes from. */
function Stat({
  label,
  value,
  note,
  href,
  icon,
  tone,
}: {
  label: string;
  value: number | undefined;
  note: string;
  href: string;
  icon: IconName;
  tone?: 'warning';
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-3 rounded-lg border border-border bg-surface p-5 hover:border-border-strong hover:bg-surface-hover"
    >
      <span className="flex items-center justify-between gap-3 text-caption text-fg-muted">
        {label}
        <Icon name={icon} size={18} className={tone === 'warning' && value ? 'text-warning' : 'text-fg-subtle'} />
      </span>
      {value === undefined ? (
        <Skeleton className="h-9 w-16" />
      ) : (
        <span className="tabular text-[2rem] leading-none font-semibold tracking-[-0.02em] text-fg">{value}</span>
      )}
      <span className="text-micro text-fg-subtle group-hover:text-fg-muted">{note}</span>
    </Link>
  );
}

function ready<T>(live: Live<T>): T | undefined {
  return live.status === 'ready' ? live.data : undefined;
}

function WaitingTable({ page, now }: { page: ApplicationPage | undefined; now: Date | null }) {
  return (
    <Panel
      title="Waiting longest"
      id="overview-waiting"
      className="xl:col-span-2"
      action={
        <Link href="/admin/applications" className={linkClass}>
          All applications
        </Link>
      }
    >
      {!page ? (
        <div className="grid gap-2 p-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      ) : page.items.length === 0 ? (
        <p className="p-5 text-body text-fg-muted">Nothing to review. New applications appear here as students send them.</p>
      ) : (
        <>
          <table className="w-full text-left">
            <thead className="text-micro text-fg-subtle">
              <tr className="border-b border-border">
                <th scope="col" className="w-[45%] px-5 py-2.5 font-medium">Student</th>
                <th scope="col" className="hidden px-5 py-2.5 font-medium md:table-cell">Support</th>
                <th scope="col" className="hidden px-5 py-2.5 font-medium sm:table-cell">Sent</th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">Waiting</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {page.items.map((row) => (
                <tr key={row.id} className="hover:bg-surface-hover">
                  <td className="max-w-0 px-5 py-3">
                    <Link
                      href={`/admin/applications/${row.id}`}
                      className="block truncate rounded-sm text-body font-medium text-fg underline-offset-2 hover:underline"
                    >
                      {row.studentName}
                    </Link>
                    <span className="tabular block text-micro text-fg-subtle">
                      {row.matricNumber}
                      {row.responded ? ' · replied' : ''}
                    </span>
                  </td>
                  <td className="hidden px-5 py-3 text-caption text-fg-muted md:table-cell">
                    {row.category ? CATEGORY_LABEL[row.category] : '—'}
                  </td>
                  <td className="tabular hidden px-5 py-3 text-caption whitespace-nowrap text-fg-muted sm:table-cell">{formatDate(row.submittedAt)}</td>
                  <td className="tabular px-5 py-3 text-right text-caption text-fg">{now ? waitingFor(row.submittedAt, now) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-auto border-t border-border px-5 py-4">
            <ButtonLink
              href={`/admin/applications/${page.items[0]?.id}`}
              size="sm"
              trailing={<Icon name="arrow-right" size={16} />}
            >
              Open the oldest waiting
            </ButtonLink>
          </div>
        </>
      )}
    </Panel>
  );
}

function EndingSoon({ page, now }: { page: CodePage | undefined; now: Date | null }) {
  return (
    <Panel
      title="Codes ending soon"
      id="overview-codes"
      action={
        <Link href="/admin/priority-students?status=expiring" className={linkClass}>
          View all
        </Link>
      }
    >
      {!page ? (
        <Skeleton className="m-5 h-24" />
      ) : page.items.length === 0 ? (
        <p className="p-5 text-body text-fg-muted">No code ends in the next 14 days.</p>
      ) : (
        <ul className="divide-y divide-border">
          {page.items.map((row) => (
            <li key={row.code} className="flex items-baseline justify-between gap-3 px-5 py-3">
              <Link
                href={`/admin/applications/${row.applicationId}`}
                className="min-w-0 truncate rounded-sm text-body text-fg underline-offset-2 hover:underline"
              >
                {row.studentName}
              </Link>
              <span className="tabular shrink-0 text-caption text-fg-muted">
                {row.validUntil ? (now ? daysUntil(row.validUntil, now) : formatDate(row.validUntil)) : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Cafeteria({
  service,
  counters,
  speaker,
}: {
  service: PublicService | undefined;
  counters: Counter[] | undefined;
  speaker: SpeakerStatus | undefined;
}) {
  const rows: { label: string; value: ReactNode }[] =
    service && counters && speaker
      ? [
          {
            label: 'Queue',
            value: (
              <StatusLabel glyph={SERVICE_TEXT[service.state].glyph} tone={SERVICE_TEXT[service.state].tone}>
                {SERVICE_TEXT[service.state].text}
              </StatusLabel>
            ),
          },
          {
            label: 'Counters open',
            value: (
              <span className="tabular text-fg">
                {counters.filter((c) => c.open).length} of {counters.length}
              </span>
            ),
          },
          {
            label: 'Speaker',
            value: (
              <Link
                href="/attendant/speaker"
                className="rounded-sm"
                aria-label={`Speaker: ${speakerState(speaker).text}. Open the speaker page`}
              >
                <StatusLabel glyph={speakerState(speaker).glyph} tone={speakerState(speaker).tone}>
                  {speakerState(speaker).text}
                </StatusLabel>
              </Link>
            ),
          },
        ]
      : [];
  return (
    <Panel
      title="Cafeteria now"
      id="overview-cafeteria"
      action={
        <Link href="/attendant/queues" className={linkClass}>
          View queues
        </Link>
      }
    >
      {rows.length === 0 ? (
        <Skeleton className="m-5 h-24" />
      ) : (
        <dl className="divide-y divide-border">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 px-5 py-3 text-body">
              <dt className="text-fg-muted">{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Panel>
  );
}

function Overview() {
  const me = useMe();
  const now = useNow(60_000);
  const applications = ready(
    useLive<ApplicationPage>((s, l) => s.adminApplications.watchList({ status: 'to_review', q: '', offset: 0, limit: 6 }, l)),
  );
  const codes = ready(useLive<CodePage>((s, l) => s.adminCodes.watchList({ status: 'expiring', q: '', offset: 0, limit: 5 }, l)));
  const service = ready(useLive<PublicService>((s, l) => s.queue.watchPublic(l)));
  const general = ready(useLive<QueuePage>((s, l) => s.staffQueue.watchPage({ kind: 'general', offset: 0, limit: 1 }, l)));
  const priority = ready(useLive<QueuePage>((s, l) => s.staffQueue.watchPage({ kind: 'priority', offset: 0, limit: 1 }, l)));
  const counters = ready(useLive<Counter[]>((s, l) => s.counters.watchList(l)));
  const speaker = ready(useLive<SpeakerStatus>((s, l) => s.devices.watchSpeaker(l)));
  const accounts = ready(useLive<AccountPage>((s, l) => s.adminAccounts.watchList({ status: 'pending', q: '', offset: 0, limit: 1 }, l)));
  const signUps = accounts?.counts.pending ?? 0;
  const first = me.status === 'ready' ? me.data?.name.split(' ')[0] : undefined;
  const waiting = general && priority ? general.total + priority.total : undefined;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-caption text-fg-muted">{now ? formatDate(now.toISOString()) : ' '}</p>
          <h1 className="mt-1 text-title font-semibold">{first ? `Hello, ${first}` : 'Overview'}</h1>
        </div>
        <p className="text-micro text-fg-subtle">Updates live</p>
      </div>

      {signUps > 0 ? (
        <Banner
          tone="info"
          title={`${signUps} ${signUps === 1 ? 'sign-up is' : 'sign-ups are'} waiting for approval`}
          action={
            <ButtonLink href="/admin/students" size="sm" variant="secondary">
              Review sign-ups
            </ButtonLink>
          }
        >
          They can’t sign in or join the queue until you approve them.
        </Banner>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <Stat
          label="To review"
          value={applications?.counts.to_review}
          note="Applications waiting for a decision"
          href="/admin/applications"
          icon="inbox"
          tone="warning"
        />
        <Stat
          label="Waiting on students"
          value={applications?.counts.more_info}
          note="Asked for more information"
          href="/admin/applications?status=more_info"
          icon="info"
        />
        <Stat
          label="Codes that work"
          value={codes ? codes.counts.active + codes.counts.expiring : undefined}
          note={codes ? `${codes.counts.expiring} end within 14 days` : ' '}
          href="/admin/priority-students"
          icon="key"
        />
        <Stat
          label="In the queue now"
          value={waiting}
          note={general && priority ? `${general.total} general · ${priority.total} priority` : ' '}
          href="/attendant/queues"
          icon="list"
        />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <WaitingTable page={applications} now={now} />
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-1">
          <EndingSoon page={codes} now={now} />
          <Cafeteria service={service} counters={counters} speaker={speaker} />
        </div>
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
