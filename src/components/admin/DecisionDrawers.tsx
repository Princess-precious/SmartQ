'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useAnnounce } from '@/components/ui/Announcer';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { ChoiceList } from '@/components/ui/ChoiceList';
import { Dialog } from '@/components/ui/Dialog';
import { controlClasses, Field, Textarea } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { endOfSemester } from '@/domain/priorityCode';
import { RULES } from '@/domain/rules';
import type { AdminApplication, ApplicationEvent } from '@/domain/types';
import { cn } from '@/lib/cn';
import { formatDate, formatTime } from '@/lib/format';
import { errorMessage } from '@/services/errorCopy';
import { isServiceError } from '@/services/errors';
import { useServices } from '@/services/react';

export type Decision = 'approve' | 'request_info' | 'reject';

const MAX = 600;
const DECIDED: ApplicationEvent['type'][] = ['approved', 'info_requested', 'rejected', 'revoked'];
const VERB: Partial<Record<ApplicationEvent['type'], string>> = {
  approved: 'approved this',
  info_requested: 'asked the student for more information',
  rejected: 'rejected this',
  revoked: 'revoked this',
};

/** Who changed the application after the admin opened the drawer, from its own timeline. */
function changedBy(app: AdminApplication): string {
  const last = [...app.events].reverse().find((e) => DECIDED.includes(e.type) || e.type === 'responded');
  if (!last) return 'This application changed after you opened it.';
  if (last.type === 'responded') return `The student replied at ${formatTime(last.at)}. Close this and read their reply first.`;
  return `${last.actorName ?? 'Another administrator'} ${VERB[last.type] ?? 'decided this'} at ${formatTime(last.at)}.`;
}

function tooShort(text: string) {
  return text.trim().length < RULES.minAdminMessage;
}

/** What the student will read, exactly as stored. */
function Preview({ children }: { children: ReactNode }) {
  return (
    <div className="mt-5">
      <p className="text-micro font-medium text-fg-subtle">The student will see</p>
      <div className="mt-2 rounded-md border border-border bg-surface-sunken p-4 text-caption whitespace-pre-line text-fg-muted">
        {children}
      </div>
    </div>
  );
}

/** "End of the day" for a yyyy-mm-dd picked in the admin's local time. */
function endOfDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 23, 59, 59).toISOString();
}

function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

interface DrawerProps {
  decision: Decision | undefined;
  app: AdminApplication;
  /** The application version when the drawer opened. A newer one means someone acted first. */
  openedVersion: number | undefined;
  onClose: () => void;
}

