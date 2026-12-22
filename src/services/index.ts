import { createMockServices } from '@/mocks';
import type { Services } from './contracts';

let instance: Services | undefined;

/**
 * The one place that picks an implementation. Swap in an HTTP implementation
 * of `Services` here when the backend exists; nothing else changes.
 */
export function getServices(): Services {
  instance ??= createMockServices({ dev: process.env.NODE_ENV === 'development' });
  return instance;
}

export type { Services } from './contracts';
