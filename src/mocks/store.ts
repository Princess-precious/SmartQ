import type { MockDb } from './db';
import { seedDb } from './seed';

const STORAGE_KEY = 'smartq.mock.v1';
const CHANNEL = 'smartq.mock';

type Listener = (db: MockDb) => void;

/**
 * Shared mock state. Persisted to localStorage and broadcast to other tabs,
 * so a call made in an attendant tab reaches the student tab.
 * Every write gets a newer `version`; tabs ignore anything not newer than what they hold.
 */
export class MockStore {
  private db: MockDb;
  private readonly listeners = new Set<Listener>();
  private readonly channel: BroadcastChannel | null;

  constructor() {
    this.db = this.load();
    this.channel =
      typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);
    this.channel?.addEventListener('message', (event: MessageEvent<MockDb>) => {
      this.receive(event.data);
    });
    if (typeof window !== 'undefined') {
      // Fallback for browsers without BroadcastChannel, and for tabs that slept.
      window.addEventListener('storage', (event) => {
        if (event.key === STORAGE_KEY && event.newValue) this.receive(JSON.parse(event.newValue));
      });
    }
  }

  get(): MockDb {
    return this.db;
  }

  /** Apply a change to a copy of the state and share it. Return `false` to discard. */
  update(change: (draft: MockDb) => boolean | void): MockDb {
    const draft = structuredClone(this.db);
    if (change(draft) === false) return this.db;
    draft.version = this.nextVersion();
    this.commit(draft);
    return draft;
  }

  replace(next: MockDb): void {
    this.commit({ ...next, version: this.nextVersion() });
  }

  /**
   * Clock-based so two tabs writing at once don't produce the same version
   * (which would make each ignore the other's write).
   */
  private nextVersion(): number {
    return Math.max(this.db.version + 1, Date.now());
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private commit(next: MockDb): void {
    this.db = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage full or blocked (private mode): keep working in memory.
      }
    }
    this.channel?.postMessage(next);
    this.emit();
  }

  private receive(incoming: MockDb): void {
    if (incoming.schema !== this.db.schema || incoming.version <= this.db.version) return;
    this.db = incoming;
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.db);
  }

  private load(): MockDb {
    if (typeof window === 'undefined') return seedDb('normal');
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MockDb;
        if (parsed.schema === 2) return parsed;
      }
    } catch {
      // Corrupt storage: fall through to a fresh seed.
    }
    const fresh = seedDb('normal');
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    return fresh;
  }
}