export function DecisionDrawers({ decision, app, openedVersion, onClose }: DrawerProps) {
  const services = useServices();
  const toast = useToast();
  const announce = useAnnounce();
  const [pending, setPending] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Approve
  // Read the clock once (not on every render): dates only matter to the day.
  const [today] = useState(() => new Date());
  const semester = endOfSemester(today);
  const [validity, setValidity] = useState<'semester' | 'date' | 'none'>('semester');
  const [date, setDate] = useState('');
  // Request information and reject. Kept (not cleared) if a conflict stops the send.
  const [message, setMessage] = useState('');
  const [reason, setReason] = useState('');
  const [nextStep, setNextStep] = useState('');

  const stale = conflict || (openedVersion !== undefined && app.version !== openedVersion);
  // Once someone else has acted, field errors no longer matter: only Close is offered.
  const shown = stale ? {} : errors;
  const tomorrow = localDate(new Date(today.getTime() + 86_400_000));

  // Typing drawers start in their first field. The Dialog (a child) has called showModal() by the time
  // this effect runs, so this focus isn't overridden by the dialog's own first-focusable rule.
  useEffect(() => {
    const first = decision === 'request_info' ? 'message' : decision === 'reject' ? 'reason' : undefined;
    if (first) document.querySelector<HTMLElement>(`[name="decision-${first}"]`)?.focus();
  }, [decision]);

  function clearError(key: string) {
    setErrors((current) => {
      if (!(key in current)) return current;
      const { [key]: _removed, ...rest } = current;
      return rest;
    });
  }

  function close() {
    if (pending) return;
    setErrors({});
    setConflict(false);
    onClose();
  }

  function fail(next: Record<string, string>) {
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[name="decision-${first}"]`)?.focus());
    return Object.keys(next).length > 0;
  }

  async function send(run: () => Promise<unknown>, done: string) {
    setPending(true);
    try {
      await run();
      toast({ message: done });
      announce(done);
      setMessage('');
      setReason('');
      setNextStep('');
      setErrors({});
      onClose();
    } catch (error) {
      if (isServiceError(error) && error.code === 'already_decided') {
        setConflict(true);
        announce('Another administrator decided this first. Nothing was sent.', { politeness: 'assertive' });
      } else {
        toast({ message: errorMessage(error) });
      }
    } finally {
      setPending(false);
    }
  }

  function submit() {
    if (stale || openedVersion === undefined) return;
    const version = openedVersion;
    if (decision === 'approve') {
      if (validity === 'date' && fail(!date || date < tomorrow ? { date: 'Choose a date after today.' } : {})) return;
      const validUntil = validity === 'none' ? null : validity === 'date' ? endOfDay(date) : semester;
      void send(() => services.adminApplications.approve(app.id, { version, validUntil }), `Approved. ${app.student.name} has a priority code now.`);
    } else if (decision === 'request_info') {
      if (fail(tooShort(message) ? { message: `Write at least ${RULES.minAdminMessage} characters, so the student knows what to send.` } : {})) return;
      void send(
        () => services.adminApplications.requestInfo(app.id, { version, message: message.trim() }),
        `Request sent to ${app.student.name}.`,
      );
    } else if (decision === 'reject') {
      const next: Record<string, string> = {};
      if (tooShort(reason)) next.reason = `Explain the reason in at least ${RULES.minAdminMessage} characters.`;
      if (tooShort(nextStep)) next.next = `Tell the student what they can do next, in at least ${RULES.minAdminMessage} characters.`;
      if (fail(next)) return;
      void send(
        () => services.adminApplications.reject(app.id, { version, reason: reason.trim(), nextStep: nextStep.trim() }),
        `Application from ${app.student.name} rejected.`,
      );
    }
  }

  const validUntilText =
    validity === 'none' ? 'No end date' : validity === 'date' ? (date ? formatDate(endOfDay(date)) : 'the date you choose') : formatDate(semester);

  const title =
    decision === 'approve' ? 'Approve priority access' : decision === 'request_info' ? 'Ask for more information' : 'Reject application';
  const confirm =
    decision === 'approve' ? 'Approve and issue code' : decision === 'request_info' ? 'Send request' : 'Reject application';

  return (
    <Dialog
      variant="side"
      open={decision !== undefined}
      onClose={close}
      dismissible={!pending}
      title={title}
      description={`${app.student.name} · ${app.student.matricNumber}`}
      actions={
        stale ? (
          <Button onClick={close}>Close</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={close} disabled={pending}>
              Cancel
            </Button>
            <Button variant={decision === 'reject' ? 'danger' : 'primary'} onClick={submit} loading={pending}>
              {confirm}
            </Button>
          </>
        )
      }
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="grid gap-5"
      >
        {stale ? (
          <Banner tone="warning" role="alert" title="Someone else got here first">
            {changedBy(app)} Nothing you entered was sent. Your text is kept below if you need it.
          </Banner>
        ) : null}

        {decision === 'approve' ? (
          <>
            <ChoiceList
              legend="How long should the code work?"
              name="validity"
              value={validity}
              onChange={setValidity}
              options={[
                { value: 'semester', label: `Until the end of semester, ${formatDate(semester)}`, description: 'Recommended for most conditions' },
                { value: 'date', label: 'Until a date I choose', description: 'For example, the end of a recovery period' },
                { value: 'none', label: 'No end date', description: 'For long-term conditions. You can revoke it at any time' },
              ]}
            />
            {validity === 'date' ? (
              <Field label="Last day the code works" error={shown.date as string | undefined}>
                {(control) => (
                  <input
                    {...control}
                    name="decision-date"
                    type="date"
                    min={tomorrow}
                    value={date}
                    disabled={stale}
                    onChange={(e) => {
                    setDate(e.target.value);
                    clearError('date');
                  }}
                    className={cn(controlClasses, 'h-12')}
                  />
                )}
              </Field>
            ) : null}
            <Preview>
              <span className="font-medium text-fg">Priority access · Approved</span>
              {'\n'}Your code: a new code, issued when you approve
              {'\n'}Valid until: {validUntilText}
            </Preview>
          </>
        ) : null}

        {decision === 'request_info' ? (
          <>
            <Textarea
              name="decision-message"
              label="What do you need from the student?"
              hint="Be specific: which document, and what it must show. The student reads this exactly as written."
              maxLength={MAX}
              value={message}
              error={shown.message as string | undefined}
              disabled={stale}
              onChange={(e) => {
                    setMessage(e.target.value);
                    clearError('message');
                  }}
            />
            <Preview>{message.trim() || 'Your message appears here.'}</Preview>
          </>
        ) : null}

        {decision === 'reject' ? (
          <>
            <Textarea
              name="decision-reason"
              label="Reason"
              hint="Say what the evidence does or doesn't show. Don't repeat medical details."
              maxLength={MAX}
              value={reason}
              error={shown.reason as string | undefined}
              disabled={stale}
              onChange={(e) => {
                    setReason(e.target.value);
                    clearError('reason');
                  }}
            />
            <Textarea
              name="decision-next"
              label="What the student can do next"
              hint="For example, apply again with a recent letter from the Health Centre."
              maxLength={MAX}
              value={nextStep}
              error={shown.next as string | undefined}
              disabled={stale}
              onChange={(e) => {
                    setNextStep(e.target.value);
                    clearError('next');
                  }}
            />
            <Preview>
              {reason.trim() || 'Your reason appears here.'}
              {'\n\n'}
              <span className="font-medium text-fg">What you can do: </span>
              {nextStep.trim() || 'Your next step appears here.'}
            </Preview>
          </>
        ) : null}
        {/* Enter in a single-line field submits; the visible buttons are in the dialog footer. */}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  );
}
