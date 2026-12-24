'use client';

import { RequireStudent } from '@/components/student/RequireStudent';
import { FocusPage } from '@/components/student/templates';
import { OfflineNoData } from '@/components/system/OfflineNoData';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { RULES } from '@/domain/rules';
import { errorMessage } from '@/services/errorCopy';
import { useState } from 'react';
import { useConnection, useCurrentTicket, useServices } from '@/services/react';
import { EndState } from './EndStates';
import { MomentTakeover } from './MomentTakeover';
import { WaitingView } from './WaitingView';
import { useAlertsPreference } from './alerts';

function Loading() {
  return (
    <FocusPage>
      <Skeleton className="h-6 w-40" />
      <Skeleton className="mx-auto aspect-square w-full max-w-[22.5rem] rounded-full" />
    </FocusPage>
  );
}

function Ticket() {
  const current = useCurrentTicket();
  const connection = useConnection();
  const toast = useToast();
  const [alertsOn, setAlertsOn] = useAlertsPreference();
  const services = useServices();
  const [leaving, setLeaving] = useState(false);

  if (current.status === 'loading') {
    if (connection?.state === 'offline') {
      return (
        <FocusPage>
          <OfflineNoData onRetry={() => location.reload()} />
        </FocusPage>
      );
    }
    return <Loading />;
  }

  const data = current.data;
  if (data?.ticket.status === 'waiting' && data.position) {
    const id = data.ticket.id;
    return (
      <FocusPage>
        <WaitingView
          current={{ ...data, position: data.position }}
          alertsOn={alertsOn}
          onAlerts={setAlertsOn}
          leaving={leaving}
          onLeave={async () => {
            setLeaving(true);
            try {
              await services.tickets.leave(id);
            } catch (error) {
              toast({ message: errorMessage(error) });
              return;
            } finally {
              setLeaving(false);
            }
            toast({
              message: 'You left the queue.',
              durationMs: RULES.leaveUndoMs,
              action: {
                label: 'Undo',
                onClick: async () => {
                  try {
                    await services.tickets.restore(id);
                    toast({ message: "You're back in your place." });
                  } catch {
                    toast({ message: "Too late to undo. You can join again at the back." });
                  }
                },
              },
            });
          }}
        />
      </FocusPage>
    );
  }

  if (data?.ticket.status === 'called') {
    return (
      <>
        <FocusPage>
          <p className="text-body text-fg-muted">Ticket {data.ticket.number} is being called.</p>
        </FocusPage>
        <MomentTakeover ticket={data.ticket} alertsOn={alertsOn} />
      </>
    );
  }

  if (data) return <EndState ticket={data.ticket} />;

  return (
    <FocusPage>
      <EmptyState title="You're not in the queue" action={<ButtonLink href="/scan" size="lg">Scan to join</ButtonLink>}>
        Scan the QR code at the cafeteria to get a number. We&apos;ll alert you when it&apos;s your turn.
      </EmptyState>
    </FocusPage>
  );
}

export function TicketScreen() {
  return (
    <RequireStudent fallback={<Loading />}>
      <Ticket />
    </RequireStudent>
  );
}
