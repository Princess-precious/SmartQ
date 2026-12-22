import { simulateTick } from './simulate';
import type { MockStore } from './store';

const LOCK = 'smartq.simulator';
const TICK_MS = 1000;

/**
 * Runs the queue simulation in exactly one tab. Tabs queue for a Web Lock;
 * when the leading tab closes, the next one takes over.
 */
export function startSimulator(store: MockStore): () => void {
  let timer: ReturnType<typeof setInterval> | undefined;
  let release: (() => void) | undefined;
  let stopped = false;

  const run = () => {
    timer = setInterval(() => {
      store.update((draft) => simulateTick(draft, new Date()));
    }, TICK_MS);
  };

  if (typeof navigator !== 'undefined' && 'locks' in navigator) {
    void navigator.locks.request(
      LOCK,
      () =>
        new Promise<void>((resolve) => {
          if (stopped) return resolve();
          release = resolve;
          run();
        }),
    );
  } else {
    run();
  }

  return () => {
    stopped = true;
    clearInterval(timer);
    release?.();
  };
}
