'use client';

import { useState } from 'react';
import { useAnnounce } from '@/components/ui/Announcer';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { StatusLabel } from '@/components/ui/StatusLabel';
import { useToast } from '@/components/ui/Toast';
import type { Announcement, Counter, SpeakerStatus } from '@/domain/types';
import { formatTime } from '@/lib/format';
import { formatElapsed } from '@/lib/staff';
import { useNow } from '@/lib/useNow';
import { errorMessage } from '@/services/errorCopy';
import { useLive, useMe, useServices } from '@/services/react';
import { AttendantFrame, useReadOnly } from './AttendantFrame';

const KIND: Record<Announcement['kind'], string> = {
  call: 'Call',
  call_again: 'Call again',
  test: 'Test',
  retry: 'Replay',
};

export function speakerState(speaker: SpeakerStatus) {
  if (speaker.state === 'offline') return { glyph: 'pending' as const, tone: 'neutral' as const, text: 'Offline' };
  if (speaker.state === 'failing') return { glyph: 'alert' as const, tone: 'danger' as const, text: 'Connected, not playing' };
  return { glyph: 'live' as const, tone: 'success' as const, text: 'Online' };
}

function Speaker() {
  const readOnly = useReadOnly();
  const services = useServices();
  const toast = useToast();
  const announce = useAnnounce();
  const now = useNow(1000);
  const me = useMe();
  const speaker = useLive<SpeakerStatus>((s, l) => s.devices.watchSpeaker(l));
  const counters = useLive<Counter[]>((s, l) => s.counters.watchList(l));
  const [busy, setBusy] = useState<string>();
  const meId = me.status === 'ready' ? me.data?.id : undefined;
  const mine = counters.status === 'ready' ? counters.data.find((c) => c.attendant?.id === meId) : undefined;

  async function act(id: string, action: () => Promise<Announcement>) {
    setBusy(id);
    try {
      const result = await action();
      announce(result.delivered ? `Played: ${result.text}` : `The speaker didn't play it. ${result.text}`, {
        politeness: result.delivered ? 'polite' : 'assertive',
      });
    } catch (error) {
      toast({ message: errorMessage(error) });
    } finally {
      setBusy(undefined);
    }
  }

  if (speaker.status === 'loading') return <Skeleton className="h-96" />;
  const status = speaker.data;
  const state = speakerState(status);
  const seen = now && status.lastSeenAt ? now.getTime() - Date.parse(status.lastSeenAt) : undefined;

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <section aria-labelledby="speaker-title" data-surface="paper" className="rounded-lg bg-surface p-5 text-fg sm:p-7 lg:col-span-5">
        <p className="text-caption text-fg-muted">Cafeteria speaker</p>
        <h1 id="speaker-title" className="mt-1 text-title font-semibold">
          Speaker
        </h1>
        <StatusLabel className="mt-5" size="title-sm" glyph={state.glyph} tone={state.tone}>
          {state.text}
        </StatusLabel>
        <p className="tabular mt-2 text-body text-fg-muted">
          {status.state === 'offline'
            ? `Last seen ${status.lastSeenAt ? formatTime(status.lastSeenAt) : 'unknown'}.`
            : seen !== undefined
              ? `Last heartbeat ${formatElapsed(seen)} ago.`
              : ' '}
        </p>
        <p className="mt-4 text-body text-fg-muted">
          {status.state === 'online'
            ? 'Calls are announced as you make them.'
            : 'Calls still show on students’ screens and their phones alert them. Call numbers out at the counter until the speaker is back.'}
        </p>
        {readOnly ? (
          <p className="mt-6 text-caption text-fg-muted">
            You’re viewing as an administrator. Attendants send tests and replays from their counters.
          </p>
        ) : (
          <div className="mt-6">
            <Button
              variant="secondary"
              icon="speaker"
              disabled={!mine}
              loading={busy === 'test'}
              onClick={() => mine && act('test', () => services.devices.testAnnouncement(mine.id))}
            >
              Send test announcement
            </Button>
            {!mine ? <p className="mt-2 text-micro text-fg-subtle">Choose a counter on the console to send a test.</p> : null}
          </div>
        )}
      </section>

      <section aria-labelledby="history-title" className="rounded-lg border border-border bg-surface p-5 md:p-6 lg:col-span-7">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="history-title" className="text-body font-medium text-fg">
            Recent announcements
          </h2>
          <span className="text-micro text-fg-subtle">Last 20</span>
        </div>
        {status.history.length === 0 ? (
          <EmptyState title="No announcements yet" className="py-10">
            Each call appears here with whether the speaker played it.
          </EmptyState>
        ) : (
          <ol className="mt-3 divide-y divide-border">
            {status.history.map((item, index) => (
              <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <span className="tabular w-16 shrink-0 text-caption text-fg-subtle">{formatTime(item.at)}</span>
                <span className="min-w-48 flex-1">
                  <span className="block text-body text-fg">{item.text}</span>
                  <span className="block text-micro text-fg-subtle">
                    {KIND[item.kind]} · counter {item.counterLabel}
                  </span>
                </span>
                {item.delivered ? (
                  <StatusLabel className="ml-20 sm:ml-0" glyph="check" tone="success">Played</StatusLabel>
                ) : (
                  <span className="ml-20 flex items-center gap-3 sm:ml-0">
                    <StatusLabel glyph="alert" tone="danger">Not played</StatusLabel>
                    {!readOnly &&
                    item.kind !== 'test' &&
                    // Already played later (history is newest first): nothing left to replay.
                    !status.history.slice(0, index).some((later) => later.delivered && later.text === item.text) ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busy === item.id}
                        aria-label={`Replay: ${item.text}`}
                        onClick={() => act(item.id, () => services.devices.retryAnnouncement(item.id))}
                      >
                        Replay
                      </Button>
                    ) : null}
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

export function SpeakerScreen() {
  return (
    <AttendantFrame>
      <Speaker />
    </AttendantFrame>
  );
}
