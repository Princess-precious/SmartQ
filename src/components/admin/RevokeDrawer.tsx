'use client';

import { useEffect, useState } from 'react';
import { useAnnounce } from '@/components/ui/Announcer';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Textarea } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { RULES } from '@/domain/rules';
import { errorMessage } from '@/services/errorCopy';
import { isServiceError } from '@/services/errors';
import { useServices } from '@/services/react';

export interface RevokeTarget {
  code: string;
  studentName: string;
  matricNumber: string;
}

/** Revoke one code with a student-facing reason. Used from the codes list and the review page. */
export function RevokeDrawer({
  target,
  onClose,
}: {
  target: RevokeTarget | undefined;
  /** `revoked` is true when the code was revoked, false when the drawer was cancelled. */
  onClose: (revoked: boolean) => void;
}) {
  const services = useServices();
  const toast = useToast();
  const announce = useAnnounce();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  // Start in the reason box once the dialog (a child) has opened.
  useEffect(() => {
    if (target) document.querySelector<HTMLElement>('[name="revoke-reason"]')?.focus();
  }, [target]);

  function close() {
    if (pending) return;
    setError(undefined);
    onClose(false);
  }

  async function submit() {
    if (!target) return;
    if (reason.trim().length < RULES.minAdminMessage) {
      setError(`Explain why in at least ${RULES.minAdminMessage} characters. The student reads this.`);
      document.querySelector<HTMLElement>('[name="revoke-reason"]')?.focus();
      return;
    }
    setPending(true);
    try {
      await services.adminCodes.revoke(target.code, { reason: reason.trim() });
      const done = `Code revoked. ${target.studentName} has been told why.`;
      toast({ message: done });
      announce(done);
      setReason('');
      setError(undefined);
      onClose(true);
    } catch (caught) {
      // Already revoked or expired elsewhere: the list shows the new state; say so plainly.
      const message =
        isServiceError(caught) && caught.code === 'invalid_state'
          ? 'This code is no longer active, so there is nothing to revoke.'
          : errorMessage(caught);
      toast({ message });
      announce(message, { politeness: 'assertive' });
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      variant="side"
      open={target !== undefined}
      onClose={close}
      dismissible={!pending}
      title="Revoke priority code"
      description={target ? `${target.studentName} · ${target.matricNumber} · ${target.code}` : undefined}
      actions={
        <>
          <Button variant="secondary" onClick={close} disabled={pending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => void submit()} loading={pending}>
            Revoke code
          </Button>
        </>
      }
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="grid gap-5"
      >
        <ul className="grid gap-1.5 text-caption text-fg-muted">
          <li>The code stops working straight away.</li>
          <li>If the student is waiting in the priority queue, they move to the general queue and keep their place by join time.</li>
          <li>They can apply again.</li>
        </ul>
        <Textarea
          name="revoke-reason"
          label="Reason"
          hint="Shown to the student as written. Don't repeat medical details."
          maxLength={600}
          value={reason}
          error={error}
          onChange={(e) => {
            setReason(e.target.value);
            setError(undefined);
          }}
        />
        <div>
          <p className="text-micro font-medium text-fg-subtle">The student will see</p>
          <div className="mt-2 rounded-md border border-border border-l-2 border-l-danger bg-surface-sunken p-4 text-caption">
            <p className="font-medium text-fg">Your priority code was revoked</p>
            <p className="mt-1 whitespace-pre-line text-fg-muted">{reason.trim() || 'Your reason appears here.'}</p>
          </div>
        </div>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  );
}
