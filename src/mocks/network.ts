import type { ConnectionStatus } from '@/domain/types';
import { ServiceError } from '@/services/errors';
import type { DevNetworkMode } from '@/services/contracts';
import type { MockStore } from './store';

const LATENCY_MS: Record<DevNetworkMode, [number, number]> = {
  normal: [150, 600],
  slow: [1200, 3000],
  flaky: [200, 900],
  offline: [400, 400],
};
const FLAKY_FAILURE_RATE = 0.2;
const RECONNECT_MS = 1200;

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function browserOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine;
}

export function isReachable(store: MockStore): boolean {
  return store.get().dev.network !== 'offline' && browserOnline();
}

/** Simulates a round trip: latency, then offline or random server errors. */
export async function roundTrip(store: MockStore, random: () => number = Math.random): Promise<void> {
  const mode = store.get().dev.network;
  const [min, max] = LATENCY_MS[mode];
  await sleep(min + random() * (max - min));
  if (!isReachable(store)) throw new ServiceError('network_offline');
  if (mode === 'flaky' && random() < FLAKY_FAILURE_RATE) throw new ServiceError('server_error');
}

/** Upload throughput by network mode, in bytes per second. */
export function uploadRate(store: MockStore): number {
  const mode = store.get().dev.network;
  return mode === 'slow' ? 60_000 : 600_000;
}

/**
 * Tracks whether live updates are flowing. Goes offline with the simulated
 * network or the real browser, and passes through "reconnecting" on the way back.
 */
export class Connection {
  private status: ConnectionStatus;
  private readonly listeners = new Set<(status: ConnectionStatus) => void>();
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly store: MockStore) {
    this.status = {
      state: isReachable(store) ? 'live' : 'offline',
      lastUpdatedAt: new Date().toISOString(),
    };
    store.subscribe(() => this.evaluate());
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.evaluate());
      window.addEventListener('offline', () => this.evaluate());
    }
  }

  isLive(): boolean {
    return this.status.state === 'live';
  }

  watch(listener: (status: ConnectionStatus) => void): () => void {
    this.listeners.add(listener);
    listener(this.status);
    return () => this.listeners.delete(listener);
  }

  private evaluate(): void {
    const reachable = isReachable(this.store);
    const { state } = this.status;
    if (!reachable && state !== 'offline') {
      clearTimeout(this.reconnectTimer);
      this.set({ state: 'offline', lastUpdatedAt: this.status.lastUpdatedAt });
    } else if (reachable && state === 'offline') {
      this.set({ state: 'reconnecting', lastUpdatedAt: this.status.lastUpdatedAt });
      this.reconnectTimer = setTimeout(() => {
        this.set({ state: 'live', lastUpdatedAt: new Date().toISOString() });
      }, RECONNECT_MS);
    } else if (state === 'live') {
      this.status = { state: 'live', lastUpdatedAt: new Date().toISOString() };
    }
  }

  private set(status: ConnectionStatus): void {
    this.status = status;
    for (const listener of this.listeners) listener(status);
  }
}
