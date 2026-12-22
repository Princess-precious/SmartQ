'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type {
  Application,
  ConnectionStatus,
  CurrentTicket,
  Me,
  PublicService,
} from '@/domain/types';
import type { Services, Unsubscribe } from './contracts';
import { getServices } from './index';

const ServicesContext = createContext<Services | null>(null);

export function ServicesProvider({ children, services }: { children: ReactNode; services?: Services }) {
  const [value] = useState(() => services ?? getServices());
  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>;
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('useServices must be used inside <ServicesProvider>');
  return services;
}

export type Live<T> = { status: 'loading' } | { status: 'ready'; data: T };

/** Subscribe to a live feed. Stays "loading" until the first value arrives. */
export function useLive<T>(subscribe: (services: Services, listener: (value: T) => void) => Unsubscribe): Live<T> {
  const services = useServices();
  const [state, setState] = useState<Live<T>>({ status: 'loading' });
  const subscribeRef = useRef(subscribe);
  useEffect(() => {
    subscribeRef.current = subscribe;
  });
  useEffect(
    () => subscribeRef.current(services, (data) => setState({ status: 'ready', data })),
    [services],
  );
  return state;
}

export const useMe = () => useLive<Me | null>((s, l) => s.auth.watchMe(l));
export const usePublicService = () => useLive<PublicService>((s, l) => s.queue.watchPublic(l));
export const useCurrentTicket = () => useLive<CurrentTicket | null>((s, l) => s.tickets.watchCurrent(l));
export const useMyApplication = () => useLive<Application | null>((s, l) => s.applications.watchMine(l));

/** Undefined until mounted: connection state only exists in the browser. */
export function useConnection(): ConnectionStatus | undefined {
  const services = useServices();
  const [status, setStatus] = useState<ConnectionStatus>();
  useEffect(() => services.connection.watch(setStatus), [services]);
  return status;
}

export interface Action<A extends unknown[], R> {
  run: (...args: A) => Promise<R | undefined>;
  pending: boolean;
  error: unknown;
  reset: () => void;
}

/**
 * Wraps a mutation with pending and error state. Errors are kept for the UI
 * to explain; the caller's form state is never touched, so input survives.
 */
export function useAction<A extends unknown[], R>(
  action: (services: Services, ...args: A) => Promise<R>,
): Action<A, R> {
  const services = useServices();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const actionRef = useRef(action);
  useEffect(() => {
    actionRef.current = action;
  });

  const run = useCallback(
    async (...args: A) => {
      setPending(true);
      setError(null);
      try {
        return await actionRef.current(services, ...args);
      } catch (caught) {
        setError(caught);
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [services],
  );

  return { run, pending, error, reset: () => setError(null) };
}
