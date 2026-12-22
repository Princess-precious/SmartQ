'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { RequireStudent } from '@/components/student/RequireStudent';
import { FormPage } from '@/components/student/templates';
import { Banner } from '@/components/ui/Banner';
import { Button, ButtonLink } from '@/components/ui/Button';
import { ChoiceList } from '@/components/ui/ChoiceList';
import { Skeleton } from '@/components/ui/Feedback';
import { TextInput } from '@/components/ui/Field';
import { isWellFormedPriorityCode, normalizePriorityCode } from '@/domain/priorityCode';
import type { PriorityCode, QueueKind } from '@/domain/types';
import { formatWait } from '@/lib/format';
import { errorMessage } from '@/services/errorCopy';
import { isServiceError } from '@/services/errors';
import { useCurrentTicket, usePublicService, useServices } from '@/services/react';

function Join() {
  const services = useServices();
  const router = useRouter();
  const current = useCurrentTicket();
  const service = usePublicService();
  const [queue, setQueue] = useState<QueueKind>('general');
  const [code, setCode] = useState('');
  const [myCode, setMyCode] = useState<PriorityCode | null>();
  const [codeError, setCodeError] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  const active = current.status === 'ready' && current.data && ['waiting', 'called'].includes(current.data.ticket.status);
  useEffect(() => {
    if (active) router.replace('/ticket');
  }, [active, router]);

  useEffect(() => {
    let live = true;
    services.codes.getMine().then(
      (found) => {
        if (!live) return;
        const usable = found?.status === 'active' ? found : null;
        setMyCode(usable);
        if (usable) {
          setCode(usable.code);
          setQueue('priority');
        }
      },
      () => live && setMyCode(null),
    );
    return () => {
      live = false;
    };
  }, [services]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setCodeError(undefined);
    const normalized = normalizePriorityCode(code);
    if (queue === 'priority' && !isWellFormedPriorityCode(normalized)) {
      setCodeError('Priority codes have 8 letters and numbers, like 7K4M-29QX.');
      document.querySelector<HTMLInputElement>('[name="code"]')?.focus();
      return;
    }
    setPending(true);
    try {
      await services.tickets.join({ queue, priorityCode: queue === 'priority' ? normalized : undefined });
      router.replace('/ticket');
    } catch (caught) {
      setPending(false);
      if (isServiceError(caught) && caught.code === 'already_in_queue') router.replace('/ticket');
      else if (isServiceError(caught) && caught.code.startsWith('code_')) setCodeError(errorMessage(caught));
      else setError(errorMessage(caught));
    }
  }

  if (service.status === 'loading' || myCode === undefined || active) {
    return (
      <FormPage back={{ href: '/', label: 'Queue' }} title="Join the queue">
        <Skeleton className="h-40" />
      </FormPage>
    );
  }

  if (service.data.state === 'closed') {
    return (
      <FormPage back={{ href: '/', label: 'Queue' }} title="The queue is closed">
        <p className="text-body-lg text-fg-muted">It isn&apos;t taking new tickets right now. Check back at the next meal time.</p>
        <ButtonLink href="/" size="lg" fullWidth className="mb-6">Back to the queue</ButtonLink>
      </FormPage>
    );
  }

  const wait = formatWait(service.data.generalWait);

  return (
    <FormPage
      back={{ href: '/', label: 'Queue' }}
      title="Join the queue"
      intro={`About ${wait.spoken} in the general queue right now.`}
    >
      <form noValidate onSubmit={submit} className="grid gap-6 pb-6">
        {error ? <Banner tone="danger" role="alert">{error}</Banner> : null}
        {service.data.state === 'paused' ? (
          <Banner tone="warning" icon="pause" title="Serving is paused">
            You can still join. Your place is kept, and the queue moves again when serving resumes.
          </Banner>
        ) : null}
        <ChoiceList
          legend="Which queue?"
          name="queue"
          value={queue}
          onChange={setQueue}
          options={[
            { value: 'general', label: 'General', description: 'For everyone.' },
            {
              value: 'priority',
              label: 'Priority',
              description: myCode
                ? 'You have an approved priority code.'
                : 'Needs an approved priority code. Priority tickets are called more often.',
            },
          ]}
        />
        {queue === 'priority' ? (
          <TextInput
            name="code"
            label="Priority code"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="tabular tracking-[0.12em]"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            error={codeError}
            hint={myCode ? 'Filled in from your account.' : (
              <>
                No code yet? <Link href="/priority" className="font-medium text-fg underline underline-offset-4">Apply for priority access</Link>.
              </>
            )}
          />
        ) : null}
        <Button type="submit" size="lg" fullWidth loading={pending}>
          {queue === 'priority' ? 'Join the priority queue' : 'Join the general queue'}
        </Button>
      </form>
    </FormPage>
  );
}

export function JoinScreen() {
  return (
    <RequireStudent fallback={<FormPage title="Join the queue"><Skeleton className="h-40" /></FormPage>}>
      <Join />
    </RequireStudent>
  );
}
