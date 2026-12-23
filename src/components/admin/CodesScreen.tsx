'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { StatusLabel } from '@/components/ui/StatusLabel';
import { Tabs } from '@/components/ui/Tabs';
import type { CodeListStatus, CodePage, CodeRow } from '@/domain/types';
import { CATEGORY_LABEL, CODE_STATUS, CODE_TAB_LABEL, daysUntil, parseCodeStatus } from '@/lib/admin';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { useServices } from '@/services/react';
import { AdminFrame } from './AdminFrame';
import { clearSearch, PAGE_SIZE, Pager, SearchBox, useListParams } from './ListParts';
import { RevokeDrawer, type RevokeTarget } from './RevokeDrawer';

const SEARCH_ID = 'code-search';
const TABS: CodeListStatus[] = ['active', 'expiring', 'expired', 'revoked', 'all'];
const GRID = 'lg:grid-cols-[minmax(0,2fr)_8rem_minmax(0,1.4fr)_minmax(0,1.6fr)_minmax(0,1.2fr)_7rem]';

const EMPTY: Record<CodeListStatus, string> = {
  active: 'No active priority codes.',
  expiring: 'No codes end in the next 14 days.',
  expired: 'No expired codes.',
  revoked: 'No revoked codes.',
  all: 'No priority codes yet. Approving an application issues one.',
};

function usePage(status: CodeListStatus, q: string, offset: number) {
  const services = useServices();
  const [state, setState] = useState<{ status: CodeListStatus; q: string; page: CodePage }>();
  useEffect(
    () => services.adminCodes.watchList({ status, q, offset, limit: PAGE_SIZE }, (page) => setState({ status, q, page })),
    [services, status, q, offset],
  );
  if (!state) return undefined;
  return state.status === status ? { ...state.page, settled: state.q === q } : undefined;
}

function Row({ row, now, onRevoke }: { row: CodeRow; now: Date | null; onRevoke: (row: CodeRow) => void }) {
  const state = CODE_STATUS[row.status];
  const canRevoke = row.status === 'active' || row.status === 'expiring';
  return (
    <li className={cn('grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 md:px-6 lg:grid', GRID)}>
      <span className="min-w-0">
        <Link
          href={`/admin/applications/${row.applicationId}`}
          className="block truncate rounded-sm text-body font-medium text-fg underline-offset-2 hover:underline"
        >
          {row.studentName}
        </Link>
        <span className="tabular block text-micro text-fg-subtle">
          {row.matricNumber}
          <span className="lg:hidden"> · {row.code}</span>
        </span>
      </span>
      <span className="tabular hidden text-caption tracking-wide text-fg-muted lg:block">{row.code}</span>
      <span className="hidden truncate text-caption text-fg-muted lg:block">
        {row.category ? CATEGORY_LABEL[row.category] : '—'}
      </span>
      <span className="tabular col-start-1 min-w-0 text-micro text-fg-subtle lg:col-start-auto lg:text-caption lg:text-fg-muted">
        {row.status === 'revoked' ? (
          <span className="block truncate" title={row.revokedReason}>
            {row.revokedReason ?? 'No reason recorded'}
          </span>
        ) : row.validUntil ? (
          <>
            <span className="lg:hidden">{row.status === 'expired' ? 'Ended ' : 'Until '}</span>
            {formatDate(row.validUntil)}
            {now ? <span className="text-fg-subtle lg:block lg:text-micro"><span className="lg:hidden"> · </span>{daysUntil(row.validUntil, now)}</span> : null}
          </>
        ) : (
          'No end date'
        )}
      </span>
      <span className="col-start-2 row-span-2 row-start-1 justify-self-end lg:col-start-auto lg:row-span-1 lg:row-start-auto lg:justify-self-start">
        <StatusLabel glyph={state.glyph} tone={state.tone}>
          {state.text}
        </StatusLabel>
      </span>
      <span className="col-span-2 lg:col-span-1 lg:justify-self-end">
        {canRevoke ? (
          <Button size="sm" variant="ghost" onClick={() => onRevoke(row)} aria-label={`Revoke code for ${row.studentName}`}>
            Revoke
          </Button>
        ) : null}
      </span>
    </li>
  );
}

