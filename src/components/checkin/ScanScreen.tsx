'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FormPage } from '@/components/student/templates';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/Field';
import { codeFromScan } from '@/lib/scanPass';

type CameraState =
  | { kind: 'idle' }
  | { kind: 'starting' }
  | { kind: 'scanning' }
  | { kind: 'error'; message: string; howTo?: boolean };

interface Detector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}

/** The browser's own QR reader where there is one (Chrome on Android); jsQR, loaded on demand, elsewhere (iPhone). */
async function makeReader(): Promise<(video: HTMLVideoElement, canvas: HTMLCanvasElement) => Promise<string | null>> {
  const Native = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  if (Native) {
    try {
      const detector = new Native({ formats: ['qr_code'] });
      return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
    } catch {
      // Unsupported format list: fall through to jsQR.
    }
  }
  const { default: jsQR } = await import('jsqr');
  return async (video, canvas) => {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return null;
    // Scan a centred square at most 640 px wide: faster on slow phones, and where the code is aimed.
    const side = Math.min(w, h);
    const size = Math.min(640, side);
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
    const image = ctx.getImageData(0, 0, size, size);
    return jsQR(image.data, size, size, { inversionAttempts: 'dontInvert' })?.data ?? null;
  };
}

function cameraError(error: unknown): Extract<CameraState, { kind: 'error' }> {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return { kind: 'error', message: 'Camera access is blocked for SmartQ.', howTo: true };
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return { kind: 'error', message: 'We couldn’t find a camera on this device. Type the code from the screen instead.' };
  }
  if (name === 'NotReadableError') {
    return { kind: 'error', message: 'Another app is using the camera. Close it, then try again.' };
  }
  return { kind: 'error', message: 'The camera didn’t start. Try again, or type the code from the screen.' };
}

export function ScanScreen() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [camera, setCamera] = useState<CameraState>({ kind: 'idle' });
  const [notOurs, setNotOurs] = useState(false);
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState<string>();

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => stop, []);

  const go = (code: string) => {
    stop();
    router.push(`/check-in?code=${encodeURIComponent(code)}`);
  };

  async function start() {
    setNotOurs(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera({
        kind: 'error',
        message: window.isSecureContext
          ? 'This browser can’t use the camera. Use your phone’s camera app, or type the code.'
          : 'The camera only works on a secure (https) address. Use your phone’s camera app, or type the code.',
      });
      return;
    }
    setCamera({ kind: 'starting' });
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      stream.current = media;
      const el = video.current;
      if (!el) return;
      el.srcObject = media;
      await el.play();
      setCamera({ kind: 'scanning' });
      const read = await makeReader();
      let last = '';
      const loop = async () => {
        if (!stream.current || !video.current || !canvas.current) return;
        try {
          const text = await read(video.current, canvas.current);
          if (text) {
            const code = codeFromScan(text);
            if (code) {
              go(code);
              return;
            }
            if (text !== last) setNotOurs(true);
            last = text;
          }
        } catch {
          // A frame that couldn't be read: try the next one.
        }
        window.setTimeout(() => void loop(), 180);
      };
      void loop();
    } catch (error) {
      stop();
      setCamera(cameraError(error));
    }
  }

  function submitTyped(event: FormEvent) {
    event.preventDefault();
    const code = codeFromScan(typed);
    if (!code) {
      setTypedError('Codes have 6 letters and numbers, like K7M 2QX.');
      document.querySelector<HTMLInputElement>('[name="checkin-code"]')?.focus();
      return;
    }
    go(code);
  }

  const live = camera.kind === 'scanning' || camera.kind === 'starting';

  return (
    <FormPage
      back={{ href: '/', label: 'Queue' }}
      title="Scan to join"
      intro="Point your camera at the QR code on the screen at the cafeteria entrance."
    >
      <div className="grid gap-6 pb-6">
        <div className="relative overflow-hidden rounded-xl bg-bg-shell">
          <video
            ref={video}
            playsInline
            muted
            aria-hidden="true"
            className={live ? 'aspect-square w-full object-cover' : 'hidden'}
          />
          {live ? (
            <div aria-hidden="true" className="pointer-events-none absolute inset-[15%] rounded-lg border-2 border-white/80" />
          ) : (
            <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 p-6 text-center text-fg-inverse">
              <p className="text-body text-white/80">Your phone will ask to use the camera. It’s only used to read the code.</p>
            </div>
          )}
          <canvas ref={canvas} hidden />
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {camera.kind === 'scanning' ? 'Camera on. Looking for the SmartQ code.' : ''}
        </p>

        {notOurs ? (
          <Banner tone="warning">That QR code isn’t the SmartQ check-in code. Aim at the code on the SmartQ screen.</Banner>
        ) : null}

        {camera.kind === 'error' ? (
          <Banner tone="danger" role="alert" title={camera.message}>
            {camera.howTo ? (
              <ol className="mt-1 grid list-decimal gap-1 pl-5">
                <li>Tap the icon next to the web address.</li>
                <li>Set Camera to Allow for this site, then tap Start camera.</li>
              </ol>
            ) : null}
          </Banner>
        ) : null}

        {live ? (
          <Button size="lg" variant="secondary" fullWidth onClick={() => { stop(); setCamera({ kind: 'idle' }); }}>
            Stop camera
          </Button>
        ) : (
          <Button size="lg" fullWidth onClick={() => void start()}>
            {camera.kind === 'error' ? 'Try the camera again' : 'Start camera'}
          </Button>
        )}

        <form noValidate onSubmit={submitTyped} className="grid gap-3 border-t border-border pt-6">
          <TextInput
            name="checkin-code"
            label="Or type the code under the QR"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="tabular tracking-[0.2em]"
            value={typed}
            error={typedError}
            onChange={(e) => {
              setTyped(e.target.value.toUpperCase());
              setTypedError(undefined);
            }}
            hint="6 letters and numbers. It changes often, so type the one on the screen now."
          />
          <Button type="submit" variant="secondary" size="lg" fullWidth>
            Use this code
          </Button>
        </form>
      </div>
    </FormPage>
  );
}
