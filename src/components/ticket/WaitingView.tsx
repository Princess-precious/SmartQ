'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useAnnounce } from '@/components/ui/Announcer';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { ControlBar } from '@/components/ui/ControlBar';
import { Dialog } from '@/components/ui/Dialog';
import { Figure } from '@/components/ui/Figure';
import { KeyValue, KeyValueRow } from '@/components/ui/KeyValue';
import { isAlmostTurn } from '@/domain/queue';
import type { CurrentTicket, Position } from '@/domain/types';
import { formatTime, formatWait, type FigurePart } from '@/lib/format';
import { useConnection } from '@/services/react';
import { Dial, type DialState } from './Dial';
import { useWakeLock } from './alerts';

interface WaitingViewProps {
  current: CurrentTicket & { position: Position };
  alertsOn: boolean;
  onAlerts: (on: boolean) => void;
  onLeave: () => void;
  leaving: boolean;
}

/** Font size (in % of the dial) that fits the text inside the bezel's ~56% opening. */
export function dialFigureSize(parts: FigurePart[]): number {
  const part = parts[0];
  if (!part) return 19;
  // Bold tabular digits ≈ 0.6em; prefix and unit are 0.42em text ≈ 0.23em per letter.
  const em = part.value.length * 0.6 + ((part.prefix?.length ?? 0) + (part.unit?.length ?? 0)) * 0.23 + 0.3;
  return Math.round(Math.min(19, 54 / em) * 10) / 10;
}

function aheadText(ahead: number) {
  if (ahead === 0) return "You're next";
  return `${ahead} ${ahead === 1 ? 'person' : 'people'} ahead`;
}

/** The waiting ticket: the bezel dial with the wait inside, from reference image 2. */
export function WaitingView({ current, alertsOn, onAlerts, onLeave, leaving }: WaitingViewProps) {
  const { ticket, position } = current;
  const connection = useConnection();
  const announce = useAnnounce();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [details, setDetails] = useState(false);

  const stale = connection?.state === 'offline' || connection?.state === 'reconnecting';
  const paused = position.wait.kind === 'paused';
  const almost = !paused && isAlmostTurn(position.ahead);
  const state: DialState = stale ? 'stale' : paused ? 'paused' : almost ? 'almost' : 'waiting';
  const progress = position.aheadAtJoin === 0 ? 1 : (position.aheadAtJoin - position.ahead) / position.aheadAtJoin;
  const wait = formatWait(position.wait);

  useWakeLock(almost);

  // Announce movement politely, at most every 30 s; "almost" once, right away.
  const wasAlmost = useRef(almost);
  useEffect(() => {
    if (almost && !wasAlmost.current) {
      announce(`Almost your turn. ${aheadText(position.ahead)}. Head toward the counters.`);
    } else {
      announce(`${aheadText(position.ahead)}. Estimated wait ${wait.spoken}.`, { key: 'position', throttleMs: 30_000 });
    }
    wasAlmost.current = almost;
  }, [position.ahead, almost, wait.spoken, announce]);

  return (
    <>
      {almost ? (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-(image:--gradient-approach) animate-fade-in" />
      ) : null}

      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-title-sm font-medium">
          {almost ? 'Almost your turn' : paused ? 'Queue paused' : 'You’re in the queue'}
        </h1>
        <p className="tabular text-caption text-fg-muted">
          <span className="sr-only">Ticket </span>
          {ticket.number}
          <span className="text-fg-subtle"> · {ticket.queue === 'priority' ? 'Priority' : 'General'}</span>
        </p>
      </div>

      {ticket.movedToGeneral && ticket.queue === 'general' ? (
        <Banner tone="warning" title="You're now in the general queue">
          Your priority code was revoked, so your ticket moved to the general queue. You keep your place by the time you
          joined. Open Priority access to see why.
        </Banner>
      ) : null}

      {paused ? (
        <Banner tone="warning" icon="pause" title="Serving is paused">
          {position.wait.kind === 'paused' && position.wait.reason === 'no_counters'
            ? 'No counter is serving right now. Your place is kept, and the wait updates when a counter opens.'
            : 'The cafeteria paused the queue for a moment. Your place is kept.'}
        </Banner>
      ) : null}

      <Dial progress={progress} state={state}>
        <p className="text-micro text-fg-muted">{paused ? 'Wait' : 'Estimated wait'}</p>
        {/* Sized to the dial (cqw), not the viewport, so it always fits inside the bezel. */}
        <Figure
          animate
          parts={wait.parts}
          spoken={wait.spoken}
          className="mt-1 [&_.figure]:text-[length:var(--dial-figure)]"
          style={{ '--dial-figure': `${dialFigureSize(wait.parts)}cqw` } as CSSProperties}
        />
        <p className="tabular mt-2 text-body font-medium">{position.ahead === 0 ? 'Stay close' : aheadText(position.ahead)}</p>
      </Dial>

      <p className="text-center text-body text-fg-muted">
        {stale ? (
          <>Offline · showing what we knew at {formatTime(position.computedAt)}</>
        ) : almost ? (
          <>Head toward the counters. We&apos;ll alert you when you&apos;re called.</>
        ) : (
          <>
            Joined at {formatTime(ticket.joinedAt)}. Keep this page open
            {alertsOn ? ' — alerts are on.' : ', or turn on alerts.'}
          </>
        )}
      </p>

      <ControlBar
        label="Ticket actions"
        start={{ icon: 'x', label: 'Leave', onClick: () => setConfirmLeave(true), loading: leaving }}
        primary={{
          icon: alertsOn ? 'speaker' : 'speaker-off',
          label: alertsOn ? 'Alerts on. Turn off sound and vibration' : 'Turn on sound and vibration',
          onClick: () => onAlerts(!alertsOn),
        }}
        end={{ icon: 'info', label: 'Details', onClick: () => setDetails(true) }}
        className="sticky bottom-[max(env(safe-area-inset-bottom),1rem)] mt-auto"
      />
      <p className="sr-only" aria-live="polite">{alertsOn ? 'Alerts are on' : 'Alerts are off'}</p>

      <Dialog
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        title="Leave the queue?"
        description={
          position.ahead > 0
            ? `You'll give up your place with ${aheadText(position.ahead).toLowerCase()}. If you join again, you start at the back.`
            : "You're next. If you leave and join again, you start at the back."
        }
        actions={
          <>
            <Button variant="ghost" onClick={() => setConfirmLeave(false)}>
              Stay in queue
            </Button>
            <Button
              variant="danger-solid"
              onClick={() => {
                setConfirmLeave(false);
                onLeave();
              }}
            >
              Leave queue
            </Button>
          </>
        }
      />

      <Dialog open={details} onClose={() => setDetails(false)} variant="sheet" title={`Ticket ${ticket.number}`}>
        <KeyValueRow>
          <KeyValue label="Queue" value={ticket.queue === 'priority' ? 'Priority' : 'General'} />
          <KeyValue label="Joined" value={formatTime(ticket.joinedAt)} />
          <KeyValue label="Ahead when you joined" value={position.aheadAtJoin} />
          <KeyValue label="Ahead now" value={position.ahead} />
          <KeyValue label="Estimated wait" value={wait.spoken} />
        </KeyValueRow>
        <p className="mt-4 text-caption text-fg-muted">
          The estimate is a range based on how fast the counters served the last 20 people. Priority tickets are called
          more often, so it can move.
        </p>
      </Dialog>
    </>
  );
}
