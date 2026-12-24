'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { cn } from '@/lib/cn';
import type {
  DevApplicationState,
  DevControls,
  DevDataSize,
  DevLocationMode,
  DevNetworkMode,
  DevSnapshot,
  DevTicketState,
} from '@/services/contracts';
import type { ServiceState, SpeakerState } from '@/domain/types';
import { useServices } from '@/services/react';

interface OptionsProps<V extends string | number> {
  label: string;
  options: readonly { value: V; label: string }[];
  value?: V;
  onPick: (value: V) => void;
  disabled?: boolean;
}

function Options<V extends string | number>({ label, options, value, onPick, disabled }: OptionsProps<V>) {
  return (
    <fieldset disabled={disabled} className="disabled:opacity-40">
      <legend className="mb-2 text-micro text-fg-subtle">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              aria-pressed={value === undefined ? undefined : active}
              onClick={() => onPick(option.value)}
              className={cn(
                'h-8 rounded-sm border px-2.5 text-micro font-medium transition-colors duration-(--dur-fast)',
                active
                  ? 'border-primary bg-primary text-fg-inverse'
                  : 'border-border-strong text-fg hover:bg-surface-hover',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const TICKET_STATES: { value: DevTicketState; label: string }[] = [
  { value: 'none', label: 'No ticket' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'almost', label: 'Almost' },
  { value: 'called', label: 'Called' },
  { value: 'called_again', label: 'Called again' },
  { value: 'served', label: 'Served' },
  { value: 'missed', label: 'Missed' },
  { value: 'cancelled_left', label: 'Left' },
  { value: 'cancelled_closed', label: 'Queue closed' },
];

const APPLICATION_STATES: { value: DevApplicationState; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'more_info', label: 'More info' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'revoked', label: 'Revoked' },
];

const SERVICE_STATES: { value: ServiceState; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'paused', label: 'Paused' },
  { value: 'closed', label: 'Closed' },
];

const NETWORK: { value: DevNetworkMode; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'slow', label: 'Slow 3G' },
  { value: 'flaky', label: '20% errors' },
  { value: 'offline', label: 'Offline' },
];

const LOCATIONS: { value: DevLocationMode; label: string }[] = [
  { value: 'cafeteria', label: 'At the cafeteria' },
  { value: 'far', label: '2 km away' },
  { value: 'vague', label: 'Weak GPS' },
  { value: 'denied', label: 'Permission denied' },
  { value: 'real', label: 'Real device' },
];

const SIZES: { value: DevDataSize; label: string }[] = [
  { value: 'empty', label: 'Empty' },
  { value: 'normal', label: '~13 waiting' },
  { value: 'busy', label: '300 waiting' },
];

const SPEAKER: { value: SpeakerState; label: string }[] = [
  { value: 'online', label: 'Online' },
  { value: 'failing', label: 'Failing' },
  { value: 'offline', label: 'Offline' },
];

const SPEEDS = [
  { value: 1, label: '1×' },
  { value: 10, label: '10×' },
] as const;

function Panel({ dev, pathname }: { dev: DevControls; pathname: string }) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<DevSnapshot>();
  useEffect(() => dev.watch(setSnapshot), [dev]);
  if (!snapshot) return null;
  const persona = dev.personas.find((p) => p.id === snapshot.personaId);
  const notStudent = persona?.role !== 'student';
  const first = (label: string) => label.split(' ')[0] ?? label;
  const reviewing = /^\/admin\/applications\/([^/]+)$/.exec(pathname)?.[1];

  return (
    <div className="grid gap-5">
      {reviewing ? (
        <div className="grid gap-2">
          <p className="text-micro font-medium text-fg-subtle">This application (as Tolu Okafor, the second admin)</p>
          <Button variant="secondary" size="sm" onClick={() => dev.decideAsOtherAdmin(reviewing)}>
            Another admin approves it now
          </Button>
        </div>
      ) : null}
      <Options
        label="Student (this tab only)"
        options={[
          { value: '', label: 'Signed out' },
          ...dev.personas.filter((p) => p.role === 'student').map((p) => ({ value: p.id, label: first(p.label) })),
        ]}
        value={snapshot.personaId ?? ''}
        onPick={(id) => dev.signInAs(id || null)}
      />
      <Options
        label="Staff (this tab only)"
        options={dev.personas
          .filter((p) => p.role !== 'student')
          .map((p) => ({ value: p.id, label: `${first(p.label)} · ${p.role === 'admin' ? 'admin' : 'attendant'}` }))}
        value={snapshot.personaId ?? ''}
        onPick={(id) => dev.signInAs(id)}
      />
      <div className="grid gap-2">
        <p className="text-micro font-medium text-fg-subtle">
          Browser sign-in{' '}
          {snapshot.sessionExpiresAt
            ? `ends ${new Date(snapshot.sessionExpiresAt).toLocaleString()} if not opened`
            : 'none (a tab persona above never expires)'}
        </p>
        <Button variant="secondary" size="sm" onClick={dev.ageSession} disabled={!snapshot.sessionExpiresAt}>
          Pretend it wasn’t opened since
        </Button>
      </div>
      <Options label="Ticket (simulates the attendant)" options={TICKET_STATES} onPick={dev.setTicketState} disabled={notStudent} />
      <Options
        label="Priority application (simulates the administrator)"
        options={APPLICATION_STATES}
        onPick={dev.setApplicationState}
        disabled={notStudent}
      />
      <Options label="Queue" options={SERVICE_STATES} value={snapshot.serviceState} onPick={dev.setServiceState} />
      <Options label="Speaker" options={SPEAKER} value={snapshot.speaker} onPick={dev.setSpeaker} />
      <Options label="Network" options={NETWORK} value={snapshot.network} onPick={dev.setNetwork} />
      <Options label="This device’s location (check-in)" options={LOCATIONS} value={snapshot.location} onPick={dev.setLocation} />
      <Button variant="secondary" size="sm" onClick={() => router.push(`/check-in?code=${dev.currentCheckInCode()}`)}>
        Open check-in as if the QR was scanned
      </Button>
      <Options
        label={`Waiting now: ${snapshot.waiting.general} general · ${snapshot.waiting.priority} priority`}
        options={SIZES}
        value={snapshot.dataSize}
        onPick={dev.setDataSize}
      />
      <Options label="Simulation speed" options={SPEEDS} value={snapshot.clockSpeed} onPick={dev.setClockSpeed} />
      <Button variant="danger" size="sm" onClick={dev.reset}>
        Reset all mock data
      </Button>
    </div>
  );
}

/** Development-only: switch person and force every state. Not rendered in production. */
export function DevPanel() {
  const { dev } = useServices();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const staffPage = /^\/(attendant|admin|staff)/.test(pathname);
  // Alt+Shift+D also opens the panel when a full-screen modal makes the button inert.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey && event.shiftKey && event.code === 'KeyD') setOpen((o) => !o);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  if (!dev) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Development controls (Alt+Shift+D)"
        className={cn(
          'fixed z-(--z-devtools) flex h-10 items-center rounded-full border border-border-strong bg-bg-shell px-3.5 text-micro font-semibold tracking-wide text-fg opacity-70 hover:opacity-100 focus-visible:opacity-100',
          // Staff pages keep their own actions top right, so the button sits bottom left there.
          staffPage ? 'bottom-2 left-2' : 'top-16 right-2',
        )}
      >
        DEV
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} variant="sheet" title="Development controls">
        <Panel dev={dev} pathname={pathname} />
      </Dialog>
    </>
  );
}
