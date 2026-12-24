'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { FormPage } from '@/components/student/templates';
import { Banner } from '@/components/ui/Banner';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Feedback';
import { Spinner } from '@/components/ui/Spinner';
import { RULES } from '@/domain/rules';
import type { CafeteriaSettings } from '@/domain/types';
import { homeFor, isStaff } from '@/lib/roles';
import { useNow } from '@/lib/useNow';
import { clearScanPass, readScanPass, saveScanPass, type ScanPass } from '@/lib/scanPass';
import { errorMessage } from '@/services/errorCopy';
import { isServiceError, type ServiceErrorCode } from '@/services/errors';
import { useLive, useMe, useServices } from '@/services/react';

const BACK = { href: '/', label: 'Queue' };
const noSubscribe = () => () => {};

type Step = { kind: 'locating' } | { kind: 'joining' } | { kind: 'failed'; code: ServiceErrorCode | 'unknown'; message: string };

/** Errors fixed by scanning again, rather than by trying again here. */
const RESCAN: readonly string[] = ['checkin_pass_expired', 'checkin_code_expired', 'checkin_code_invalid'];

function Failed({ step, onRetry }: { step: Extract<Step, { kind: 'failed' }>; onRetry: () => void }) {
  const rescan = RESCAN.includes(step.code);
  const location = step.code.startsWith('location_');
  return (
    <FormPage back={BACK} title={location ? 'We couldn’t check where you are' : 'No ticket yet'}>
      <div className="grid gap-5 pb-6">
        <Banner tone={step.code === 'location_too_far' ? 'warning' : 'danger'} role="alert">
          {step.message}
        </Banner>
        {step.code === 'location_denied' ? (
          <ol className="grid list-decimal gap-1.5 pl-5 text-caption text-fg-muted">
            <li>Tap the icon next to the web address.</li>
            <li>Set Location to Allow for this site.</li>
            <li>Come back here and tap Try again.</li>
          </ol>
        ) : null}
        {rescan ? (
          <ButtonLink href="/scan" size="lg" fullWidth>
            Scan again
          </ButtonLink>
        ) : step.code === 'queue_closed' ? (
          <ButtonLink href="/" size="lg" fullWidth>
            Back to the queue
          </ButtonLink>
        ) : (
          <>
            <Button size="lg" fullWidth onClick={onRetry}>
              Try again
            </Button>
            <ButtonLink href="/scan" size="lg" variant="ghost" fullWidth>
              Scan the code again
            </ButtonLink>
          </>
        )}
      </div>
    </FormPage>
  );
}

/** Signed in, with a pass: check location if needed, then issue the ticket. Starts on its own. */
function Join({ pass, settings }: { pass: ScanPass; settings: CafeteriaSettings }) {
  const services = useServices();
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: settings.requireLocation ? 'locating' : 'joining' });
  const started = useRef(false);

  async function run() {
    try {
      let position = null;
      if (settings.requireLocation) {
        setStep({ kind: 'locating' });
        position = await services.location.current();
      }
      setStep({ kind: 'joining' });
      await services.checkIn.join({ pass: pass.pass, position });
      clearScanPass();
      router.replace('/ticket');
    } catch (caught) {
      const code = isServiceError(caught) ? caught.code : 'unknown';
      if (code === 'already_in_queue') {
        clearScanPass();
        router.replace('/ticket');
        return;
      }
      if (RESCAN.includes(code)) clearScanPass();
      setStep({ kind: 'failed', code, message: errorMessage(caught) });
    }
  }

  // Automatic: scanning the code is the request. The ref keeps Strict Mode from joining twice.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit
  }, []);

  if (step.kind === 'failed') return <Failed step={step} onRetry={() => void run()} />;
  return (
    <FormPage back={BACK} title="Getting your number">
      <div className="grid gap-4 pb-6" role="status" aria-live="polite">
        <div className="flex items-center gap-3 text-body">
          {step.kind === 'locating' ? <Spinner size={20} /> : <Icon name="check" size={20} className="text-success" />}
          <span>{step.kind === 'locating' ? 'Checking you’re at the cafeteria…' : 'You’re at the cafeteria'}</span>
        </div>
        <div className="flex items-center gap-3 text-body text-fg-muted">
          {step.kind === 'joining' ? <Spinner size={20} /> : <span className="size-5" />}
          <span>Joining the queue</span>
        </div>
        {step.kind === 'locating' ? (
          <p className="text-micro text-fg-subtle">If your phone asks, allow location. It’s used once, to confirm you’re here.</p>
        ) : null}
      </div>
    </FormPage>
  );
}

