'use client';

import { homeFor, isStaff } from '@/lib/roles';
import { FocusPage } from '@/components/student/templates';
import { ButtonLink } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Feedback';
import { Figure } from '@/components/ui/Figure';
import { StatusLabel } from '@/components/ui/StatusLabel';
import type { PublicService } from '@/domain/types';
import { formatTime, formatWait } from '@/lib/format';
import { useCurrentTicket, useMe, usePublicService } from '@/services/react';

function serviceLabel(service: PublicService) {
  if (service.state === 'open') return <StatusLabel glyph="live" tone="success">Serving now</StatusLabel>;
  if (service.state === 'paused') return <StatusLabel glyph="pending" tone="warning">Paused for a moment</StatusLabel>;
  return <StatusLabel glyph="x">Closed</StatusLabel>;
}

/** Where the cafeteria QR code lands: is it worth joining, and how long is it? */
export function Landing() {
  const service = usePublicService();
  const me = useMe();
  const current = useCurrentTicket();

  const signedIn = me.status === 'ready' && !!me.data;
  const active =
    current.status === 'ready' &&
    (current.data?.ticket.status === 'waiting' || current.data?.ticket.status === 'called');
  const closed = service.status === 'ready' && service.data.state === 'closed';

  const staff = me.status === 'ready' && me.data && isStaff(me.data.role) ? me.data : undefined;

  let actions;
  if (staff) {
    actions = (
      <ButtonLink href={homeFor(staff.role)} size="lg" fullWidth>
        {staff.role === 'attendant' ? 'Go to the serving console' : 'Go to staff tools'}
      </ButtonLink>
    );
  } else if (me.status === 'loading' || (signedIn && current.status === 'loading')) {
    actions = <Skeleton className="h-13" />;
  } else if (active) {
    actions = <ButtonLink href="/ticket" size="lg" fullWidth>View your ticket</ButtonLink>;
  } else if (closed) {
    actions = null;
  } else if (signedIn) {
    actions = (
      <>
        <ButtonLink href="/scan" size="lg" fullWidth>Scan to join the queue</ButtonLink>
        <ButtonLink href="/priority" size="lg" variant="ghost" fullWidth>Priority access</ButtonLink>
      </>
    );
  } else {
    actions = (
      <>
        <ButtonLink href="/scan" size="lg" fullWidth>Scan to join the queue</ButtonLink>
        <ButtonLink href="/sign-in" size="lg" variant="ghost" fullWidth>Sign in</ButtonLink>
        <ButtonLink href="/register" size="lg" variant="ghost" fullWidth>Create an account</ButtonLink>
      </>
    );
  }

  return (
    <FocusPage actions={actions}>
      <div>
        <p className="text-caption text-fg-subtle">Clifford University Cafeteria</p>
        <h1 className="mt-1 text-title-lg font-bold">Skip the line. Keep your place.</h1>
      </div>

      {service.status === 'loading' ? (
        <Skeleton className="h-56 rounded-xl" />
      ) : (
        <section data-surface="paper" aria-labelledby="now-title" className="rounded-xl bg-surface p-5 text-fg sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <h2 id="now-title" className="text-title-sm font-medium">Queue now</h2>
            {serviceLabel(service.data)}
          </div>
          {service.data.state === 'closed' ? (
            <div className="mt-6">
              <p className="text-body-lg font-medium">The queue isn&apos;t taking new tickets.</p>
              <p className="mt-1 text-body text-fg-muted">
                {service.data.opensAt
                  ? `It opens again at ${formatTime(service.data.opensAt)}.`
                  : 'Check back at the next meal time.'}
              </p>
            </div>
          ) : (
            <>
              <Figure
                className="mt-6"
                label="Wait if you join now"
                size="lg"
                animate
                parts={formatWait(service.data.generalWait).parts}
                spoken={formatWait(service.data.generalWait).spoken}
              />
              <p className="tabular mt-4 text-body text-fg-muted">
                {service.data.waitingTotal} {service.data.waitingTotal === 1 ? 'person' : 'people'} waiting
                {service.data.closesAt ? ` · closes ${formatTime(service.data.closesAt)}` : ''}
              </p>
            </>
          )}
        </section>
      )}

      <ol className="grid gap-3 text-body text-fg-muted">
        <li><span className="text-fg">1.</span> Join from your phone.</li>
        <li><span className="text-fg">2.</span> Sit down. Watch your place move.</li>
        <li><span className="text-fg">3.</span> We alert you when it&apos;s your turn.</li>
      </ol>
    </FocusPage>
  );
}
