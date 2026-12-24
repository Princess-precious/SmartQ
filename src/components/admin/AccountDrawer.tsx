'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useAnnounce } from '@/components/ui/Announcer';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { PasswordInput, Textarea, TextInput } from '@/components/ui/Field';
import { StatusLabel } from '@/components/ui/StatusLabel';
import { useToast } from '@/components/ui/Toast';
import { RULES } from '@/domain/rules';
import type { AccountRow } from '@/domain/types';
import { ACCOUNT_STATUS } from '@/lib/admin';
import { formatDate } from '@/lib/format';
import { errorMessage } from '@/services/errorCopy';
import { isServiceError } from '@/services/errors';
import { useServices } from '@/services/react';

export type AccountDrawerState =
  | { kind: 'create' }
  | { kind: 'manage'; row: AccountRow }
  | { kind: 'note'; row: AccountRow; action: 'reject' | 'suspend' }
  | { kind: 'delete'; row: AccountRow };

/** `changed`: the row may have left the list, so the screen should place focus itself. */
export type AccountDrawerClose = 'cancelled' | 'changed';

type Field = 'name' | 'matricNumber' | 'email' | 'password';

const MATRIC = /^CU\/\d{2}\/[A-Z]{2,4}\/\d{3,4}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function check(values: Record<Field, string>, withPassword: boolean): Partial<Record<Field, string>> {
  return {
    name: values.name.trim().length >= 2 ? undefined : 'Enter the full name as on the student ID.',
    matricNumber: MATRIC.test(values.matricNumber.trim()) ? undefined : 'Use the format CU/22/CSC/0142.',
    email: EMAIL.test(values.email.trim()) ? undefined : 'Enter an email like name@example.com.',
    password: !withPassword || values.password.length >= 8 ? undefined : 'Use at least 8 characters.',
  };
}

function focusField(name: string) {
  requestAnimationFrame(() => document.querySelector<HTMLElement>(`[name="${name}"]`)?.focus());
}

/** Admin wording: the student copy says "Sign in instead". */
const ADMIN_FIELD_COPY: Partial<Record<string, string>> = {
  matric_taken: 'Another account already uses this matric number. Search for it under All.',
  email_taken: 'Another account already uses this email. Search for it under All.',
};

const FIELD_FOR_ERROR: Partial<Record<string, Field>> = {
  matric_taken: 'matricNumber',
  email_taken: 'email',
  weak_password: 'password',
};

