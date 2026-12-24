'use client';

import { useEffect, useState } from 'react';
import { useAnnounce } from '@/components/ui/Announcer';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { StatusLabel } from '@/components/ui/StatusLabel';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import type { AccountListStatus, AccountPage, AccountRow } from '@/domain/types';
import { ACCOUNT_STATUS, ACCOUNT_TAB_LABEL, parseAccountStatus, waitingFor } from '@/lib/admin';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { errorMessage } from '@/services/errorCopy';
import { useLive, useServices } from '@/services/react';
import { AccountDrawer, type AccountDrawerState } from './AccountDrawer';
import { AdminFrame } from './AdminFrame';
import { clearSearch, PAGE_SIZE, Pager, SearchBox, useListParams } from './ListParts';

const SEARCH_ID = 'account-search';
const TABS: AccountListStatus[] = ['pending', 'approved', 'rejected', 'suspended', 'all'];
const GRID = 'lg:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1.1fr)_8rem_11rem]';

const EMPTY: Record<AccountListStatus, string> = {
  pending: 'No sign-ups are waiting. New accounts appear here.',
  approved: 'No approved accounts.',
  rejected: 'No rejected sign-ups.',
  suspended: 'No suspended accounts.',
  all: 'No student accounts yet.',
};

function usePage(status: AccountListStatus, q: string, offset: number) {
  const services = useServices();
  const [state, setState] = useState<{ status: AccountListStatus; q: string; page: AccountPage }>();
  useEffect(
    () => services.adminAccounts.watchList({ status, q, offset, limit: PAGE_SIZE }, (page) => setState({ status, q, page })),
    [services, status, q, offset],
  );
  if (!state) return undefined;
  return state.status === status ? { ...state.page, settled: state.q === q } : undefined;
}

function Row({
  row,
  now,
  busy,
  onOpen,
  onApprove,
}: {
  row: AccountRow;
  now: Date | null;
  busy: boolean;
  onOpen: (state: AccountDrawerState) => void;
  onApprove: (row: AccountRow) => void;
}) {
  const state = ACCOUNT_STATUS[row.status];
  return (
    <li className={cn('grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 md:px-6 lg:grid', GRID)}>
      <span className="min-w-0">
        <button
          type="button"
          onClick={() => onOpen({ kind: 'manage', row })}
          className="block max-w-full truncate rounded-sm text-left text-body font-medium text-fg underline-offset-2 hover:underline"
        >
          {row.name}
        </button>
        <span className="tabular block text-micro text-fg-subtle">{row.matricNumber}</span>
      </span>
      <span className="col-start-1 min-w-0 truncate text-micro text-fg-subtle lg:col-start-auto lg:text-caption lg:text-fg-muted">
        {row.email}
      </span>
      <span className="tabular hidden text-caption text-fg-muted lg:block">
        {row.status === 'pending' && now
          ? now.getTime() - new Date(row.createdAt).getTime() < 60_000
            ? 'Just now'
            : `${waitingFor(row.createdAt, now)} ago`
          : formatDate(row.createdAt)}
      </span>
      <span className="col-start-2 row-span-2 row-start-1 justify-self-end lg:col-start-auto lg:row-span-1 lg:row-start-auto lg:justify-self-start">
        <StatusLabel glyph={state.glyph} tone={state.tone}>
          {state.text}
        </StatusLabel>
      </span>
      <span className="col-span-2 flex gap-2 lg:col-span-1 lg:justify-self-end">
        {row.status === 'pending' ? (
          <>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onOpen({ kind: 'note', row, action: 'reject' })}
              aria-label={`Reject ${row.name}`}
              disabled={busy}
            >
              Reject
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onApprove(row)} aria-label={`Approve ${row.name}`} loading={busy}>
              Approve
            </Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => onOpen({ kind: 'manage', row })} aria-label={`Manage ${row.name}`}>
            Manage
          </Button>
        )}
      </span>
    </li>
  );
}

