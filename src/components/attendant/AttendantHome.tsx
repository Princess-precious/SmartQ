'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { RequireStaff } from '@/components/staff/RequireStaff';
import { ATTENDANT_TABS, StaffShell } from '@/components/staff/StaffShell';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import type { Counter, Me } from '@/domain/types';
import { errorMessage } from '@/services/errorCopy';
import { useLive, useMe, useServices } from '@/services/react';
import { ChooseCounter } from './ChooseCounter';
import { Console } from './Console';

function Shell({ counter, children }: { counter?: Counter; children: React.ReactNode }) {
  return (
    <StaffShell
      area="Attendant"
      home="/attendant"
      tabs={ATTENDANT_TABS}
      meta={counter ? <span className="tabular">Counter {counter.label}</span> : undefined}
    >
      {children}
    </StaffShell>
  );
}

function Loading() {
  return (
    <Shell>
      <div className="grid gap-3 lg:grid-cols-12">
        <Skeleton className="h-80 lg:col-span-7" />
        <Skeleton className="h-80 lg:col-span-5" />
      </div>
    </Shell>
  );
}

function Home({ me }: { me: Me }) {
  const services = useServices();
  const router = useRouter();
  const toast = useToast();
  const counters = useLive<Counter[]>((s, l) => s.counters.watchList(l));
  const [changing, setChanging] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const mine = counters.status === 'ready' ? counters.data.find((c) => c.attendant?.id === me.id) : undefined;

  // After choosing a counter the drawer closes; land focus on what changed.
  useEffect(() => {
    if (mine?.id) document.getElementById('counter-title')?.focus();
  }, [mine?.id]);

  if (counters.status === 'loading') return <Loading />;

  async function signOut() {
    router.replace('/staff/sign-in');
    try {
      await services.auth.signOut();
    } catch (error) {
      toast({ message: errorMessage(error) });
    }
  }

  async function release() {
    if (!mine) return;
    setReleasing(true);
    try {
      await services.counters.release(mine.id);
    } catch (error) {
      toast({ message: errorMessage(error) });
    } finally {
      setReleasing(false);
    }
  }

  return (
    <Shell counter={mine}>
      {mine ? (
        <Console counter={mine} onChangeCounter={() => setChanging(true)} onRelease={release} releasing={releasing} />
      ) : (
        <EmptyState title="Choose a counter to start serving">
          Students are sent to the counter you choose.
        </EmptyState>
      )}
      <ChooseCounter
        // Remount when opened so the picked counter starts from the current state.
        key={`${!mine}-${changing}`}
        open={!mine || changing}
        counters={counters.data}
        meId={me.id}
        onClose={mine ? () => setChanging(false) : undefined}
        onSignOut={signOut}
      />
    </Shell>
  );
}

export function AttendantHome() {
  return (
    <RequireStaff role="attendant" fallback={<Loading />}>
      <Signed />
    </RequireStaff>
  );
}

function Signed() {
  const me = useMe();
  return me.status === 'ready' && me.data ? <Home me={me.data} /> : <Loading />;
}
