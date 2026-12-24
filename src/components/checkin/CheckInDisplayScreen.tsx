'use client';

import { useEffect, useState } from 'react';
import { Wordmark } from '@/components/student/Wordmark';
import { RequireStaff } from '@/components/staff/RequireStaff';
import { Banner } from '@/components/ui/Banner';
import { Skeleton } from '@/components/ui/Feedback';
import { useNow } from '@/lib/useNow';
import type { CheckInDisplay } from '@/services/contracts';
import { errorMessage } from '@/services/errorCopy';
import { usePublicService, useServices } from '@/services/react';
import { QrCode } from './QrCode';

/** "K7M 2QX": easier to read off a screen and type. */
const spaced = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;

function Display() {
  const services = useServices();
  const service = usePublicService();
  const now = useNow(1000);
  const [display, setDisplay] = useState<CheckInDisplay>();
  const [error, setError] = useState<string>();
  useEffect(
    () =>
      services.checkIn.watchDisplay(
        (d) => {
          setDisplay(d);
          setError(undefined);
        },
        (e) => setError(errorMessage(e)),
      ),
    [services],
  );

  const left = display && now ? Math.max(0, Math.ceil((new Date(display.changesAt).getTime() - now.getTime()) / 1000)) : undefined;
  const closed = service.status === 'ready' && service.data.state === 'closed';

  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-10 text-center">
      <Wordmark href="/attendant" />
      <div>
        <h1 className="text-title-lg font-bold">Scan to join the queue</h1>
        <p className="mt-2 text-body-lg text-fg-muted">Use your phone camera or Scan in the SmartQ app. You must be here.</p>
      </div>
      {error ? (
        <Banner tone="danger" role="alert" className="max-w-md text-left">
          {error}
        </Banner>
      ) : closed ? (
        <Banner tone="info" className="max-w-md text-left" title="The queue is closed">
          Scanning works again when the queue opens.
        </Banner>
      ) : null}
      <div data-surface="paper" className="w-full max-w-[min(80vh,30rem)] rounded-2xl bg-surface p-5 text-fg shadow-lg sm:p-7">
        {display && typeof window !== 'undefined' ? (
          <QrCode
            value={`${window.location.origin}${display.path}`}
            label={`Check-in QR code. Code ${display.code.split('').join(' ')}`}
            className="mx-auto block aspect-square w-full"
          />
        ) : (
          <Skeleton className="aspect-square w-full" />
        )}
        <p className="mt-4 text-caption text-fg-muted">Camera not working? Type this code in the app</p>
        <p className="tabular mt-1 text-title-lg font-bold tracking-[0.2em]" aria-live="off">
          {display ? spaced(display.code) : ' '}
        </p>
      </div>
      <div className="w-full max-w-md" aria-hidden="true">
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-sunken">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-1000 ease-linear"
            style={{ width: display && left !== undefined ? `${(left / display.rotateSeconds) * 100}%` : '0%' }}
          />
        </div>
        <p className="tabular mt-2 text-micro text-fg-subtle">
          {left !== undefined ? `New code in ${left} s · photos of old codes stop working` : ' '}
        </p>
      </div>
    </main>
  );
}

/** For the screen at the cafeteria entrance. Any attendant or administrator can open it. */
export function CheckInDisplayScreen() {
  return (
    <RequireStaff role={['attendant', 'admin']} fallback={<div className="min-h-dvh" />}>
      <Display />
    </RequireStaff>
  );
}