function Accounts() {
  const services = useServices();
  const toast = useToast();
  const announce = useAnnounce();
  const { status, q, page: pageNumber, set, onSearch } = useListParams(parseAccountStatus, 'pending');
  const page = usePage(status, q, (pageNumber - 1) * PAGE_SIZE);
  // The header counts every sign-up, whatever the search.
  const waitingPage = useLive<AccountPage>((s, l) => s.adminAccounts.watchList({ status: 'pending', q: '', offset: 0, limit: 1 }, l));
  const waiting = waitingPage.status === 'ready' ? waitingPage.data.counts.pending : undefined;
  const now = useNow(60_000);
  const [drawer, setDrawer] = useState<AccountDrawerState>();
  const [approving, setApproving] = useState<string>();
  const [changed, setChanged] = useState(0);

  // A decided row leaves its tab together with the button that had focus. Put focus in the search box.
  // This parent effect runs after the Dialog's own close effect.
  useEffect(() => {
    if (changed > 0) document.getElementById(SEARCH_ID)?.focus();
  }, [changed]);

  async function approve(row: AccountRow) {
    setApproving(row.id);
    try {
      await services.adminAccounts.approve(row.id);
      const done = `${row.name} is approved and can sign in.`;
      toast({ message: done });
      announce(done);
      setChanged((n) => n + 1);
    } catch (caught) {
      const message = errorMessage(caught);
      toast({ message });
      announce(message, { politeness: 'assertive' });
    } finally {
      setApproving(undefined);
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-title font-semibold">Student accounts</h1>
          <p className="mt-1 text-caption text-fg-muted">
            {waiting !== undefined ? (
              waiting > 0 ? (
                <>
                  <span className="tabular">{waiting}</span> {waiting === 1 ? 'sign-up' : 'sign-ups'} waiting for approval
                </>
              ) : (
                'No sign-ups waiting'
              )
            ) : (
              ' '
            )}
          </p>
        </div>
        <Button icon="plus" onClick={() => setDrawer({ kind: 'create' })}>
          Add student
        </Button>
      </div>

      <div className="flex min-w-0 flex-col-reverse gap-3 border-b border-border lg:flex-row lg:items-end lg:justify-between">
        <Tabs
          label="Account status"
          panelId="accounts-panel"
          value={status}
          onChange={(next) => set({ status: next, page: 1 })}
          items={TABS.map((t) => ({ value: t, label: ACCOUNT_TAB_LABEL[t], count: page?.counts[t] }))}
        />
        <div className="pb-3 lg:pb-2">
          <SearchBox id={SEARCH_ID} label="Search by name, matric number or email" placeholder="Search name, matric or email" value={q} onChange={onSearch} />
        </div>
      </div>

      <section
        id="accounts-panel"
        role="tabpanel"
        aria-labelledby={`accounts-panel-tab-${status}`}
        aria-busy={page ? !page.settled : true}
        className="overflow-hidden rounded-lg border border-border bg-surface"
      >
        <div
          aria-hidden="true"
          className={cn('hidden gap-x-4 border-b border-border px-6 py-2.5 text-micro font-medium text-fg-subtle lg:grid', GRID)}
        >
          <span>Student</span>
          <span>Email</span>
          <span>{status === 'pending' ? 'Signed up, oldest first' : 'Signed up'}</span>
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
              Search looks at names, matric numbers and emails.
            </EmptyState>
          ) : (
            <EmptyState title={EMPTY[status]} className="py-12" />
          )
        ) : (
          <>
            <ul className={cn('divide-y divide-border transition-opacity', !page.settled && 'opacity-60')}>
              {page.items.map((row) => (
                <Row
                  key={row.id}
                  row={row}
                  now={now}
                  busy={approving === row.id}
                  onOpen={setDrawer}
                  onApprove={(r) => void approve(r)}
                />
              ))}
            </ul>
            <Pager offset={page.offset} shown={page.items.length} total={page.total} onPage={(n) => set({ page: n })} />
          </>
        )}
      </section>

      <AccountDrawer
        state={drawer}
        onChange={setDrawer}
        onClose={(result) => {
          setDrawer(undefined);
          if (result === 'changed') setChanged((n) => n + 1);
        }}
      />
    </div>
  );
}

export function AccountsScreen() {
  return (
    <AdminFrame>
      <Accounts />
    </AdminFrame>
  );
}
