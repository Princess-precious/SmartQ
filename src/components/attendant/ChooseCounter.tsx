'use client';

import { useState } from 'react';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { ChoiceList } from '@/components/ui/ChoiceList';
import { Dialog } from '@/components/ui/Dialog';
import type { Counter } from '@/domain/types';
import { errorMessage } from '@/services/errorCopy';
import { useServices } from '@/services/react';

interface ChooseCounterProps {
  open: boolean;
  counters: Counter[];
  meId: string;
  /** Absent on first visit: an attendant must pick a counter before serving. */
  onClose?: () => void;
  onSignOut: () => void;
}

/** Which service point am I running? The count of open counters feeds every wait estimate. */
export function ChooseCounter({ open, counters, meId, onClose, onSignOut }: ChooseCounterProps) {
  const services = useServices();
  const mine = counters.find((c) => c.attendant?.id === meId);
  const firstFree = counters.find((c) => !c.attendant);
  const [picked, setPicked] = useState<string | undefined>(mine?.id ?? firstFree?.id);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const choice = counters.find((c) => c.id === picked);
  // Someone else took the picked counter meanwhile: the list shows it as taken.
  const takenMeanwhile = choice?.attendant && choice.attendant.id !== meId;

  async function start() {
    if (!picked) return;
    setPending(true);
    setError(undefined);
    try {
      await services.counters.claim(picked);
      onClose?.();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      variant="side"
      title={mine ? 'Change counter' : 'Choose your counter'}
      description="Students are told which counter to go to, and wait times depend on how many counters are open."
      onClose={() => onClose?.()}
      dismissible={!!onClose && !pending}
      actions={
        <>
          {onClose ? (
            <Button variant="secondary" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
          ) : (
            <Button variant="ghost" onClick={onSignOut} disabled={pending}>
              Sign out
            </Button>
          )}
          <Button onClick={start} loading={pending} disabled={!choice || !!takenMeanwhile || choice.id === mine?.id}>
            {choice ? `Start serving at Counter ${choice.label}` : 'Start serving'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {error ? (
          <Banner tone="danger" role="alert">
            {error}
          </Banner>
        ) : null}
        {!firstFree && !mine ? (
          <Banner tone="warning">Every counter is taken. Ask a colleague to hand one back.</Banner>
        ) : null}
        <ChoiceList
          legend="Counter"
          name="counter"
          value={picked}
          onChange={setPicked}
          options={counters.map((c) => ({
            value: c.id,
            label: `Counter ${c.label}`,
            disabled: !!c.attendant && c.attendant.id !== meId,
            description:
              c.attendant?.id === meId ? 'You are serving here' : c.attendant ? `Taken by ${c.attendant.name}` : 'Free',
          }))}
        />
      </div>
    </Dialog>
  );
}
