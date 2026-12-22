import type { MockDb } from './db';
import type { Connection } from './network';
import { onSessionChange } from './session';
import type { MockStore } from './store';

/**
 * Live updates, the mock stand-in for the SSE stream. Delivers a selected view
 * whenever it changes, and stops delivering while the connection is down,
 * so the UI really does show stale data with its last-updated time.
 */
export class Feed {
  constructor(
    private readonly store: MockStore,
    private readonly connection: Connection,
  ) {}

  watch<T>(select: (db: MockDb, now: Date) => T, listener: (value: T) => void): () => void {
    let last: string | undefined;
    const deliver = () => {
      if (!this.connection.isLive()) return;
      const value = select(this.store.get(), new Date());
      const key = JSON.stringify(value, (k, v: unknown) => (k === 'computedAt' || k === 'updatedAt' ? undefined : v));
      if (key === last) return;
      last = key;
      listener(value);
    };
    const stops = [
      this.store.subscribe(deliver),
      this.connection.watch(deliver),
      onSessionChange(() => {
        last = undefined;
        deliver();
      }),
    ];
    queueMicrotask(deliver);
    return () => stops.forEach((stop) => stop());
  }
}