function CheckIn() {
  const services = useServices();
  const router = useRouter();
  const code = useSearchParams().get('code');
  const me = useMe();
  const now = useNow(30_000);
  const settings = useLive<CafeteriaSettings>((s, l) => s.settings.watch(l));
  const [scanError, setScanError] = useState<{ code: ServiceErrorCode | 'unknown'; message: string }>();
  // The saved pass is read on the client only; the server render has none.
  const [version, setVersion] = useState(0);
  const saved = useSyncExternalStore(
    noSubscribe,
    () => (version >= 0 ? JSON.stringify(readScanPass()) : 'null'),
    () => 'undefined',
  );
  const pass: ScanPass | null | undefined = saved === 'undefined' ? undefined : (JSON.parse(saved) as ScanPass | null);

  // A code in the address: swap it for a pass, then drop it from the address (Back won't re-scan).
  const scanned = useRef<string | null>(null);
  useEffect(() => {
    if (!code || scanned.current === code) return;
    scanned.current = code;
    services.checkIn.scan(code).then(
      (result) => {
        saveScanPass(result);
        setVersion((v) => v + 1);
        router.replace('/check-in');
      },
      (caught) => {
        setScanError({ code: isServiceError(caught) ? caught.code : 'unknown', message: errorMessage(caught) });
        router.replace('/check-in');
      },
    );
  }, [code, services, router]);

  const staff = me.status === 'ready' && me.data && isStaff(me.data.role);
  useEffect(() => {
    if (staff && me.status === 'ready' && me.data) router.replace(homeFor(me.data.role));
  }, [staff, me, router]);

  if (scanError) {
    return <Failed step={{ kind: 'failed', ...scanError }} onRetry={() => router.push('/scan')} />;
  }

  if ((code && !pass) || pass === undefined || me.status === 'loading' || settings.status === 'loading' || staff) {
    return (
      <FormPage back={BACK} title="Checking the code">
        <Skeleton className="mb-6 h-24" />
      </FormPage>
    );
  }

  if (!pass) {
    return (
      <FormPage back={BACK} title="Scan to join the queue" intro="Tickets are given at the cafeteria, so the queue is fair to everyone there.">
        <div className="grid gap-4 pb-6">
          <p className="text-body text-fg-muted">
            Scan the QR code on the screen at the cafeteria entrance with your phone camera or the SmartQ scanner.
          </p>
          <ButtonLink href="/scan" size="lg" fullWidth>
            Open the scanner
          </ButtonLink>
        </div>
      </FormPage>
    );
  }

  if (!me.data) {
    const next = encodeURIComponent('/check-in');
    const minutes = now ? Math.max(1, Math.round((new Date(pass.expiresAt).getTime() - now.getTime()) / 60_000)) : RULES.scanPassMinutes;
    return (
      <FormPage back={BACK} title="Sign in to get your number" intro="You scanned the cafeteria code.">
        <div className="grid gap-4 pb-6">
          <p className="text-body text-fg-muted">
            Sign in within {minutes} {minutes === 1 ? 'minute' : 'minutes'} and you’ll join the queue straight away, without scanning
            again. Scans last {RULES.scanPassMinutes} minutes.
          </p>
          <ButtonLink href={`/sign-in?next=${next}`} size="lg" fullWidth>
            Sign in
          </ButtonLink>
          <ButtonLink href={`/register?next=${next}`} size="lg" variant="ghost" fullWidth>
            Create an account
          </ButtonLink>
        </div>
      </FormPage>
    );
  }

  return <Join pass={pass} settings={settings.data} />;
}

export function CheckInScreen() {
  return <CheckIn />;
}
