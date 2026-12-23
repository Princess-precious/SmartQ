'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { StatusLabel } from '@/components/ui/StatusLabel';
import { Tabs } from '@/components/ui/Tabs';
import type { AdminListStatus, ApplicationPage, ApplicationRow } from '@/domain/types';
import { ADMIN_TAB_LABEL, APPLICATION_STATUS, CATEGORY_LABEL, parseAdminStatus, waitingFor } from '@/lib/admin';
import { cn } from '@/lib/cn';
import { formatShortDate } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { useServices } from '@/services/react';
import { AdminFrame } from './AdminFrame';
import { clearSearch, PAGE_SIZE, Pager, SearchBox, useListParams } from './ListParts';

const PAGE = PAGE_SIZE;
const SEARCH_ID = 'application-search';
const TABS: AdminListStatus[] = ['to_review', 'more_info', 'approved', 'rejected', 'revoked', 'all'];

const EMPTY: Record<AdminListStatus, { title: string; body: string }> = {
  to_review: { title: 'Nothing to review', body: 'New applications and students’ replies appear here.' },
  more_info: { title: 'No one is being asked for more information', body: 'Applications you send back to students wait here.' },
  approved: { title: 'No approved applications', body: 'Approved students and their codes also appear under Students and codes.' },
  rejected: { title: 'No rejected applications', body: '' },
  revoked: { title: 'No revoked codes', body: '' },
  all: { title: 'No applications yet', body: 'Students apply from the Priority access page.' },
};

function usePage(status: AdminListStatus, q: string, offset: number, limit: number) {
  const services = useServices();
  const [state, setState] = useState<{ status: AdminListStatus; q: string; page: ApplicationPage }>();
  useEffect(
    () => services.adminApplications.watchList({ status, q, offset, limit }, (page) => setState({ status, q, page })),
    [services, status, q, offset, limit],
  );
  // Keep the previous rows of the same tab while a new page or search loads (no flicker, focus stays).
  if (!state) return undefined;
  return state.status === status ? { ...state.page, settled: state.q === q } : undefined;
}

function Row({ row, now }: { row: ApplicationRow; now: Date | null }) {
  const state = APPLICATION_STATUS[row.status];
  const waiting = row.status === 'submitted' && now ? waitingFor(row.submittedAt, now) : undefined;
  return (
    <li>
      <Link
        href={`/admin/applications/${row.id}`}
        className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-colors duration-(--dur-fast) hover:bg-surface-hover md:px-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1.4fr)_minmax(0,1.3fr)_5rem_minmax(0,1.3fr)_1rem]"
      >
        <span className="min-w-0">
          <span className="block truncate text-body font-medium text-fg">{row.studentName}</span>
          <span className="tabular block text-micro text-fg-subtle">{row.matricNumber}</span>
        </span>
        <span className="hidden truncate text-caption text-fg-muted lg:block">
          {row.category ? CATEGORY_LABEL[row.category] : '—'}
        </span>
        <span className="tabular col-start-1 text-micro text-fg-subtle lg:col-start-auto lg:text-caption lg:text-fg-muted">
          <span className="lg:hidden">{row.category ? `${CATEGORY_LABEL[row.category]} · ` : ''}</span>
          {row.responded ? 'Replied ' : 'Sent '}
          {formatShortDate(row.submittedAt)}
          {waiting ? (
            <span className="text-fg-subtle lg:block lg:text-micro">
              <span className="lg:hidden"> · </span>waiting {waiting}
            </span>
          ) : null}
        </span>
        <span className="tabular hidden text-caption text-fg-muted lg:block">
          {row.evidenceCount} {row.evidenceCount === 1 ? 'file' : 'files'}
        </span>
        <span className="col-start-2 row-span-2 row-start-1 justify-self-end lg:col-start-auto lg:row-span-1 lg:row-start-auto lg:justify-self-start">
          <StatusLabel glyph={state.glyph} tone={state.tone}>
            {row.responded && row.status === 'submitted' ? 'Student replied' : state.text}
          </StatusLabel>
        </span>
        <Icon name="chevron-right" size={16} className="hidden text-fg-subtle lg:block" />
      </Link>
    </li>
  );
}