function Codes() {
  const { status, q, page: pageNumber, set, onSearch } = useListParams(parseCodeStatus, 'active');
  const page = usePage(status, q, (pageNumber - 1) * PAGE_SIZE);
  const now = useNow(60_000);
  const [target, setTarget] = useState<RevokeTarget>();
  const [revoked, setRevoked] = useState(0);

  // The revoked row leaves the list together with its Revoke button (once the list updates), so the
  // dialog's focus return can't last. Put focus in the search box instead. This parent effect runs after
  // the Dialog's own close effect.
  useEffect(() => {
    if (revoked > 0) document.getElementById(SEARCH_ID)?.focus();
  }, [revoked]);

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-title font-semibold">Students and codes</h1>
        <p className="mt-1 text-caption text-fg-muted">
          {page ? (
            <>
              <span className="tabular">{page.counts.active + page.counts.expiring}</span> codes work now
              {page.counts.expiring > 0 ? (
                <>
                  {' · '}
                  <span className="tabular">{page.counts.expiring}</span> end within 14 days
                </>
              ) : null}
            </>
          ) : (
            ' '
          )}
        </p>
      </div>

      <div className="flex min-w-0 flex-col-reverse gap-3 border-b border-border lg:flex-row lg:items-end lg:justify-between">
        <Tabs
          label="Code status"
          panelId="codes-panel"
          value={status}
          onChange={(next) => set({ status: next, page: 1 })}
          items={TABS.map((t) => ({ value: t, label: CODE_TAB_LABEL[t], count: page?.counts[t] }))}
        />
        <div className="pb-3 lg:pb-2">
          <SearchBox
            id={SEARCH_ID}
            label="Search by name, matric number or code"
            placeholder="Search name, matric or code"
            value={q}
            onChange={onSearch}
          />
        </div>
      </div>

      <section
        id="codes-panel"
        role="tabpanel"
        aria-labelledby={`codes-panel-tab-${status}`}
        aria-busy={page ? !page.settled : true}
        className="overflow-hidden rounded-lg border border-border bg-surface"
      >
        <div
          aria-hidden="true"
          className={cn('hidden gap-x-4 border-b border-border px-6 py-2.5 text-micro font-medium text-fg-subtle lg:grid', GRID)}
        >
          <span>Student</span>
          <span>Code</span>
          <span>Support</span>
          <span>{status === 'expired' ? 'Ended' : status === 'revoked' ? 'Reason' : 'Works until, soonest first'}</span>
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
              title={`Nothing matches “${q}”`}
              className="py-12"
              action={
                <Button variant="secondary" size="sm" onClick={() => clearSearch(SEARCH_ID, set)}>
                  Clear search
                </Button>
              }
            >
              Search looks at names, matric numbers and codes.
            </EmptyState>
          ) : (
            <EmptyState title={EMPTY[status]} className="py-12" />
          )
        ) : (
          <>
            <ul className={cn('divide-y divide-border transition-opacity', !page.settled && 'opacity-60')}>
              {page.items.map((row) => (
                <Row
                  key={row.code}
                  row={row}
                  now={now}
                  onRevoke={(r) => {
                    setTarget({ code: r.code, studentName: r.studentName, matricNumber: r.matricNumber });
                  }}
                />
              ))}
            </ul>
            <Pager offset={page.offset} shown={page.items.length} total={page.total} onPage={(n) => set({ page: n })} />
          </>
        )}
      </section>

      <RevokeDrawer
        target={target}
        onClose={(done) => {
          setTarget(undefined);
          if (done) setRevoked((n) => n + 1);
        }}
      />
    </div>
  );
}

export function CodesScreen() {
  return (
    <AdminFrame>
      <Codes />
    </AdminFrame>
  );
}
