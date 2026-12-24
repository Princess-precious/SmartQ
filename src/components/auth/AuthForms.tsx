'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { FormPage } from '@/components/student/templates';
import { Banner } from '@/components/ui/Banner';
import { Button, ButtonLink } from '@/components/ui/Button';
import { CheckBadge } from '@/components/ui/CheckBadge';
import { PasswordInput, TextInput } from '@/components/ui/Field';
import { homeFor } from '@/lib/roles';
import { safeNext } from '@/lib/safeNext';
import { errorMessage } from '@/services/errorCopy';
import { isServiceError } from '@/services/errors';
import type { CafeteriaSettings } from '@/domain/types';
import { useLive, useMe, useServices } from '@/services/react';

function useNext() {
  const next = safeNext(useSearchParams().get('next'));
  const me = useMe();
  const router = useRouter();
  // Already signed in (another tab, or the back button): carry on. Staff go to their own area.
  const role = me.status === 'ready' ? me.data?.role : undefined;
  useEffect(() => {
    if (role) router.replace(role === 'student' ? next : homeFor(role));
  }, [role, next, router]);
  return next;
}

const noSubscribe = () => () => {};

function withNext(path: string, next: string) {
  return next === '/' ? path : `${path}?next=${encodeURIComponent(next)}`;
}