/** Add, edit, approve, reject, suspend or permanently delete one student account. */
export function AccountDrawer({
  state,
  onChange,
  onClose,
}: {
  state: AccountDrawerState | undefined;
  /** Move to another step (e.g. from Manage to Delete). */
  onChange: (next: AccountDrawerState) => void;
  onClose: (result: AccountDrawerClose) => void;
}) {
  const services = useServices();
  const toast = useToast();
  const announce = useAnnounce();
  const [values, setValues] = useState<Record<Field, string>>({ name: '', matricNumber: '', email: '', password: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  // Fresh fields for each step (reset while rendering, not in an effect).
  const key = state ? `${state.kind}:${'row' in state ? state.row.id : ''}:${'action' in state ? state.action : ''}` : '';
  const [shownKey, setShownKey] = useState(key);
  if (key !== shownKey) {
    setShownKey(key);
    const row = state && 'row' in state ? state.row : undefined;
    setValues({ name: row?.name ?? '', matricNumber: row?.matricNumber ?? '', email: row?.email ?? '', password: '' });
    setErrors({});
    setNote('');
    setConfirm('');
    setError(undefined);
  }
  // Runs after the Dialog (a child) has opened, so focus can move in.
  useEffect(() => {
    const first = state ? { create: 'name', manage: '', note: 'account-note', delete: 'delete-confirm' }[state.kind] : '';
    if (first) focusField(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the step changes
  }, [key]);

  function close() {
    if (!pending) onClose('cancelled');
  }

  async function run(action: () => Promise<unknown>, done: string, result: AccountDrawerClose = 'changed') {
    setPending(true);
    setError(undefined);
    try {
      await action();
      toast({ message: done });
      announce(done);
      onClose(result);
    } catch (caught) {
      const field = isServiceError(caught) ? FIELD_FOR_ERROR[caught.code] : undefined;
      if (field) {
        setErrors({ [field]: (isServiceError(caught) && ADMIN_FIELD_COPY[caught.code]) || errorMessage(caught) });
        focusField(field);
      } else {
        const message =
          isServiceError(caught) && caught.code === 'invalid_state'
            ? 'This account changed while you were looking at it. Close this and check its status.'
            : errorMessage(caught);
        setError(message);
        announce(message, { politeness: 'assertive' });
      }
    } finally {
      setPending(false);
    }
  }

  function submitDetails(event?: FormEvent) {
    event?.preventDefault();
    if (!state || (state.kind !== 'create' && state.kind !== 'manage')) return;
    const creating = state.kind === 'create';
    const found = check(values, creating);
    setErrors(found);
    const first = (Object.keys(found) as Field[]).find((k) => found[k]);
    if (first) {
      focusField(first);
      return;
    }
    const input = { name: values.name, matricNumber: values.matricNumber, email: values.email };
    if (creating) {
      void run(
        () => services.adminAccounts.create({ ...input, password: values.password }),
        `Account added for ${values.name.trim()}. They can sign in now.`,
      );
    } else {
      const row = state.row;
      void run(() => services.adminAccounts.update(row.id, input), 'Changes saved.', 'cancelled');
    }
  }

  function submitNote(event?: FormEvent) {
    event?.preventDefault();
    if (state?.kind !== 'note') return;
    if (note.trim().length < RULES.minAdminMessage) {
      setError(`Explain why in at least ${RULES.minAdminMessage} characters.`);
      focusField('account-note');
      return;
    }
    const { row, action } = state;
    void run(
      () => services.adminAccounts[action](row.id, { note: note.trim() }),
      action === 'reject' ? `${row.name}'s sign-up was rejected.` : `${row.name} is suspended and has been signed out.`,
    );
  }

  function submitDelete(event?: FormEvent) {
    event?.preventDefault();
    if (state?.kind !== 'delete') return;
    const row = state.row;
    if (confirm.trim().toUpperCase() !== row.matricNumber.toUpperCase()) {
      setError(`Type ${row.matricNumber} exactly to confirm.`);
      focusField('delete-confirm');
      return;
    }
    void run(() => services.adminAccounts.remove(row.id), `${row.name}'s account was deleted.`);
  }

  const set = (field: Field) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((x) => ({ ...x, [field]: undefined }));
  };

  const details = (creating: boolean) => (
    <form noValidate onSubmit={submitDetails} className="grid gap-5">
      <TextInput name="name" label="Full name" autoComplete="off" value={values.name} onChange={set('name')} error={errors.name} />
      <TextInput
        name="matricNumber"
        label="Matric number"
        autoCapitalize="characters"
        spellCheck={false}
        autoComplete="off"
        value={values.matricNumber}
        onChange={set('matricNumber')}
        error={errors.matricNumber}
        hint="For example CU/22/CSC/0142"
      />
      <TextInput name="email" type="email" label="Email" autoComplete="off" value={values.email} onChange={set('email')} error={errors.email} />
      {creating ? (
        <PasswordInput
          name="password"
          label="Starting password"
          autoComplete="new-password"
          value={values.password}
          onChange={set('password')}
          error={errors.password}
          hint="At least 8 characters. Give it to the student in person."
        />
      ) : null}
      <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
    </form>
  );

  let title = '';
  let description: string | undefined;
  let body: ReactNode = null;
  let actions: ReactNode = null;

  if (state?.kind === 'create') {
    title = 'Add a student';
    description = 'Accounts you add are approved straight away.';
    body = details(true);
    actions = (
      <>
        <Button variant="secondary" onClick={close} disabled={pending}>
          Cancel
        </Button>
        <Button onClick={() => submitDetails()} loading={pending}>
          Add student
        </Button>
      </>
    );
  } else if (state?.kind === 'manage') {
    const { row } = state;
    const status = ACCOUNT_STATUS[row.status];
    title = row.name;
    description = `${row.matricNumber} · signed up ${formatDate(row.createdAt)}`;
    const statusAction = (label: string, variant: 'primary' | 'secondary', onClick: () => void) => (
      <Button size="sm" variant={variant} onClick={onClick} disabled={pending}>
        {label}
      </Button>
    );
    body = (
      <div className="grid gap-7">
        <section aria-labelledby="account-status-title" className="grid gap-3">
          <h3 id="account-status-title" className="text-caption font-semibold">
            Status
          </h3>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <StatusLabel glyph={status.glyph} tone={status.tone}>
              {status.text}
              {row.decidedAt && row.status !== 'pending' ? ` since ${formatDate(row.decidedAt)}` : ''}
            </StatusLabel>
            <div className="flex flex-wrap gap-2">
              {row.status === 'pending' ? (
                <>
                  {statusAction('Reject', 'secondary', () => onChange({ kind: 'note', row, action: 'reject' }))}
                  {statusAction('Approve', 'primary', () =>
                    void run(() => services.adminAccounts.approve(row.id), `${row.name} is approved and can sign in.`),
                  )}
                </>
              ) : row.status === 'approved' ? (
                statusAction('Suspend', 'secondary', () => onChange({ kind: 'note', row, action: 'suspend' }))
              ) : (
                statusAction('Approve again', 'secondary', () =>
                  void run(() => services.adminAccounts.reinstate(row.id), `${row.name} is approved and can sign in.`),
                )
              )}
            </div>
          </div>
          {row.note ? <p className="rounded-md bg-surface-sunken p-3 text-caption text-fg-muted">{row.note}</p> : null}
          {row.inQueue ? <p className="text-micro text-fg-subtle">In the queue right now.</p> : null}
        </section>
        <section aria-labelledby="account-details-title" className="grid gap-3">
          <h3 id="account-details-title" className="text-caption font-semibold">
            Details
          </h3>
          {details(false)}
        </section>
        <section aria-labelledby="account-delete-title" className="grid gap-2 border-t border-border pt-5">
          <h3 id="account-delete-title" className="text-caption font-semibold">
            Delete account
          </h3>
          <p className="text-caption text-fg-muted">Removes the account and its tickets, applications and codes for good.</p>
          <div>
            <Button size="sm" variant="danger" onClick={() => onChange({ kind: 'delete', row })} disabled={pending}>
              Delete permanently…
            </Button>
          </div>
        </section>
      </div>
    );
    actions = (
      <>
        <Button variant="secondary" onClick={close} disabled={pending}>
          Close
        </Button>
        <Button onClick={() => submitDetails()} loading={pending}>
          Save changes
        </Button>
      </>
    );
  } else if (state?.kind === 'note') {
    const { row, action } = state;
    const rejecting = action === 'reject';
    title = rejecting ? 'Reject sign-up' : 'Suspend account';
    description = `${row.name} · ${row.matricNumber}`;
    body = (
      <form noValidate onSubmit={submitNote} className="grid gap-5">
        <ul className="grid gap-1.5 text-caption text-fg-muted">
          {rejecting ? (
            <li>They can&rsquo;t sign in. Sign-in tells them to visit the cafeteria office or Student Affairs.</li>
          ) : (
            <>
              <li>They are signed out on every device and can&rsquo;t sign in.</li>
              <li>A ticket waiting in the queue is cancelled.</li>
            </>
          )}
          <li>You can approve the account again later.</li>
        </ul>
        <Textarea
          name="account-note"
          label="Reason"
          hint="Kept on the account so other administrators know why."
          maxLength={400}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setError(undefined);
          }}
        />
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    );
    actions = (
      <>
        <Button variant="secondary" onClick={close} disabled={pending}>
          Cancel
        </Button>
        <Button variant="danger" onClick={() => submitNote()} loading={pending}>
          {rejecting ? 'Reject sign-up' : 'Suspend account'}
        </Button>
      </>
    );
  } else if (state?.kind === 'delete') {
    const { row } = state;
    title = 'Delete account permanently?';
    description = `${row.name} · ${row.matricNumber}`;
    body = (
      <form noValidate onSubmit={submitDelete} className="grid gap-5">
        <Banner tone="danger" title="This can't be undone">
          The account, its tickets, priority applications, uploaded evidence and codes are deleted. To let this student
          back in later, they would sign up again.
        </Banner>
        <TextInput
          name="delete-confirm"
          label={`Type ${row.matricNumber} to confirm`}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={confirm}
          onChange={(e) => {
            setConfirm(e.target.value);
            setError(undefined);
          }}
        />
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    );
    actions = (
      <>
        <Button variant="secondary" onClick={() => onChange({ kind: 'manage', row })} disabled={pending}>
          Back
        </Button>
        <Button variant="danger-solid" onClick={() => submitDelete()} loading={pending}>
          Delete permanently
        </Button>
      </>
    );
  }

  return (
    <Dialog
      variant="side"
      open={state !== undefined}
      onClose={close}
      dismissible={!pending}
      title={title}
      description={description}
      actions={actions}
    >
      <div className="grid gap-5">
        {error ? (
          <Banner tone="danger" role="alert">
            {error}
          </Banner>
        ) : null}
        {body}
      </div>
    </Dialog>
  );
}