function Applications() {
  const { status, q, page: pageNumber, set, onSearch } = useListParams(parseAdminStatus, 'to_review');
  const offset = (pageNumber - 1) * PAGE;
  const page = usePage(status, q, offset, PAGE);
  const oldest = usePage('to_review', '', 0, 1);
  const now = useNow(60_000);

  const first = oldest?.items[0];
  const empty = EMPTY[status];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="text-title font-semibold">Applications</h1>
          <p className="mt-1 text-caption text-fg-muted">
            {oldest ? (
              oldest.total === 0 ? (
                'Nothing is waiting for a decision.'
              ) : (
                <>
                  <span className="tabular">{oldest.total}</span> waiting for a decision
                  {first && now ? <> · oldest sent {waitingFor(first.submittedAt, now)} ago</> : null}
                </>
              )
            ) : (
              ' '
            )}
          </p>
        </div>
        {first ? (
          <ButtonLink href={`/admin/applications/${first.id}`} trailing={<Icon name="arrow-right" size={18} />}>
            Open the oldest waiting
          </ButtonLink>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col-reverse gap-3 border-b border-border lg:flex-row lg:items-end lg:justify-between">
        <Tabs
          label="Application status"
          panelId="applications-panel"
          value={status}
          onChange={(next) => set({ status: next, page: 1 })}
          items={TABS.map((t) => ({ value: t, label: ADMIN_TAB_LABEL[t], count: page?.counts[t] }))}
        />
        <div className="pb-3 lg:pb-2">
          <SearchBox
            id={SEARCH_ID}
            label="Search by name or matric number"
            placeholder="Search name or matric number"
            value={q}
            onChange={onSearch}
          />
        </div>
      </div>

      <section
        id="applications-panel"
        role="tabpanel"
        aria-labelledby={`applications-panel-tab-${status}`}
        aria-busy={page ? !page.settled : true}
        className="overflow-hidden rounded-lg border border-border bg-surface"
      >
        <div
          aria-hidden="true"
          className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1.4fr)_minmax(0,1.3fr)_5rem_minmax(0,1.3fr)_1rem] gap-x-4 border-b border-border px-6 py-2.5 text-micro font-medium text-fg-subtle lg:grid"
        >
          <span>Student</span>
          <span>Support</span>
          <span>{status === 'to_review' ? 'Sent, oldest first' : 'Sent'}</span>
          <span>Evidence</span>
          <span>Status</span>
          <span />
        </div>
        {!page ? (
          <div className="grid gap-2 p-5">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : page.total === 0 ? (
          q ? (
            <EmptyState
              title={`No ${status === 'all' ? '' : `${ADMIN_TAB_LABEL[status].toLowerCase()} `}applications match “${q}”`}
              className="py-12"
              action={
                <Button variant="secondary" size="sm" onClick={() => clearSearch(SEARCH_ID, set)}
                >
                  Clear search
                </Button>
              }
            >
              Search looks at names and matric numbers.
            </EmptyState>
          ) : (
            <EmptyState title={empty.title} className="py-12">
              {empty.body || undefined}
            </EmptyState>
          )
        ) : (
          <>
            <ul className={cn('divide-y divide-border transition-opacity', !page.settled && 'opacity-60')}>
              {page.items.map((row) => (
                <Row key={row.id} row={row} now={now} />
              ))}
            </ul>
            <Pager offset={page.offset} shown={page.items.length} total={page.total} onPage={(n) => set({ page: n })} />
          </>
        )}
      </section>
    </div>
  );
}

export function ApplicationsScreen() {
  return (
    <AdminFrame>
      <Applications />
    </AdminFrame>
  );
}