export function SignInForm() {
  const services = useServices();
  const router = useRouter();
  const next = useNext();
  const [identifier, setIdentifier] = useState('');
  const [remember, setRemember] = useState(true);
  // Read from the device after hydration (the server render has none).
  const notice = useSyncExternalStore(noSubscribe, () => services.auth.signOutNotice(), () => null);
  const settings = useLive<CafeteriaSettings>((s, l) => s.settings.watch(l));
  const days = settings.status === 'ready' ? settings.data.rememberDays : 30;
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [missing, setMissing] = useState<{ identifier?: string; password?: string }>({});

  async function submit(event: FormEvent) {
    event.preventDefault();
    const issues = {
      identifier: identifier.trim() ? undefined : 'Enter your matric number or email.',
      password: password ? undefined : 'Enter your password.',
    };
    setMissing(issues);
    if (issues.identifier || issues.password) {
      document.querySelector<HTMLInputElement>(issues.identifier ? '[name="identifier"]' : '[name="password"]')?.focus();
      return;
    }
    setPending(true);
    setError(undefined);
    try {
      await services.auth.signIn({ identifier, password, remember });
      router.replace(next);
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  return (
    <FormPage back={{ href: '/', label: 'Queue' }} title="Sign in" intro="Use your matric number and the password you chose.">
      <form noValidate onSubmit={submit} className="grid gap-6" aria-describedby={error ? 'signin-error' : undefined}>
        {error ? (
          <Banner tone="danger" role="alert">
            <span id="signin-error">{error}</span>
          </Banner>
        ) : notice ? (
          <Banner tone="info">
            {notice === 'expired'
              ? 'You were signed out because SmartQ wasn’t opened on this device for a while. Sign in again to continue.'
              : 'You were signed out because your account changed. Sign in again, or visit the cafeteria office if that doesn’t work.'}
          </Banner>
        ) : null}
        <TextInput
          name="identifier"
          label="Matric number or email"
          autoComplete="username"
          autoCapitalize="characters"
          spellCheck={false}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          error={missing.identifier}
          hint="For example CU/22/CSC/0142"
        />
        <PasswordInput
          name="password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={missing.password}
        />
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="remember"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            aria-describedby="remember-hint"
            className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary"
          />
          <span>
            <span className="block text-body font-medium text-fg">Remember me</span>
            <span id="remember-hint" className="mt-0.5 block text-micro text-fg-subtle">
              Stay signed in on this device until you haven’t opened SmartQ for {days} days. Untick on a shared phone.
            </span>
          </span>
        </label>
        <div className="grid gap-3 pb-6">
          <Button type="submit" size="lg" fullWidth loading={pending}>
            Sign in
          </Button>
          <p className="text-center text-caption text-fg-muted">
            New here?{' '}
            <Link href={withNext('/register', next)} className="font-medium text-fg underline underline-offset-4">
              Create an account
            </Link>
          </p>
        </div>
      </form>
    </FormPage>
  );
}

type RegisterField = 'name' | 'matricNumber' | 'email' | 'password';

const MATRIC = /^CU\/\d{2}\/[A-Z]{2,4}\/\d{3,4}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterForm() {
  const services = useServices();
  const router = useRouter();
  const next = useNext();
  const [values, setValues] = useState<Record<RegisterField, string>>({ name: '', matricNumber: '', email: '', password: '' });
  const [errors, setErrors] = useState<Partial<Record<RegisterField, string>>>({});
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [waiting, setWaiting] = useState<string>();
  useEffect(() => {
    if (waiting) document.getElementById('waiting-title')?.focus();
  }, [waiting]);

  const set = (field: RegisterField) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Partial<Record<RegisterField, string>> = {
      name: values.name.trim().length >= 2 ? undefined : 'Enter your full name as on your student ID.',
      matricNumber: MATRIC.test(values.matricNumber.trim()) ? undefined : 'Use the format CU/22/CSC/0142.',
      email: EMAIL.test(values.email.trim()) ? undefined : 'Enter an email like name@example.com.',
      password: values.password.length >= 8 ? undefined : 'Use at least 8 characters.',
    };
    setErrors(found);
    const first = (Object.keys(found) as RegisterField[]).find((k) => found[k]);
    if (first) {
      document.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setPending(true);
    setError(undefined);
    try {
      const result = await services.auth.register({
        name: values.name.trim(),
        matricNumber: values.matricNumber.trim().toUpperCase(),
        email: values.email.trim(),
        password: values.password,
      });
      if (result.status === 'pending') {
        setWaiting(values.matricNumber.trim().toUpperCase());
        setPending(false);
        return;
      }
      router.replace(next);
    } catch (caught) {
      // Field-level problems go next to the field; the rest above the form.
      const field: RegisterField | undefined = !isServiceError(caught)
        ? undefined
        : caught.code === 'matric_taken'
          ? 'matricNumber'
          : caught.code === 'email_taken'
            ? 'email'
            : caught.code === 'weak_password'
              ? 'password'
              : undefined;
      if (field) {
        setErrors({ [field]: errorMessage(caught) });
        requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus());
      } else setError(errorMessage(caught));
      setPending(false);
    }
  }

  if (waiting) {
    return (
      <FormPage back={{ href: '/', label: 'Queue' }} title="Account created" intro="One more step before you can sign in.">
        <div className="grid gap-5 pb-6">
          <div className="flex items-start gap-4">
            <CheckBadge state="pending" />
            <div>
              <h2 id="waiting-title" tabIndex={-1} className="text-title-sm font-semibold outline-none">
                Waiting for approval
              </h2>
              <p className="mt-1 text-body text-fg-muted">
                The cafeteria office checks <span className="tabular font-medium text-fg">{waiting}</span> against
                student records, usually within a day. Then you can sign in with the password you chose.
              </p>
            </div>
          </div>
          <ButtonLink href={withNext('/sign-in', next)} variant="secondary" size="lg" fullWidth>
            Go to sign in
          </ButtonLink>
        </div>
      </FormPage>
    );
  }

  return (
    <FormPage back={{ href: '/', label: 'Queue' }} title="Create an account" intro="One account for the queue and for priority access.">
      <form noValidate onSubmit={submit} className="grid gap-6">
        {error ? <Banner tone="danger" role="alert">{error}</Banner> : null}
        <TextInput name="name" label="Full name" autoComplete="name" value={values.name} onChange={set('name')} error={errors.name} />
        <TextInput
          name="matricNumber"
          label="Matric number"
          autoCapitalize="characters"
          spellCheck={false}
          value={values.matricNumber}
          onChange={set('matricNumber')}
          error={errors.matricNumber}
          hint="For example CU/22/CSC/0142"
        />
        <TextInput name="email" type="email" label="Email" autoComplete="email" inputMode="email" value={values.email} onChange={set('email')} error={errors.email} />
        <PasswordInput
          name="password"
          label="Password"
          autoComplete="new-password"
          value={values.password}
          onChange={set('password')}
          error={errors.password}
          hint="At least 8 characters."
        />
        <div className="grid gap-3 pb-6">
          <Button type="submit" size="lg" fullWidth loading={pending}>
            Create account
          </Button>
          <p className="text-center text-caption text-fg-muted">
            Already registered?{' '}
            <Link href={withNext('/sign-in', next)} className="font-medium text-fg underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </div>
      </form>
    </FormPage>
  );
}
