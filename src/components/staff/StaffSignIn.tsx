'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Wordmark } from '@/components/student/Wordmark';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { PasswordInput, TextInput } from '@/components/ui/Field';
import type { Role } from '@/domain/types';
import { homeFor, isStaff, pathFitsRole } from '@/lib/roles';
import { safeNext } from '@/lib/safeNext';
import { errorMessage } from '@/services/errorCopy';
import { isServiceError } from '@/services/errors';
import { useMe, useServices } from '@/services/react';

function destination(role: Role, next: string | null): string {
  const wanted = next ? safeNext(next) : undefined;
  return wanted && wanted !== '/' && pathFitsRole(wanted, role) ? wanted : homeFor(role);
}

/** T9: staff sign in. One page for attendants and administrators, routed by role. */
export function StaffSignIn() {
  const services = useServices();
  const router = useRouter();
  const next = useSearchParams().get('next');
  const me = useMe();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [missing, setMissing] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  // Already signed in as staff: carry on.
  const staffRole = me.status === 'ready' && me.data && isStaff(me.data.role) ? me.data.role : undefined;
  useEffect(() => {
    if (staffRole) router.replace(destination(staffRole, next));
  }, [staffRole, next, router]);
  const student = me.status === 'ready' && me.data?.role === 'student' ? me.data : undefined;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const issues = {
      email: email.trim() ? undefined : 'Enter your staff email.',
      password: password ? undefined : 'Enter your password.',
    };
    setMissing(issues);
    if (issues.email || issues.password) {
      document.querySelector<HTMLInputElement>(issues.email ? '[name="email"]' : '[name="password"]')?.focus();
      return;
    }
    setPending(true);
    setError(undefined);
    try {
      const signedIn = await services.staffAuth.signIn({ email, password });
      router.replace(destination(signedIn.role, next));
    } catch (caught) {
      setError(
        isServiceError(caught) && caught.code === 'invalid_credentials'
          ? "That email or password doesn't match a staff account. Students sign in on the main sign-in page."
          : errorMessage(caught),
      );
      setPending(false);
    }
  }

  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-100">
        <div className="mb-6 flex justify-center">
          <Wordmark />
        </div>
        <div data-surface="paper" className="rounded-lg bg-surface p-6 text-fg md:p-7">
          <h1 className="text-title font-semibold">Staff sign in</h1>
          <p className="mt-1 text-body text-fg-muted">For cafeteria attendants and administrators.</p>
          <form noValidate onSubmit={submit} className="mt-6 grid gap-5" aria-describedby={error ? 'staff-error' : undefined}>
            {student ? (
              <Banner tone="info">
                You&apos;re signed in as {student.name}. Signing in here switches this browser to your staff account.
              </Banner>
            ) : null}
            {error ? (
              <Banner tone="danger" role="alert">
                <span id="staff-error">{error}</span>
              </Banner>
            ) : null}
            <TextInput
              name="email"
              type="email"
              label="Staff email"
              autoComplete="username"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={missing.email}
            />
            <PasswordInput
              name="password"
              label="Password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={missing.password}
            />
            <Button type="submit" size="md" fullWidth loading={pending}>
              Sign in
            </Button>
          </form>
        </div>
        <p className="mt-6 text-center text-caption text-fg-muted">
          Forgot your password? Ask the cafeteria administrator to reset it.
        </p>
      </div>
    </main>
  );
}
